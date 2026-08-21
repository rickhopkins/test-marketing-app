import type { CustomerDraft } from './types';

export interface CustomerDraftErrors {
	name?: string;
	email?: string;
}

/**
 * Deliberately permissive: it rejects the typos a sales rep actually makes
 * (empty field, missing @, missing domain) without trying to out-guess the
 * RFC on what a legal address looks like.
 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateCustomerDraft(draft: CustomerDraft): CustomerDraftErrors {
	const errors: CustomerDraftErrors = {};
	const name = draft.name.trim();
	const email = draft.email.trim();

	if (name.length === 0) {
		errors.name = 'Enter the customer name.';
	}

	if (email.length === 0) {
		errors.email = 'Enter the customer email.';
	} else if (!EMAIL_PATTERN.test(email)) {
		errors.email = 'Enter a valid email, for example jordan@example.com.';
	}

	return errors;
}

export function hasErrors(errors: CustomerDraftErrors): boolean {
	return errors.name !== undefined || errors.email !== undefined;
}

/** Collapses stray whitespace and lower-cases the email before it is stored. */
export function normalizeCustomerDraft(draft: CustomerDraft): CustomerDraft {
	return {
		name: draft.name.trim().replace(/\s+/g, ' '),
		email: draft.email.trim().toLowerCase()
	};
}
