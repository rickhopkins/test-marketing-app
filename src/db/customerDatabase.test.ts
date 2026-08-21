import { beforeEach, describe, expect, it } from 'vitest';
import { createTestDatabase, loadSqlJsForTests } from '../test-utils/testDatabase';
import type { CustomerDraft } from '../types';
import { DuplicateEmailError, InvalidCustomerError, InvalidDatabaseFileError } from './customerDatabase';
import {
	createLocalStorageFile,
	createMemoryFile,
	DATABASE_FILE_KEY,
	type DatabaseFile
} from './databaseFile';

const FIXED_NOW = new Date('2026-08-21T09:00:00.000Z');
const fixedClock = () => FIXED_NOW;

describe('customer database', () => {
	it('creates a real SQLite file with the schema when none exists', async () => {
		const file = createMemoryFile();
		const database = await createTestDatabase({ file, now: fixedClock });

		const bytes = file.read();
		expect(bytes).not.toBeNull();
		// Every SQLite database file starts with this magic string.
		expect(new TextDecoder().decode(bytes!.subarray(0, 15))).toBe('SQLite format 3');
		expect(database.listCustomers()).toEqual([]);
		database.close();
	});

	it('starts with no customers — it never invents rows the team did not collect', async () => {
		const database = await createTestDatabase({ now: fixedClock });

		expect(database.listCustomers()).toEqual([]);
		expect(database.generateReport().totalCustomers).toBe(0);
		database.close();
	});

	it('saves a submitted customer and returns the stored row', async () => {
		const database = await createTestDatabase({ now: fixedClock });

		const saved = database.addCustomer({ name: '  Jordan   Fields ', email: ' Jordan.Fields@Example.COM ' });

		expect(saved).toEqual({
			id: 1,
			name: 'Jordan Fields',
			email: 'jordan.fields@example.com',
			createdAt: FIXED_NOW.toISOString()
		});
		database.close();
	});

	it('keeps saved customers when the database file is re-opened', async () => {
		const file = createMemoryFile();
		const first = await createTestDatabase({ file, now: fixedClock });
		first.addCustomer({ name: 'Jordan Fields', email: 'jordan@example.com' });
		first.close();

		const reopened = await createTestDatabase({ file, now: fixedClock });

		expect(reopened.listCustomers()).toEqual([
			{ id: 1, name: 'Jordan Fields', email: 'jordan@example.com', createdAt: FIXED_NOW.toISOString() }
		]);
		reopened.close();
	});

	it('rejects a second customer with the same email', async () => {
		const database = await createTestDatabase({ now: fixedClock });
		database.addCustomer({ name: 'Jordan Fields', email: 'jordan@example.com' });

		expect(() => database.addCustomer({ name: 'Jordan F', email: 'JORDAN@example.com' })).toThrow(
			DuplicateEmailError
		);
		expect(database.listCustomers()).toHaveLength(1);
		database.close();
	});

	it('refuses to store an invalid draft', async () => {
		const database = await createTestDatabase({ now: fixedClock });

		expect(() => database.addCustomer({ name: '', email: 'jordan@example.com' })).toThrow(InvalidCustomerError);
		expect(() => database.addCustomer({ name: 'Jordan', email: 'not-an-email' })).toThrow(InvalidCustomerError);
		expect(database.listCustomers()).toHaveLength(0);
		database.close();
	});

	it('lists the most recently saved customer first', async () => {
		let clock = new Date('2026-08-01T09:00:00.000Z');
		const database = await createTestDatabase({ now: () => clock });

		database.addCustomer({ name: 'First In', email: 'first@example.com' });
		clock = new Date('2026-08-02T09:00:00.000Z');
		database.addCustomer({ name: 'Second In', email: 'second@example.com' });

		expect(database.listCustomers().map((customer) => customer.name)).toEqual(['Second In', 'First In']);
		database.close();
	});
});

describe('report generation', () => {
	it('summarises everything held in the database', async () => {
		let clock = new Date('2026-08-01T09:00:00.000Z');
		const database = await createTestDatabase({ now: () => clock });

		database.addCustomer({ name: 'Ada Kerr', email: 'ada@acme.test' });
		clock = new Date('2026-08-05T14:30:00.000Z');
		database.addCustomer({ name: 'Ben Odell', email: 'ben@acme.test' });
		clock = new Date('2026-08-09T08:15:00.000Z');
		database.addCustomer({ name: 'Cleo Ray', email: 'cleo@globex.test' });

		clock = new Date('2026-08-21T09:00:00.000Z');
		const report = database.generateReport();

		expect(report.generatedAt).toBe('2026-08-21T09:00:00.000Z');
		expect(report.totalCustomers).toBe(3);
		expect(report.uniqueDomains).toBe(2);
		expect(report.firstCollectedAt).toBe('2026-08-01T09:00:00.000Z');
		expect(report.latestCollectedAt).toBe('2026-08-09T08:15:00.000Z');
		expect(report.domains).toEqual([
			{ domain: 'acme.test', customerCount: 2 },
			{ domain: 'globex.test', customerCount: 1 }
		]);
		expect(report.customers.map((customer) => customer.name)).toEqual(['Cleo Ray', 'Ben Odell', 'Ada Kerr']);
		database.close();
	});

	it('reports an empty database without inventing numbers', async () => {
		const database = await createTestDatabase({ now: fixedClock });

		const report = database.generateReport();

		expect(report.totalCustomers).toBe(0);
		expect(report.uniqueDomains).toBe(0);
		expect(report.firstCollectedAt).toBeNull();
		expect(report.latestCollectedAt).toBeNull();
		expect(report.domains).toEqual([]);
		expect(report.customers).toEqual([]);
		database.close();
	});
});

