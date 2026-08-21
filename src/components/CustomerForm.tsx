import { useRef, useState, type FormEvent } from 'react';
import type { CustomerDraft } from '../types';
import {
	hasErrors,
	normalizeCustomerDraft,
	validateCustomerDraft,
	type CustomerDraftErrors
} from '../validation';

export interface SaveResult {
	ok: boolean;
	message: string;
}

interface CustomerFormProps {
	/** Writes the customer to the database and reports what happened. */
	onSave: (draft: CustomerDraft) => SaveResult;
	disabled?: boolean;
}

const EMPTY_DRAFT: CustomerDraft = { name: '', email: '' };

export function CustomerForm({ onSave, disabled = false }: CustomerFormProps) {
	const [draft, setDraft] = useState<CustomerDraft>(EMPTY_DRAFT);
	const [errors, setErrors] = useState<CustomerDraftErrors>({});
	const [result, setResult] = useState<SaveResult | null>(null);
	const nameInputRef = useRef<HTMLInputElement>(null);

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();

		const normalized = normalizeCustomerDraft(draft);
		const nextErrors = validateCustomerDraft(normalized);
		setErrors(nextErrors);

		if (hasErrors(nextErrors)) {
			setResult(null);
			return;
		}

		const saveResult = onSave(normalized);
		setResult(saveResult);

		if (saveResult.ok) {
			setDraft(EMPTY_DRAFT);
			// Sales reps enter several customers in a row — put the cursor back.
			nameInputRef.current?.focus();
		}
	}

	function updateName(value: string) {
		setDraft((current) => ({ ...current, name: value }));
		setErrors((current) => ({ ...current, name: undefined }));
	}

	function updateEmail(value: string) {
		setDraft((current) => ({ ...current, email: value }));
		setErrors((current) => ({ ...current, email: undefined }));
	}

	return (
		<form className="card form" onSubmit={handleSubmit} noValidate aria-labelledby="form-heading">
			<h2 id="form-heading">Add a customer</h2>
			<p className="hint">Name and email are saved to the database as soon as you submit.</p>

			<div className="field">
				<label htmlFor="customer-name">Name</label>
				<input
					id="customer-name"
					name="name"
					type="text"
					autoComplete="off"
					ref={nameInputRef}
					value={draft.name}
					disabled={disabled}
					aria-invalid={errors.name !== undefined}
					aria-describedby={errors.name === undefined ? undefined : 'customer-name-error'}
					onChange={(event) => updateName(event.target.value)}
				/>
				{errors.name !== undefined && (
					<p className="field-error" id="customer-name-error" role="alert">
						{errors.name}
					</p>
				)}
			</div>

			<div className="field">
				<label htmlFor="customer-email">Email</label>
				<input
					id="customer-email"
					name="email"
					type="email"
					autoComplete="off"
					value={draft.email}
					disabled={disabled}
					aria-invalid={errors.email !== undefined}
					aria-describedby={errors.email === undefined ? undefined : 'customer-email-error'}
					onChange={(event) => updateEmail(event.target.value)}
				/>
				{errors.email !== undefined && (
					<p className="field-error" id="customer-email-error" role="alert">
						{errors.email}
					</p>
				)}
			</div>

			<button type="submit" className="primary" disabled={disabled}>
				Save customer
			</button>

			{result !== null && (
				<p className={result.ok ? 'feedback feedback-ok' : 'feedback feedback-error'} role="status">
					{result.message}
				</p>
			)}
		</form>
	);
}
