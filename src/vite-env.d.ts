/// <reference types="vite/client" />

declare module 'sql.js/dist/sql-wasm.wasm?url' {
	const src: string;
	export default src;
}

// sql.js resolves to a different glue build in the browser, which loads its own
// binary — see src/db/sqlJs.ts.
declare module 'sql.js/dist/sql-wasm-browser.wasm?url' {
	const src: string;
	export default src;
}
