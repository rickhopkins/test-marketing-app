import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createCustomerDatabase, type CustomerDatabase } from './db/customerDatabase';
import { createMemoryFile } from './db/databaseFile';
import { toFileBytes } from './downloadFile';
import { createTestDatabase, loadSqlJsForTests } from './test-utils/testDatabase';

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

/**
 * Backs the app with a real SQLite database, exactly as the browser does —
 * only the file lives in memory instead of local storage, so each test starts
 * from a clean install.
 */
function createDatabaseFactory(): () => Promise<CustomerDatabase> {
	const file = createMemoryFile();
	return async () => {
		const sqlJs = await loadSqlJsForTests();
		return createCustomerDatabase({ sqlJs, file });
	};
}

function saveCustomer(name: string, email: string) {
	fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } });
	fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
	fireEvent.click(screen.getByRole('button', { name: 'Save customer' }));
}

/** Reads the number shown under a summary label in the generated report. */
function summaryValue(label: string): string {
	const tile = screen.getByText(label).closest('div');
	return tile?.querySelector('dd')?.textContent ?? '';
}

describe('customer intake app', () => {
	it('opens the database on startup with nothing but what the team collects', async () => {
		render(<App createDatabase={createDatabaseFactory()} />);

		expect(await screen.findByText(/SQLite database ready/)).toHaveTextContent('0 customers saved');
		expect(screen.getByText('Nothing saved yet — add the first customer above.')).toBeInTheDocument();
	});

	it('submits the form, saves to the database, and reports what was collected', async () => {
		render(<App createDatabase={createDatabaseFactory()} />);
		await screen.findByText(/SQLite database ready/);

		saveCustomer('Jordan Fields', 'jordan@example.com');

		expect(screen.getByText('Saved Jordan Fields (jordan@example.com) to the database.')).toBeInTheDocument();
		expect(screen.getByRole('cell', { name: 'jordan@example.com' })).toBeInTheDocument();
		expect(screen.getByText(/SQLite database ready/)).toHaveTextContent('1 customer saved');

		saveCustomer('Ada Kerr', 'ada@acme.test');
		expect(screen.getByText(/SQLite database ready/)).toHaveTextContent('2 customers saved');

		fireEvent.click(screen.getByRole('tab', { name: 'Report' }));
		expect(screen.getByText('No report yet.')).toBeInTheDocument();

		fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));

		expect(summaryValue('Customers collected')).toBe('2');
		expect(summaryValue('Email domains')).toBe('2');
		const savedCustomers = screen.getByRole('table', { name: 'All saved customers' });
		expect(within(savedCustomers).getByRole('cell', { name: 'Jordan Fields' })).toBeInTheDocument();
		expect(within(savedCustomers).getByRole('cell', { name: 'jordan@example.com' })).toBeInTheDocument();
		expect(screen.getByRole('cell', { name: 'example.com' })).toBeInTheDocument();
	});

	it('keeps the data in the database file across a reload of the app', async () => {
		const createDatabase = createDatabaseFactory();
		const first = render(<App createDatabase={createDatabase} />);
		await screen.findByText(/SQLite database ready/);
		saveCustomer('Jordan Fields', 'jordan@example.com');
		first.unmount();

		render(<App createDatabase={createDatabase} />);

		expect(await screen.findByText(/SQLite database ready/)).toHaveTextContent('1 customer saved');
		expect(screen.getByRole('cell', { name: 'jordan@example.com' })).toBeInTheDocument();
	});

	it('refuses a duplicate email instead of saving it twice', async () => {
		render(<App createDatabase={createDatabaseFactory()} />);
		await screen.findByText(/SQLite database ready/);

		saveCustomer('Jordan Fields', 'jordan@example.com');
		saveCustomer('Jordan Fields', 'Jordan@example.com');

		expect(screen.getByText('jordan@example.com is already in the database.')).toBeInTheDocument();
		expect(screen.getByText(/SQLite database ready/)).toHaveTextContent('1 customer saved');
	});

	it('flags a report that no longer matches the database', async () => {
		render(<App createDatabase={createDatabaseFactory()} />);
		await screen.findByText(/SQLite database ready/);
		saveCustomer('Jordan Fields', 'jordan@example.com');

		fireEvent.click(screen.getByRole('tab', { name: 'Report' }));
		fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
		expect(summaryValue('Customers collected')).toBe('1');

		fireEvent.click(screen.getByRole('tab', { name: 'Collect' }));
		saveCustomer('Ada Kerr', 'ada@acme.test');
		fireEvent.click(screen.getByRole('tab', { name: 'Report' }));

		expect(screen.getByText(/New customers have been saved since this report was generated/)).toBeInTheDocument();

		fireEvent.click(screen.getByRole('button', { name: 'Regenerate report' }));
		expect(summaryValue('Customers collected')).toBe('2');
		expect(
			screen.queryByText(/New customers have been saved since this report was generated/)
		).not.toBeInTheDocument();
	});

	it('reports a database that will not open instead of pretending to save', async () => {
		render(<App createDatabase={() => Promise.reject(new Error('WebAssembly unavailable'))} />);

		expect(await screen.findByText(/Database unavailable: WebAssembly unavailable/)).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Save customer' })).toBeDisabled();
	});
});

