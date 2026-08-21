import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CustomerDraft } from '../types';
import { CustomerForm } from './CustomerForm';

afterEach(cleanup);

function fillIn(label: string, value: string) {
	fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function submit() {
	fireEvent.click(screen.getByRole('button', { name: 'Save customer' }));
}

describe('CustomerForm', () => {
	it('sends the normalized name and email to the database on submit', () => {
		const onSave = vi.fn(() => ({ ok: true, message: 'Saved Jordan Fields (jordan@example.com).' }));
		render(<CustomerForm onSave={onSave} />);

		fillIn('Name', '  Jordan   Fields ');
		fillIn('Email', ' Jordan@Example.COM ');
		submit();

		const expected: CustomerDraft = { name: 'Jordan Fields', email: 'jordan@example.com' };
		expect(onSave).toHaveBeenCalledWith(expected);
		expect(screen.getByRole('status')).toHaveTextContent('Saved Jordan Fields (jordan@example.com).');
	});

	it('clears the fields after a successful save so the next customer can be entered', () => {
		const onSave = vi.fn(() => ({ ok: true, message: 'Saved.' }));
		render(<CustomerForm onSave={onSave} />);

		fillIn('Name', 'Jordan Fields');
		fillIn('Email', 'jordan@example.com');
		submit();

		expect(screen.getByLabelText('Name')).toHaveValue('');
		expect(screen.getByLabelText('Email')).toHaveValue('');
	});

	it('does not save when both fields are empty', () => {
		const onSave = vi.fn(() => ({ ok: true, message: 'Saved.' }));
		render(<CustomerForm onSave={onSave} />);

		submit();

		expect(onSave).not.toHaveBeenCalled();
		expect(screen.getByText('Enter the customer name.')).toBeInTheDocument();
		expect(screen.getByText('Enter the customer email.')).toBeInTheDocument();
		expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
	});

	it('does not save a malformed email', () => {
		const onSave = vi.fn(() => ({ ok: true, message: 'Saved.' }));
		render(<CustomerForm onSave={onSave} />);

		fillIn('Name', 'Jordan Fields');
		fillIn('Email', 'jordan-at-example');
		submit();

		expect(onSave).not.toHaveBeenCalled();
		expect(screen.getByText('Enter a valid email, for example jordan@example.com.')).toBeInTheDocument();
	});

	it('clears a field error as soon as the rep starts typing again', () => {
		const onSave = vi.fn(() => ({ ok: true, message: 'Saved.' }));
		render(<CustomerForm onSave={onSave} />);

		submit();
		expect(screen.getByText('Enter the customer name.')).toBeInTheDocument();

		fillIn('Name', 'J');
		expect(screen.queryByText('Enter the customer name.')).not.toBeInTheDocument();
	});

	it('surfaces a database failure and keeps what was typed', () => {
		const onSave = vi.fn(() => ({ ok: false, message: 'jordan@example.com is already in the database.' }));
		render(<CustomerForm onSave={onSave} />);

		fillIn('Name', 'Jordan Fields');
		fillIn('Email', 'jordan@example.com');
		submit();

		expect(screen.getByRole('status')).toHaveTextContent('jordan@example.com is already in the database.');
		expect(screen.getByLabelText('Name')).toHaveValue('Jordan Fields');
	});

	it('disables entry while the database is unavailable', () => {
		render(<CustomerForm onSave={() => ({ ok: true, message: 'Saved.' })} disabled />);

		expect(screen.getByLabelText('Name')).toBeDisabled();
		expect(screen.getByRole('button', { name: 'Save customer' })).toBeDisabled();
	});
});
