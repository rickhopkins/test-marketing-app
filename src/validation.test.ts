import { describe, expect, it } from 'vitest';
import { hasErrors, normalizeCustomerDraft, validateCustomerDraft } from './validation';

describe('validateCustomerDraft', () => {
	it('accepts a name and a well-formed email', () => {
		const errors = validateCustomerDraft({ name: 'Jordan Fields', email: 'jordan@example.com' });
		expect(hasErrors(errors)).toBe(false);
	});

	it('requires a name', () => {
		const errors = validateCustomerDraft({ name: '   ', email: 'jordan@example.com' });
		expect(errors.name).toBe('Enter the customer name.');
		expect(errors.email).toBeUndefined();
	});

	it('requires an email', () => {
		const errors = validateCustomerDraft({ name: 'Jordan Fields', email: '' });
		expect(errors.email).toBe('Enter the customer email.');
	});

	it.each(['jordan', 'jordan@', 'jordan@example', '@example.com', 'jordan example@com'])(
		'rejects %s as an email',
		(email) => {
			const errors = validateCustomerDraft({ name: 'Jordan Fields', email });
			expect(errors.email).toBeDefined();
		}
	);
});

describe('normalizeCustomerDraft', () => {
	it('trims the name, collapses inner whitespace and lower-cases the email', () => {
		expect(normalizeCustomerDraft({ name: '  Jordan   Fields ', email: '  Jordan@Example.COM ' })).toEqual({
			name: 'Jordan Fields',
			email: 'jordan@example.com'
		});
	});
});
