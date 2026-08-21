import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBrowserDatabase } from './createBrowserDatabase';
import { DATABASE_FILE_KEY } from './databaseFile';

/**
 * Exercises the module the browser really runs, rather than a factory a test
 * built for itself. Only the delivery of the WebAssembly bytes is swapped:
 * jsdom cannot fetch the .wasm over HTTP, so the same engine is handed the
 * bytes directly. The URL the browser fetches instead is covered by
 * `src/db/sqlJs.test.ts`.
 */
vi.mock('./sqlJs', async () => {
	const { loadSqlJsForTests } = await import('../test-utils/testDatabase');
	return { loadSqlJs: () => loadSqlJsForTests() };
});

describe('the database the browser actually opens', () => {
	beforeEach(() => {
		window.localStorage.clear();
	});

	it('starts empty — no invented customers are written to the sales team database', async () => {
		const database = await createBrowserDatabase();

		expect(database.listCustomers()).toEqual([]);

		const report = database.generateReport();
		expect(report.totalCustomers).toBe(0);
		expect(report.customers).toEqual([]);
		database.close();
	});

	it('creates a real SQLite file in local storage and re-opens it on the next load', async () => {
		const first = await createBrowserDatabase();
		first.addCustomer({ name: 'Jordan Fields', email: 'jordan@example.com' });
		first.close();

		const stored = window.localStorage.getItem(DATABASE_FILE_KEY);
		expect(stored).not.toBeNull();

		const reopened = await createBrowserDatabase();
		expect(reopened.listCustomers().map((customer) => customer.email)).toEqual(['jordan@example.com']);
		// Every SQLite database file starts with this magic string.
		expect(new TextDecoder().decode(reopened.exportFile().subarray(0, 15))).toBe('SQLite format 3');
		reopened.close();
	});
});
