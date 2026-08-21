import { useEffect, useState } from 'react';
import type { CustomerDatabase } from './db/customerDatabase';

export interface CustomerDatabaseState {
	status: 'loading' | 'ready' | 'error';
	database: CustomerDatabase | null;
	error: string | null;
}

const INITIAL_STATE: CustomerDatabaseState = { status: 'loading', database: null, error: null };

/**
 * Opens the database once on mount. Loading the SQLite engine is genuine
 * external work, so it lives in an effect; the cleanup closes the connection
 * if the component unmounts (or React re-runs the effect) first.
 */
export function useCustomerDatabase(create: () => Promise<CustomerDatabase>): CustomerDatabaseState {
	const [state, setState] = useState<CustomerDatabaseState>(INITIAL_STATE);

	useEffect(() => {
		let cancelled = false;
		let opened: CustomerDatabase | null = null;
		setState(INITIAL_STATE);

		create()
			.then((database) => {
				opened = database;
				if (cancelled) {
					database.close();
					return;
				}
				setState({ status: 'ready', database, error: null });
			})
			.catch((error: unknown) => {
				if (cancelled) {
					return;
				}
				setState({
					status: 'error',
					database: null,
					error: error instanceof Error ? error.message : String(error)
				});
			});

		return () => {
			cancelled = true;
			opened?.close();
		};
	}, [create]);

	return state;
}
