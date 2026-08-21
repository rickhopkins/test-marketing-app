# Review — Customer information gathering app

Scope of this review: the working tree at `/workspace` against the product spec
(collect name + email, save to a database, generate and display a simple report) and the
react/web-app stack rules. Nothing was changed.

**Method note:** no shell was available in this review environment, so `npm test`,
`npm run build` and a real browser run could not be executed. Every claim below is read
from the source, the installed `node_modules`, and `package-lock.json`; where a claim
could only be confirmed at runtime it is marked as such.

## Spec conformance

| Acceptance criterion | Status | Evidence |
| --- | --- | --- |
| Form submits | Met | `src/components/CustomerForm.tsx:29-49`; `src/components/CustomerForm.test.tsx` (submit, normalization, field reset, error clearing, disabled state) |
| Data saves to database | Met | `src/db/customerDatabase.ts:161-173` writes to a real SQLite table and flushes the file; `src/db/customerDatabase.test.ts:16-95` asserts the stored bytes begin with `SQLite format 3` and that rows survive a re-open; `src/App.test.tsx:73-84` re-mounts the app and finds the row |
| Report generates and displays | Met | `src/db/customerDatabase.ts:209-225` (`COUNT`, `COUNT(DISTINCT domain)`, `MIN`/`MAX`, `GROUP BY`); rendered by `src/components/ReportPanel.tsx`; `src/App.test.tsx:60-71` drives the UI: save two customers → click *Generate report* → totals, domain breakdown and both rows are on screen |
| Scope limited to name/email/save/report | Met, with a note | No auth, no extra fields; see finding 5 for the two additions |

## Stack rules

- **Depend, don't vendor.** `react` and `react-dom` are ordinary dependencies pinned to
  exactly `19.2.8` (`package.json:13-14`), resolved from the npm registry in
  `package-lock.json:2438-2453`, and installed at `19.2.8`. No vendored, copied or
  CDN-loaded framework code; `index.html` loads only `/src/main.tsx`.
- **Components.** All five components are function components with hooks. The one
  `useRef` (`CustomerForm.tsx:27`) is a focus target used in an event handler, never read
  during render. The only direct DOM writes are `event.target.value = ''` to reset an
  uncontrolled file input (`DatabaseFileCard.tsx:18`) and the anchor used to trigger a
  download (`downloadFile.ts`) — both are cases where no state-driven render exists.
- **Reactivity.** Everything that drives rendering is in `useState`: form draft/errors/
  result (`CustomerForm.tsx:24-26`), report, active tab and the write counter
  (`App.tsx:30-32`), database handle and status (`useCustomerDatabase.ts:18`). No module
  or local mutable variable holds render state. (`sqlJsPromise` in `db/sqlJs.ts:36` is a
  module-level engine-load cache, not UI state.)
- **Effects.** One effect (`useCustomerDatabase.ts:20-49`): dependency array `[create]`
  matches what it closes over, a `cancelled` flag guards the late-resolving promise, and
  the cleanup closes the connection. It is correct under `StrictMode`
  double-invocation — the discarded connection is closed when its promise resolves, and
  `App.test.tsx:73-84` covers the unmount/remount path.
- **Toolchain.** `strict: true` and `include` covering both `src` and `vite.config.ts`
  (`tsconfig.json`); `base: './'` (`vite.config.ts:9`); `build` runs `tsc --noEmit`
  before `vite build`.
- **Test suite proves the spec.** Six test files, none of them a smoke test: end-to-end
  app tests against a real SQLite engine (`App.test.tsx`), database-layer tests including
  persistence, duplicate rejection, report aggregation, an empty database, a failed write,
  and file export/merge (`db/customerDatabase.test.ts`), the module the browser really
  runs (`db/createBrowserDatabase.test.ts`), the wasm-resolution contract read out of the
  installed `sql.js` package (`db/sqlJs.test.ts`), form behaviour
  (`components/CustomerForm.test.tsx`), and validation rules (`validation.test.ts`).

The critical wasm-resolution problem from the previous review round is fixed and pinned:
`db/sqlJs.ts:17-34` maps each filename to its own emitted asset, and I confirmed against
the installed package that `dist/sql-wasm-browser.js` requests `sql-wasm-browser.wasm`
while `dist/sql-wasm.js` requests `sql-wasm.wasm` (both files ship, and sql.js's
`exports` map permits the `./dist/*` deep imports the code relies on). There is also no
seeded demo data anywhere — the database starts empty, asserted in
`db/createBrowserDatabase.test.ts:22-31`.

## Findings

None are blocking. Listed most significant first.

### 1. Each browser holds its own database — the team does not share one (major, product-level)

`createBrowserDatabase` keeps the SQLite file in `window.localStorage`
(`src/db/createBrowserDatabase.ts:13`), so every rep, machine and browser profile has a
separate customer list, and clearing site data destroys it. The order is for "me and my
team of sales people."

