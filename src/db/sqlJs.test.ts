import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { resolveSqlWasmUrl, sqlWasmFilenames } from './sqlJs';

const require = createRequire(import.meta.url);

/**
 * The two glue builds `import initSqlJs from 'sql.js'` can resolve to. A
 * bundler takes the `browser` export condition (`sql-wasm-browser.js`) and
 * Node takes the default one (`sql-wasm.js`); each asks `locateFile` for its
 * own binary by name. These assertions run against the installed package, so
 * they fail if the app stops serving the file the shipped glue requests.
 */
const GLUE_BUILDS = ['sql-wasm.js', 'sql-wasm-browser.js'] as const;

/** The .wasm filename a glue build passes to `locateFile` at runtime. */
function requestedWasmFilename(glue: string): string {
	const source = readFileSync(require.resolve(`sql.js/dist/${glue}`), 'utf8');
	const match = source.match(/["'`](sql-wasm[\w-]*\.wasm)["'`]/);
	if (match === null) {
		throw new Error(`Could not find the .wasm filename requested by ${glue}`);
	}
	return match[1];
}

describe('SQLite WebAssembly resolution', () => {
	it('serves the binary each sql.js glue build actually asks for', () => {
		for (const glue of GLUE_BUILDS) {
			const requested = requestedWasmFilename(glue);

			expect(sqlWasmFilenames()).toContain(requested);
			// The URL has to point at the requested file, not at some other binary.
			expect(resolveSqlWasmUrl(requested)).toContain(requested);
			// And that file has to exist in the installed package.
			expect(() => require.resolve(`sql.js/dist/${requested}`)).not.toThrow();
		}
	});

	it('serves a different binary to the browser build than to the Node build', () => {
		// The bundled app runs the browser glue; handing it the Node binary is
		// what previously left the built app unable to open its database.
		expect(requestedWasmFilename('sql-wasm-browser.js')).toBe('sql-wasm-browser.wasm');
		expect(requestedWasmFilename('sql-wasm.js')).toBe('sql-wasm.wasm');
		expect(resolveSqlWasmUrl('sql-wasm-browser.wasm')).not.toBe(resolveSqlWasmUrl('sql-wasm.wasm'));
	});

	it('resolves to relative URLs so the app works from a subdirectory', () => {
		for (const filename of sqlWasmFilenames()) {
			expect(resolveSqlWasmUrl(filename)).not.toMatch(/^https?:/);
		}
	});

	it('refuses to guess when sql.js asks for a file it does not ship', () => {
		expect(() => resolveSqlWasmUrl('sql-wasm-debug.wasm')).toThrow(/unknown/i);
	});
});
