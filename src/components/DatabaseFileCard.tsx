import { useState, type ChangeEvent } from 'react';
import type { SaveResult } from './CustomerForm';

interface DatabaseFileCardProps {
	/** Hands the current SQLite file to the browser as a download. */
	onDownload: () => void;
	/** Merges the customers held in a database file from elsewhere. */
	onImport: (file: File) => Promise<SaveResult>;
	disabled?: boolean;
}

export function DatabaseFileCard({ onDownload, onImport, disabled = false }: DatabaseFileCardProps) {
	const [result, setResult] = useState<SaveResult | null>(null);

	async function handleFileChosen(event: ChangeEvent<HTMLInputElement>) {
		const chosen = event.target.files?.[0];
		// Clear the input so picking the same file twice still fires a change.
		event.target.value = '';
		if (chosen === undefined) {
			return;
		}
		setResult(await onImport(chosen));
	}

	return (
		<div className="card" aria-labelledby="database-file-heading">
			<h2 id="database-file-heading">Database file</h2>
			<p className="hint">
				The customers live in a SQLite file held by this browser. Download a copy to back it up or to
				hand to the rest of the team; loading a copy merges its customers into this one, so nothing
				already saved here is lost.
			</p>

			<div className="file-actions">
				<button type="button" className="secondary" onClick={onDownload} disabled={disabled}>
					Download database file
				</button>

				<div className="field">
					<label htmlFor="database-import">Load customers from a file</label>
					<input
						id="database-import"
						type="file"
						accept=".sqlite,.db,application/x-sqlite3"
						disabled={disabled}
						onChange={handleFileChosen}
					/>
				</div>
			</div>

			{result !== null && (
				<p className={result.ok ? 'feedback feedback-ok' : 'feedback feedback-error'} role="status">
					{result.message}
				</p>
			)}
		</div>
	);
}