describe('passing the database file around the team', () => {
	let downloadedBlobs: Blob[] = [];
	let downloadedNames: string[] = [];

	beforeEach(() => {
		downloadedBlobs = [];
		downloadedNames = [];
		// jsdom has neither of these; the download is otherwise real.
		Object.defineProperty(URL, 'createObjectURL', {
			configurable: true,
			value: (blob: Blob) => {
				downloadedBlobs.push(blob);
				return 'blob:customer-intake';
			}
		});
		Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => {} });
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
			this: HTMLAnchorElement
		) {
			downloadedNames.push(this.download);
		});
	});

	function chooseFile(bytes: Uint8Array, name: string) {
		const input = screen.getByLabelText('Load customers from a file');
		const file = new File([toFileBytes(bytes)], name, { type: 'application/x-sqlite3' });
		Object.defineProperty(input, 'files', { configurable: true, value: [file] });
		fireEvent.change(input);
	}

	it('downloads a real SQLite file and merges a copy that comes back', async () => {
		render(<App createDatabase={createDatabaseFactory()} />);
		await screen.findByText(/SQLite database ready/);
		saveCustomer('Jordan Fields', 'jordan@example.com');

		fireEvent.click(screen.getByRole('button', { name: 'Download database file' }));

		expect(downloadedNames).toEqual(['customer-intake.sqlite']);
		const bytes = new Uint8Array(await downloadedBlobs[0].arrayBuffer());
		expect(new TextDecoder().decode(bytes.subarray(0, 15))).toBe('SQLite format 3');

		// The file comes back with a customer someone else on the team collected.
		const theirs = await createTestDatabase();
		theirs.addCustomer({ name: 'Ada Kerr', email: 'ada@acme.test' });
		theirs.addCustomer({ name: 'Jordan Fields', email: 'jordan@example.com' });
		const theirBytes = theirs.exportFile();
		theirs.close();

		chooseFile(theirBytes, 'team.sqlite');

		expect(await screen.findByText(/Added 1 customer from team\.sqlite/)).toBeInTheDocument();
		expect(screen.getByText(/SQLite database ready/)).toHaveTextContent('2 customers saved');
		expect(screen.getByRole('cell', { name: 'ada@acme.test' })).toBeInTheDocument();

		fireEvent.click(screen.getByRole('tab', { name: 'Report' }));
		fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
		expect(summaryValue('Customers collected')).toBe('2');
	});

	it('says so when the chosen file is not a customer database', async () => {
		render(<App createDatabase={createDatabaseFactory()} />);
		await screen.findByText(/SQLite database ready/);

		chooseFile(new TextEncoder().encode('just some notes'), 'notes.txt');

		expect(await screen.findByText(/not a customer database/)).toBeInTheDocument();
		expect(screen.getByText(/SQLite database ready/)).toHaveTextContent('0 customers saved');
	});
});
