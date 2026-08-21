import initSqlJs, { type SqlJsStatic } from 'sql.js';
// Vite emits each SQLite WebAssembly binary as a build asset and, with
// `base: './'`, references it relatively — so the app also works when it is
// served from a subdirectory.
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import sqlWasmBrowserUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';

/**
 * sql.js ships two glue builds and chooses between them with an export
 * condition: a bundler resolves `sql.js` to `dist/sql-wasm-browser.js`, Node
 * resolves it to `dist/sql-wasm.js`. Each build loads its own binary by name
 * (`sql-wasm-browser.wasm` / `sql-wasm.wasm`) and the two are separate
 * emscripten artifacts, so `locateFile` has to answer for the file it was
 * actually asked for — returning one hardcoded URL hands the glue the wrong
 * binary. `src/db/sqlJs.test.ts` pins this map against the shipped glue.
 */
const SQL_WASM_URLS: ReadonlyMap<string, string> = new Map([
	['sql-wasm.wasm', sqlWasmUrl],
	['sql-wasm-browser.wasm', sqlWasmBrowserUrl]
]);

/** The filenames this app can serve to sql.js. */
export function sqlWasmFilenames(): string[] {
	return [...SQL_WASM_URLS.keys()];
}

/** Resolves the URL of the WebAssembly binary sql.js asked for by name. */
export function resolveSqlWasmUrl(file: string): string {
	const url = SQL_WASM_URLS.get(file);
	if (url === undefined) {
		throw new Error(`sql.js asked for an unknown WebAssembly file: ${file}`);
	}
	return url;
}

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

/** Loads the SQLite engine once and reuses it for the lifetime of the page. */
export function loadSqlJs(): Promise<SqlJsStatic> {
	if (sqlJsPromise === null) {
		sqlJsPromise = initSqlJs({ locateFile: resolveSqlWasmUrl });
	}
	return sqlJsPromise;
}
