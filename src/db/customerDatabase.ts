import type { Database, SqlJsStatic, SqlValue } from 'sql.js';
import type { Customer, CustomerDraft, CustomerReport, DomainCount } from '../types';
import { hasErrors, normalizeCustomerDraft, validateCustomerDraft } from '../validation';
import type { DatabaseFile } from './databaseFile';

const SCHEMA_SQL = `
	CREATE TABLE IF NOT EXISTS customers (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		name TEXT NOT NULL,
		email TEXT NOT NULL UNIQUE,
		created_at TEXT NOT NULL
	);
	CREATE INDEX IF NOT EXISTS idx_customers_created_at ON customers (created_at);
`;

const LIST_CUSTOMERS_SQL = `
	SELECT id, name, email, created_at
	FROM customers
	ORDER BY created_at DESC, id DESC
`;

const SUMMARY_SQL = `
	SELECT
		COUNT(*) AS total_customers,
		COUNT(DISTINCT substr(email, instr(email, '@') + 1)) AS unique_domains,
		MIN(created_at) AS first_collected_at,
		MAX(created_at) AS latest_collected_at
	FROM customers
`;

const DOMAINS_SQL = `
	SELECT substr(email, instr(email, '@') + 1) AS domain, COUNT(*) AS customer_count
	FROM customers
	GROUP BY domain
	ORDER BY customer_count DESC, domain ASC
`;

const INSERT_CUSTOMER_SQL = 'INSERT INTO customers (name, email, created_at) VALUES (?, ?, ?)';

const READ_IMPORT_SQL = `
	SELECT name, email, created_at
	FROM customers
	ORDER BY created_at ASC, id ASC
`;

export class DuplicateEmailError extends Error {
	constructor(public readonly email: string) {
		super(`${email} is already saved.`);
		this.name = 'DuplicateEmailError';
	}
}

export class InvalidCustomerError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'InvalidCustomerError';
	}
}

export class InvalidDatabaseFileError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'InvalidDatabaseFileError';
	}
}

/** What merging another copy of the database file changed. */
export interface ImportSummary {
	added: number;
	/** Rows left out because the email was already saved, or the row was unusable. */
	skipped: number;
}

export interface CustomerDatabase {
	addCustomer(draft: CustomerDraft): Customer;
	listCustomers(): Customer[];
	generateReport(): CustomerReport;
	/** Merges the customers held in another copy of the database file. */
	importCustomers(bytes: Uint8Array): ImportSummary;
	/** The bytes of the SQLite file, for backing it up or passing it to the team. */
	exportFile(): Uint8Array;
	close(): void;
}

export interface CreateCustomerDatabaseOptions {
	sqlJs: SqlJsStatic;
	file: DatabaseFile;
	/** Injectable clock — the tests pin it so timestamps are deterministic. */
	now?: () => Date;
}

/**
 * Opens (or creates) the SQLite database, applies the schema, and returns the
 * operations the UI needs. Every write is flushed straight back to the
 * `DatabaseFile`, so a reload re-opens the same database. Only customers the
 * team enters (or imports from their own file) are ever stored.
 */
