/**
 * Where the SQLite database file lives.
 *
 * The app ships as a static bundle the customer deploys themselves, so there
 * is no server process to own a file on disk. The database is still a real
 * SQLite file — these adapters decide where its bytes are kept between
 * sessions. `createLocalStorageFile` is what the browser uses;
 * `createMemoryFile` keeps a run isolated (used by the tests).
 */
export interface DatabaseFile {
	/** Returns the stored database bytes, or null when no file exists yet. */
	read(): Uint8Array | null;
	write(bytes: Uint8Array): void;
}

export const DATABASE_FILE_KEY = 'customer-intake.sqlite';

export function createMemoryFile(initial: Uint8Array | null = null): DatabaseFile {
	let bytes = initial;
	return {
		read: () => bytes,
		write: (next) => {
			bytes = next;
		}
	};
}

export function createLocalStorageFile(storage: Storage, key: string = DATABASE_FILE_KEY): DatabaseFile {
	return {
		read: () => {
			const encoded = storage.getItem(key);
			return encoded === null ? null : decodeBase64(encoded);
		},
		write: (bytes) => {
			storage.setItem(key, encodeBase64(bytes));
		}
	};
}

/** Chunked so a large database does not blow the argument limit of fromCharCode. */
function encodeBase64(bytes: Uint8Array): string {
	const CHUNK_SIZE = 0x8000;
	let binary = '';
	for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
		binary += String.fromCharCode(...bytes.subarray(offset, offset + CHUNK_SIZE));
	}
	return btoa(binary);
}

function decodeBase64(encoded: string): Uint8Array {
	const binary = atob(encoded);
	const bytes = new Uint8Array(binary.length);
	for (let index = 0; index < binary.length; index += 1) {
		bytes[index] = binary.charCodeAt(index);
	}
	return bytes;
}