This is not hidden: `README.md:48-69` states the limitation plainly, says a genuinely
shared database means running a server and should be priced separately, and the app ships
a *Database file* card that downloads the SQLite file and merges a copy back in
(duplicate emails skipped, so the same file can be loaded twice safely —
`customerDatabase.ts:175-207`, tested in `customerDatabase.test.ts:198-220` and
`App.test.tsx:157-184`).

I am not treating this as a failure: the contract's stack section specifies only
"Data: Simple database", "Sign-in: None" and "Hosting: Customer-deployed", the spec's
acceptance criteria are all met against a genuine SQLite database, and the gap is
disclosed rather than papered over. But it is the one thing that could surprise the
customer at the dock, so it should be confirmed with them before hand-off rather than
left to a README paragraph.

### 2. `PLAN.md` ships describing an architecture that was not built (minor)

`PLAN.md:16-56` specifies `client/` and `server/` packages, Express, `better-sqlite3`,
and `POST /api/customers` / `GET /api/customers` / `GET /api/report`. None of that
exists — the delivered app is a single static bundle with SQLite compiled to WebAssembly.
The as-built approach is defensible (and finding 1 is exactly the trade-off it makes),
but the plan file was never reconciled with it, so a customer cloning the repository gets
a document contradicting the code and a file listing that does not match the tree.

### 3. The download button is fragile across browsers (minor)

`src/downloadFile.ts:6-14` clicks an anchor that was never inserted into the document and
revokes the object URL synchronously on the next line. This works in Chromium and
current Firefox; historically the detached-anchor click and the immediate
`revokeObjectURL` are the two patterns that have failed in Safari and older Firefox, and
the test can't catch it because jsdom stubs both `URL.createObjectURL` and
`HTMLAnchorElement.prototype.click` (`App.test.tsx:131-147`). Appending the anchor and
revoking on a timeout is the usual hardening. Only the file-portability extra is
affected, not any acceptance criterion. Not verified in a real browser here.

### 4. `locateFile` throws on any filename outside its map (minor)

`resolveSqlWasmUrl` (`db/sqlJs.ts:28-34`) raises for an unrecognized request. That is a
deliberate choice, tested at `db/sqlJs.test.ts:54-56`, and correct for the two glue
builds sql.js currently ships. The residual risk is that a future sql.js asks for a third
artifact and the failure surfaces to the rep as a bare "Database unavailable" with the
form disabled. Pinning `sql.js` to an exact version (it is currently `^1.8.0` in
`package.json:15`, resolved to `1.14.2`) would close the gap the same way `react` is
pinned.

Related, minor: `db/sqlJs.test.ts:34` asserts the resolved URL *contains* the requested
filename. That holds in Vite's dev/test pipeline but not in a production build, where the
asset is content-hashed. The real invariant — one distinct URL per requested binary — is
still enforced by the assertion on line 45, so the mapping is safe either way.

### 5. Two features sit slightly outside the stated scope (minor, judgement call)

The spec says "nothing in scope beyond name, email collection, database save, and report
generation." The build adds the database file download/merge card and an email-domain
breakdown in the report. Both are small, both serve the ordered functionality (the first
is the mitigation for finding 1; the second is part of "a simple report"), and neither
adds a field or a data path outside name/email. Flagged only so the pricing side is aware
they were built.

### 6. Smaller observations

- `App.tsx:36-39` derives the customer list by calling `database.listCustomers()` inside
  a `useMemo` keyed on `[database, saveCount]` — an external read during render. It
  cannot go stale today: every mutation path (`handleSave:49`, `handleImport:82`) bumps
  `saveCount`, and a dropped memo only re-reads fresher data. But the invariant is
  convention, not enforcement — a future write path that forgets the counter would
  silently freeze the list. `useSyncExternalStore` would make it structural.
- `customerDatabase.ts:254` reports "it has no customers table" for any read failure on
  an openable SQLite file, so a file that *does* have a `customers` table with different
  columns gets a slightly wrong message. Cosmetic; the row count is unaffected.
- Delivery: the contract line reads "Both — zip download and a git repository". The tree
  is not a git repository and no zip is present. Packaging is normally the pipeline's
  step rather than the code's, so this is noted rather than counted against the build.
  `run-pipeline.sh` is correctly excluded via `.gitignore:36`.

## Assessment

The app does what was ordered: the form submits with validation on both the form and the
database layer, each submission is written to a genuine SQLite database that survives a
reload, and the report is generated by SQL against that database and displayed. The
stack rules are met — React and React DOM pinned at 19.2.8 from npm with nothing
vendored, function components throughout, all render-driving state in React state, a
single well-formed effect with cleanup, strict TypeScript, `base: './'`, and a test suite
that drives the real UI against the real engine rather than a smoke path. Both defects
that failed the previous round (the wasm binary mismatch and the seeded fake customers)
are fixed and now have tests holding them in place.

What remains is one product-level question — the per-browser database — which is
documented, mitigated with a portable database file, and consistent with the ordered
stack, so it belongs in the conversation with the customer rather than in a rejection.
The other findings are minor. I could not execute the test suite or open a browser in
this environment, so the runtime confirmation of finding 3 and of a real in-browser wasm
load is still outstanding.

VERDICT: PASS
