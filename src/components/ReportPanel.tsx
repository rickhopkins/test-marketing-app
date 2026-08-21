import { formatCount, formatTimestamp } from '../formatting';
import type { CustomerReport } from '../types';
import { CustomerTable } from './CustomerTable';

interface ReportPanelProps {
	report: CustomerReport | null;
	onGenerate: () => void;
	/** True when customers were saved after this report was generated. */
	isStale: boolean;
	disabled?: boolean;
}

export function ReportPanel({ report, onGenerate, isStale, disabled = false }: ReportPanelProps) {
	return (
		<div className="card report" aria-labelledby="report-heading">
			<div className="report-header">
				<div>
					<h2 id="report-heading">Customer report</h2>
					<p className="hint">
						{report === null
							? 'Generate a report to summarise everything saved in the database.'
							: `Generated ${formatTimestamp(report.generatedAt)}`}
					</p>
				</div>
				<button type="button" className="primary" onClick={onGenerate} disabled={disabled}>
					{report === null ? 'Generate report' : 'Regenerate report'}
				</button>
			</div>

			{isStale && report !== null && (
				<p className="feedback feedback-warn" role="status">
					New customers have been saved since this report was generated. Regenerate to include them.
				</p>
			)}

			{report === null ? (
				<p className="empty">No report yet.</p>
			) : (
				<>
					<dl className="summary">
						<div>
							<dt>Customers collected</dt>
							<dd>{report.totalCustomers}</dd>
						</div>
						<div>
							<dt>Email domains</dt>
							<dd>{report.uniqueDomains}</dd>
						</div>
						<div>
							<dt>First entry</dt>
							<dd>{report.firstCollectedAt === null ? '—' : formatTimestamp(report.firstCollectedAt)}</dd>
						</div>
						<div>
							<dt>Latest entry</dt>
							<dd>{report.latestCollectedAt === null ? '—' : formatTimestamp(report.latestCollectedAt)}</dd>
						</div>
					</dl>

					{report.domains.length > 0 && (
						<table className="data-table">
							<caption>Customers by email domain</caption>
							<thead>
								<tr>
									<th scope="col">Domain</th>
									<th scope="col">Customers</th>
								</tr>
							</thead>
							<tbody>
								{report.domains.map((domain) => (
									<tr key={domain.domain}>
										<td>{domain.domain}</td>
										<td>{formatCount(domain.customerCount, 'customer')}</td>
									</tr>
								))}
							</tbody>
						</table>
					)}

					<CustomerTable
						customers={report.customers}
						caption="All saved customers"
						emptyMessage="No customers have been saved yet."
					/>
				</>
			)}
		</div>
	);
}
