import { useCallback, useMemo, useState } from 'react';
import { CustomerForm, type SaveResult } from './components/CustomerForm';
import { CustomerTable } from './components/CustomerTable';
import { DatabaseFileCard } from './components/DatabaseFileCard';
import { ReportPanel } from './components/ReportPanel';
import { ViewTabs, type ViewId } from './components/ViewTabs';
import { createBrowserDatabase } from './db/createBrowserDatabase';
import {
	DuplicateEmailError,
	InvalidCustomerError,
	InvalidDatabaseFileError,
	type CustomerDatabase
} from './db/customerDatabase';
import { downloadFile } from './downloadFile';
import { formatCount } from './formatting';
import './styles/app.css';
import type { Customer, CustomerDraft, CustomerReport } from './types';
import { useCustomerDatabase } from './useCustomerDatabase';

const RECENT_LIMIT = 5;
const DOWNLOAD_NAME = 'customer-intake.sqlite';

interface AppProps {
	/** Overridable so tests can run against their own SQLite database. */
	createDatabase?: () => Promise<CustomerDatabase>;
}

export function App({ createDatabase = createBrowserDatabase }: AppProps = {}) {
	const { status, database, error } = useCustomerDatabase(createDatabase);
	const [saveCount, setSaveCount] = useState(0);
	const [report, setReport] = useState<CustomerReport | null>(null);
	const [view, setView] = useState<ViewId>('collect');

	// Read straight from the database rather than mirroring it in state, so the
	// list is never a render behind what is stored. `saveCount` re-reads after a write.
	const customers = useMemo<Customer[]>(
		() => (database === null ? [] : database.listCustomers()),
		[database, saveCount]
	);

	const handleSave = useCallback(
		(draft: CustomerDraft): SaveResult => {
			if (database === null) {
				return { ok: false, message: 'The database is still opening. Try again in a moment.' };
			}

			try {
				const saved = database.addCustomer(draft);
				setSaveCount((count) => count + 1);
				return { ok: true, message: `Saved ${saved.name} (${saved.email}) to the database.` };
			} catch (saveError) {
				if (saveError instanceof DuplicateEmailError) {
					return { ok: false, message: `${saveError.email} is already in the database.` };
				}
				if (saveError instanceof InvalidCustomerError) {
					return { ok: false, message: saveError.message };
				}
				return {
					ok: false,
					message: saveError instanceof Error ? saveError.message : 'Could not save this customer.'
				};
			}
		},
		[database]
	);

	const handleDownload = useCallback(() => {
		if (database === null) {
			return;
		}
		downloadFile(DOWNLOAD_NAME, database.exportFile(), 'application/x-sqlite3');
	}, [database]);

	const handleImport = useCallback(
		async (file: File): Promise<SaveResult> => {
			if (database === null) {
				return { ok: false, message: 'The database is still opening. Try again in a moment.' };
			}

			try {
				const summary = database.importCustomers(new Uint8Array(await file.arrayBuffer()));
				setSaveCount((count) => count + 1);
				const skipped =
					summary.skipped === 0
						? ''
						: ` Skipped ${formatCount(summary.skipped, 'entry', 'entries')} already saved or unusable.`;
				return {
					ok: true,
					message: `Added ${formatCount(summary.added, 'customer')} from ${file.name}.${skipped}`
				};
			} catch (importError) {
				if (importError instanceof InvalidDatabaseFileError) {
					return { ok: false, message: importError.message };
				}
				return {
					ok: false,
					message:
						importError instanceof Error ? importError.message : 'Could not read that database file.'
				};
			}
		},
		[database]
	);

	const handleGenerateReport = useCallback(() => {
		if (database === null) {
			return;
		}
		setReport(database.generateReport());
	}, [database]);

	const isReady = status === 'ready';

	return (
		<main className="app">
			<header className="app-header">
				<div>
					<h1>Customer intake</h1>
					<p className="hint">Collect customer names and emails, then pull a report for the team.</p>
				</div>
				<p className="db-status" role="status">
					{status === 'loading' && 'Opening database…'}
					{status === 'error' && `Database unavailable: ${error}`}
					{isReady && `SQLite database ready — ${formatCount(customers.length, 'customer')} saved`}
				</p>
			</header>

			<ViewTabs view={view} onChange={setView} />

			<section
				id="panel-collect"
				role="tabpanel"
				aria-labelledby="tab-collect"
				hidden={view !== 'collect'}
			>
				<CustomerForm onSave={handleSave} disabled={!isReady} />
				<div className="card">
					<h2>Recently saved</h2>
					<CustomerTable
						customers={customers.slice(0, RECENT_LIMIT)}
						caption="Most recent entries"
						emptyMessage="Nothing saved yet — add the first customer above."
					/>
				</div>
				<DatabaseFileCard onDownload={handleDownload} onImport={handleImport} disabled={!isReady} />
			</section>

			<section
				id="panel-report"
				role="tabpanel"
				aria-labelledby="tab-report"
				hidden={view !== 'report'}
			>
				<ReportPanel
					report={report}
					onGenerate={handleGenerateReport}
					isStale={report !== null && report.totalCustomers !== customers.length}
					disabled={!isReady}
				/>
			</section>
		</main>
	);
}
