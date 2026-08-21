/**
 * Minimal type declarations for the parts of `sql.js` (SQLite compiled to
 * WebAssembly) this app uses. Declaring them here keeps the app's contract
 * with the engine explicit and stable across sql.js releases.
 */
declare module 'sql.js' {
	export type SqlValue = number | string | Uint8Array | null;
	export type BindParams = SqlValue[] | Record<string, SqlValue>;

	export interface Statement {
		step(): boolean;
		getAsObject(): Record<string, SqlValue>;
		free(): boolean;
	}

	export interface Database {
		/** Runs one or more statements, ignoring any rows they return. */
		run(sql: string, params?: BindParams): Database;
		prepare(sql: string): Statement;
		/** Serialises the whole database to the bytes of a SQLite file. */
		export(): Uint8Array;
		close(): void;
	}

	export interface SqlJsStatic {
		Database: new (data?: ArrayLike<number> | null) => Database;
	}

	export interface SqlJsConfig {
		/** Where to fetch `sql-wasm.wasm` from. */
		locateFile?: (file: string) => string;
		/** The `sql-wasm.wasm` bytes, when they are already in memory. */
		wasmBinary?: ArrayBufferView | ArrayBuffer;
	}

	export default function initSqlJs(config?: SqlJsConfig): Promise<SqlJsStatic>;
}
