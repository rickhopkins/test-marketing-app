import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import {
	createCustomerDatabase,
	type CreateCustomerDatabaseOptions,
	type CustomerDatabase
} from '../db/customerDatabase';
import { createMemoryFile } from '../db/databaseFile';

const require = createRequire(import.meta.url);

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

/**
 * Test-only loader for the SQLite engine. The app fetches the .wasm over HTTP
 * (see src/db/sqlJs.ts); under jsdom there is no such fetch, so the bytes are
 * handed to the engine directly. Same engine, same database files.
 */
export function loadSqlJsForTests(): Promise<SqlJsStatic> {
	if (sqlJsPromise === null) {
		sqlJsPromise = initSqlJs({ wasmBinary: readWasmBinary() });
	}
	return sqlJsPromise;
}

function readWasmBinary(): Uint8Array {
	const candidates = [
		() => require.resolve('sql.js/dist/sql-wasm.wasm'),
		() => fileURLToPath(new URL('../../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url))
	];

	for (const candidate of candidates) {
		try {
			return readFileSync(candidate());
		} catch {
			// Try the next location.
		}
	}

	throw new Error('Could not find sql.js/dist/sql-wasm.wasm — run `npm install` first.');
}

export async function createTestDatabase(
	overrides: Partial<Omit<CreateCustomerDatabaseOptions, 'sqlJs'>> = {}
): Promise<CustomerDatabase> {
	const sqlJs = await loadSqlJsForTests();
	return createCustomerDatabase({
		sqlJs,
		file: createMemoryFile(),
		...overrides
	});
}
