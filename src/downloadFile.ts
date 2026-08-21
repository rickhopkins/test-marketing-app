/**
 * Hands bytes to the browser as a file download. This is how a copy of the
 * SQLite database leaves the machine it was collected on — for a backup, or to
 * pass to someone else on the team.
 */
export function downloadFile(name: string, bytes: Uint8Array, type: string): void {
	const url = URL.createObjectURL(new Blob([toFileBytes(bytes)], { type }));
	const link = document.createElement('a');
	link.href = url;
	link.download = name;
	link.rel = 'noopener';
	link.click();
	URL.revokeObjectURL(url);
}

/**
 * Copies the bytes into a buffer of their own. `Blob` and `File` take a plain
 * `ArrayBuffer`, while a `Uint8Array` may be a window onto a larger — or a
 * shared — buffer, so the copy is what makes the bytes safe to hand over.
 */
export function toFileBytes(bytes: Uint8Array): ArrayBuffer {
	const buffer = new ArrayBuffer(bytes.byteLength);
	new Uint8Array(buffer).set(bytes);
	return buffer;
}
