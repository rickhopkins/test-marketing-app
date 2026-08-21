import { createCustomerDatabase, type CustomerDatabase } from './customerDatabase';
import { createLocalStorageFile } from './databaseFile';
import { loadSqlJs } from './sqlJs';

/**
 * The database the running app uses: SQLite in WebAssembly, with the database
 * file kept in this browser's local storage. It starts empty — the only rows
 * it ever holds are customers the team entered or imported from their own
 * database file.
 */
export async function createBrowserDatabase(): Promise<CustomerDatabase> {
	const sqlJs = await loadSqlJs();
	return createCustomerDatabase({ sqlJs, file: createLocalStorageFile(window.localStorage) });
}