describe('a database file that refuses the write', () => {
	it('does not leave the app showing a customer the saved file does not contain', async () => {
		const stored = createMemoryFile();
		let writesFail = false;
		const file: DatabaseFile = {
			read: () => stored.read(),
			write: (bytes) => {
				if (writesFail) {
					// What a full local storage budget looks like from here.
					throw new Error('QuotaExceededError');
				}
				stored.write(bytes);
			}
		};

		const database = await createTestDatabase({ file, now: fixedClock });
		database.addCustomer({ name: 'Jordan Fields', email: 'jordan@example.com' });

		writesFail = true;
		expect(() => database.addCustomer({ name: 'Ada Kerr', email: 'ada@acme.test' })).toThrow(/Quota/);

		// The open connection has to agree with the file: one customer, not two.
		expect(database.listCustomers().map((customer) => customer.email)).toEqual(['jordan@example.com']);
		expect(database.generateReport().totalCustomers).toBe(1);
		database.close();

		const reopened = await createTestDatabase({ file: stored, now: fixedClock });
		expect(reopened.listCustomers().map((customer) => customer.email)).toEqual(['jordan@example.com']);
		reopened.close();
	});
});

describe('sharing the database file', () => {
	/** Builds the database file another member of the team would send over. */
	async function collectedElsewhere(entries: CustomerDraft[]): Promise<Uint8Array> {
		const theirs = await createTestDatabase({ now: fixedClock });
		for (const entry of entries) {
			theirs.addCustomer(entry);
		}
		const bytes = theirs.exportFile();
		theirs.close();
		return bytes;
	}

	it('exports the bytes of a genuine SQLite file', async () => {
		const database = await createTestDatabase({ now: fixedClock });
		database.addCustomer({ name: 'Jordan Fields', email: 'jordan@example.com' });

		const bytes = database.exportFile();

		expect(new TextDecoder().decode(bytes.subarray(0, 15))).toBe('SQLite format 3');
		database.close();

		// The exported bytes open as a database in their own right.
		const elsewhere = await createTestDatabase({ file: createMemoryFile(bytes), now: fixedClock });
		expect(elsewhere.listCustomers().map((customer) => customer.email)).toEqual(['jordan@example.com']);
		elsewhere.close();
	});

	it('merges another copy and keeps the customers already saved here', async () => {
		const incoming = await collectedElsewhere([
			{ name: 'Ada Kerr', email: 'ada@acme.test' },
			{ name: 'Jordan Fields', email: 'jordan@example.com' }
		]);
		const file = createMemoryFile();
		const database = await createTestDatabase({ file, now: fixedClock });
		database.addCustomer({ name: 'Jordan Fields', email: 'jordan@example.com' });

		const summary = database.importCustomers(incoming);

		expect(summary).toEqual({ added: 1, skipped: 1 });
		expect(database.listCustomers().map((customer) => customer.email).sort()).toEqual([
			'ada@acme.test',
			'jordan@example.com'
		]);
		database.close();

		// The merge is written to the file, not just held in memory.
		const reopened = await createTestDatabase({ file, now: fixedClock });
		expect(reopened.generateReport().totalCustomers).toBe(2);
		reopened.close();
	});

	it('rejects a file that is not a SQLite database', async () => {
		const database = await createTestDatabase({ now: fixedClock });

		expect(() => database.importCustomers(new TextEncoder().encode('just some notes'))).toThrow(
			InvalidDatabaseFileError
		);
		expect(database.listCustomers()).toEqual([]);
		database.close();
	});

	it('rejects a SQLite database that holds no customers table', async () => {
		const sqlJs = await loadSqlJsForTests();
		const unrelated = new sqlJs.Database();
		unrelated.run('CREATE TABLE notes (body TEXT)');
		const bytes = unrelated.export();
		unrelated.close();

		const database = await createTestDatabase({ now: fixedClock });

		expect(() => database.importCustomers(bytes)).toThrow(InvalidDatabaseFileError);
		expect(database.listCustomers()).toEqual([]);
		database.close();
	});
});

describe('local storage database file', () => {
	beforeEach(() => {
		window.localStorage.clear();
	});

	it('round-trips the database bytes through local storage', async () => {
		const file = createLocalStorageFile(window.localStorage);
		expect(file.read()).toBeNull();

		const database = await createTestDatabase({ file, now: fixedClock });
		database.addCustomer({ name: 'Jordan Fields', email: 'jordan@example.com' });
		database.close();

		expect(window.localStorage.getItem(DATABASE_FILE_KEY)).not.toBeNull();

		const reopened = await createTestDatabase({ file: createLocalStorageFile(window.localStorage), now: fixedClock });
		expect(reopened.listCustomers().map((customer) => customer.email)).toEqual(['jordan@example.com']);
		reopened.close();
	});
});
