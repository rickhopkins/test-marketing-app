PROJECT-TYPE: web-app
STACK: react/web-app

# Customer Information Gathering App — Implementation Plan

## Product type & stack rationale
This is an interactive, app-like tool (form entry, submission state, report view) for internal sales-team use, so **web-app** is the right product type. The work order already shows **react/web-app** (React + Vite, typed, tested) and nothing in the spec pushes toward another frontend stack (no request for no-framework, no existing codebase to match, no team-stack constraint) — keeping it.

One adjustment worth flagging: the spec requires the form to actually "save to database" and "generate a report" from persisted data — not just hold state in the browser. A pure client-side React app has no durable, shared storage, and the customer's drafted stack explicitly lists "Data: Simple database." Since api-service's only stack (melodic/web-app-php) would mean dropping the React/Vite frontend the customer has already seen and asked for, the better fit is to keep react/web-app for the UI and add a minimal same-repo Node/Express + SQLite API to provide the "simple database." This is a common, lightweight pairing with Vite-built React frontends and keeps everything in the single git repository requested, with no added scope (no auth, matching "Sign-in: None").

## Delivery
Git repository (per customer's explicit answer at intake — overrides the "Both" line in the contract per the rule that conversation specifics win where they disagree... actually contract says "Both — zip download and a git repository". Deliver both: the buildable git repo, plus a zip export of that same repo contents).

## High-level architecture
- `client/` — React + TypeScript + Vite single-page app
  - Customer intake form (name, email)
  - Report view (list of submitted customers + simple aggregate: total count)
- `server/` — Node.js + Express + TypeScript API
  - SQLite database file (via `better-sqlite3`), single `customers` table
  - REST endpoints: `POST /api/customers`, `GET /api/customers`, `GET /api/report`
- No authentication, no styling framework beyond minimal CSS, no mobile-specific work, no integrations — matches "out of scope."

## Files to create

### Root
- `README.md` — setup/run instructions (install, dev, build, deploy notes for customer-deployed hosting)
- `.gitignore` — node_modules, dist, *.db
- `package.json` (workspaces root, or two separate package.json if simpler — see decision below)

### `server/`
- `package.json` — express, better-sqlite3, cors, typescript, ts-node-dev, vitest/supertest for tests
- `tsconfig.json`
- `src/db.ts` — SQLite connection + schema init (`customers` table: id, name, email, created_at)
- `src/routes/customers.ts` — POST create, GET list
- `src/routes/report.ts` — GET aggregate report (total customers, list)
- `src/app.ts` — Express app wiring, CORS, JSON body parsing
- `src/index.ts` — server bootstrap (listen on PORT)
- `src/__tests__/customers.test.ts` — API tests (create + list + validation of name/email required)
- `src/__tests__/report.test.ts` — report generation test
- `data/.gitkeep` — SQLite db file location (db file itself gitignored)

### `client/`
- `package.json` — react, react-dom, vite, typescript, vitest, @testing-library/react
- `tsconfig.json`
- `vite.config.ts` — dev proxy to server API
- `index.html`
- `src/main.tsx`
- `src/App.tsx` — top-level layout, simple nav/tab between "Add Customer" and "Report"
- `src/api/client.ts` — typed fetch wrapper for the two endpoints
- `src/components/CustomerForm.tsx` — name/email fields, client-side validation, submit handler, success/error state
- `src/components/Report.tsx` — fetches and displays customer list + total count
- `src/types.ts` — shared `Customer` type
- `src/App.css` — minimal styling (no design system needed)
- `src/__tests__/CustomerForm.test.tsx` — form validation + submit behavior
- `src/__tests__/Report.test.tsx` — report rendering test

## Key technical decisions
- **Two-package layout** (`client/` + `server/`, each with own `package.json`) rather than a monorepo tool, since the project is small — keeps setup simple for a customer who will self-host.
- **better-sqlite3** for the "simple database": zero external service to stand up, single file, fits "customer-deployed" hosting with no infra assumptions.
- **No auth** — matches "Sign-in: None" exactly; do not add any login scaffolding.
- **Report = simple aggregate view**, not exportable/printable PDF or anything beyond what's asked ("simple report" = count + list of collected customers), matching the tight out-of-scope statement.
- **Validation**: required name + valid email format, enforced both client-side (form) and server-side (API) since this is the only data-integrity requirement implied by "form submits, data saves."
- **Testing**: unit/integration tests on both client (form + report rendering) and server (API create/list/report), enough to verify the acceptance criteria (form submits, data saves, report generates) without over-building.
- **Dev workflow**: `npm run dev` in each package (Vite dev server + ts-node-dev API server with proxy); README documents running both for local testing and building both for deployment.
