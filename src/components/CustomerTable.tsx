import { formatTimestamp } from '../formatting';
import type { Customer } from '../types';

interface CustomerTableProps {
	customers: Customer[];
	caption: string;
	emptyMessage: string;
}

export function CustomerTable({ customers, caption, emptyMessage }: CustomerTableProps) {
	if (customers.length === 0) {
		return <p className="empty">{emptyMessage}</p>;
	}

	return (
		<table className="data-table">
			<caption>{caption}</caption>
			<thead>
				<tr>
					<th scope="col">Name</th>
					<th scope="col">Email</th>
					<th scope="col">Saved</th>
				</tr>
			</thead>
			<tbody>
				{customers.map((customer) => (
					<tr key={customer.id}>
						<td>{customer.name}</td>
						<td>{customer.email}</td>
						<td>
							<time dateTime={customer.createdAt}>{formatTimestamp(customer.createdAt)}</time>
						</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}
