/**
 * Shared shapes for the customer intake app. A `Customer` is one row of the
 * `customers` table; `CustomerReport` is what the report view renders.
 */

export interface Customer {
	id: number;
	name: string;
	email: string;
	/** ISO-8601 timestamp of when the row was saved. */
	createdAt: string;
}

export interface CustomerDraft {
	name: string;
	email: string;
}

export interface DomainCount {
	domain: string;
	customerCount: number;
}

export interface CustomerReport {
	/** ISO-8601 timestamp of when the report was generated. */
	generatedAt: string;
	totalCustomers: number;
	uniqueDomains: number;
	firstCollectedAt: string | null;
	latestCollectedAt: string | null;
	domains: DomainCount[];
	customers: Customer[];
}