export function createCustomerDatabase(options: CreateCustomerDatabaseOptions): CustomerDatabase {
	const { sqlJs, file, now = () => new Date() } = options;

	const existingBytes = file.read();
	const isNewFile = existingBytes === null;
	const db = isNewFile ? new sqlJs.Database() : new sqlJs.Database(existingBytes);

	db.run(SCHEMA_SQL);

	if (isNewFile) {
		persist();
	}

	function persist(): void {
		file.write(db.export());
	}

	function undoInserts(ids: number[]): void {
		if (ids.length === 0) {
			return;
		}
		const placeholders = ids.map(() => '?').join(', ');
		db.run(`DELETE FROM customers WHERE id IN (${placeholders})`, ids);
	}

	/**
	 * Flushes the file after a write. If the flush fails — a full local storage
	 * quota is the realistic case — the rows just inserted are removed again, so
	 * the open connection never shows customers the saved file does not contain.
	 */
	function persistOrUndo(insertedIds: number[]): void {
		try {
			persist();
		} catch (error) {
			undoInserts(insertedIds);
			throw error;
		}
	}

	function insertCustomer(name: string, email: string, createdAt: string): number {
		db.run(INSERT_CUSTOMER_SQL, [name, email, createdAt]);
		// Read the new row id before persisting: `export()` re-opens the connection,
		// which resets last_insert_rowid() to 0.
		const [row] = selectRows(db, 'SELECT last_insert_rowid() AS id');
		return Number(row?.id ?? 0);
	}

	/** Inserts, turning SQLite's UNIQUE failure into the error the UI reports. */
	function insertUniqueCustomer(name: string, email: string, createdAt: string): number {
		try {
			return insertCustomer(name, email, createdAt);
		} catch (error) {
			if (isUniqueViolation(error)) {
				throw new DuplicateEmailError(email);
			}
			throw error;
		}
	}

	function listCustomers(): Customer[] {
		return selectRows(db, LIST_CUSTOMERS_SQL).map(toCustomer);
	}

	function addCustomer(draft: CustomerDraft): Customer {
		const normalized = normalizeCustomerDraft(draft);
		const errors = validateCustomerDraft(normalized);
		if (hasErrors(errors)) {
			throw new InvalidCustomerError(errors.name ?? errors.email ?? 'The customer details are not valid.');
		}

		const createdAt = now().toISOString();
		const id = insertUniqueCustomer(normalized.name, normalized.email, createdAt);

		persistOrUndo([id]);
		return { id, name: normalized.name, email: normalized.email, createdAt };
	}

	function importCustomers(bytes: Uint8Array): ImportSummary {
		const fallbackCreatedAt = now().toISOString();
		const insertedIds: number[] = [];
		let skipped = 0;

		for (const incoming of readCustomersFrom(sqlJs, bytes)) {
			const normalized = normalizeCustomerDraft(incoming);
			if (hasErrors(validateCustomerDraft(normalized))) {
				skipped += 1;
				continue;
			}

			try {
				insertedIds.push(
					insertCustomer(
						normalized.name,
						normalized.email,
						toTimestamp(incoming.createdAt, fallbackCreatedAt)
					)
				);
			} catch (error) {
				if (!isUniqueViolation(error)) {
					undoInserts(insertedIds);
					throw error;
				}
				// Already collected by someone on the team — keep the row we have.
				skipped += 1;
			}
		}

		persistOrUndo(insertedIds);
		return { added: insertedIds.length, skipped };
	}

	function generateReport(): CustomerReport {
		const [summary] = selectRows(db, SUMMARY_SQL);
		const domains: DomainCount[] = selectRows(db, DOMAINS_SQL).map((row) => ({
			domain: String(row.domain),
			customerCount: Number(row.customer_count)
		}));

		return {
			generatedAt: now().toISOString(),
			totalCustomers: Number(summary?.total_customers ?? 0),
			uniqueDomains: Number(summary?.unique_domains ?? 0),
			firstCollectedAt: toNullableString(summary?.first_collected_at),
			latestCollectedAt: toNullableString(summary?.latest_collected_at),
			domains,
			customers: listCustomers()
		};
	}

	return {
		addCustomer,
		listCustomers,
		generateReport,
		importCustomers,
		exportFile: () => db.export(),
		close: () => db.close()
	};
}

interface ImportedCustomer extends CustomerDraft {
	createdAt: string;
}

/** Reads the customers out of another copy of the database file. */
function readCustomersFrom(sqlJs: SqlJsStatic, bytes: Uint8Array): ImportedCustomer[] {
	const incoming = openDatabaseFile(sqlJs, bytes);

	try {
		return selectRows(incoming, READ_IMPORT_SQL).map((row) => ({
			name: String(row.name ?? ''),
			email: String(row.email ?? ''),
			createdAt: String(row.created_at ?? '')
		}));
	} catch {
		// sql.js only reports "file is not a database" on the first read, so a
		// file that is not SQLite at all also lands here.
		throw new InvalidDatabaseFileError('That file is not a customer database — it has no customers table.');
	} finally {
		incoming.close();
	}
}

function openDatabaseFile(sqlJs: SqlJsStatic, bytes: Uint8Array): Database {
	try {
		return new sqlJs.Database(bytes);
	} catch {
		throw new InvalidDatabaseFileError('That file is not a customer database — it is not a SQLite file.');
	}
}

type Row = Record<string, SqlValue>;

function selectRows(db: Database, sql: string): Row[] {
	const statement = db.prepare(sql);
	const rows: Row[] = [];
	try {
		while (statement.step()) {
			rows.push(statement.getAsObject());
		}
	} finally {
		statement.free();
	}
	return rows;
}

function toCustomer(row: Row): Customer {
	return {
		id: Number(row.id),
		name: String(row.name),
		email: String(row.email),
		createdAt: String(row.created_at)
	};
}

function toNullableString(value: SqlValue | undefined): string | null {
	return value === undefined || value === null ? null : String(value);
}

/** Keeps a usable timestamp from an imported row, falling back when it is unreadable. */
function toTimestamp(value: string, fallback: string): string {
	const parsed = new Date(value);
	return Number.isNaN(parsed.getTime()) ? fallback : parsed.toISOString();
}

function isUniqueViolation(error: unknown): boolean {
	return error instanceof Error && /UNIQUE constraint failed/i.test(error.message);
}
