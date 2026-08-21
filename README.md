# Customer intake

A single-page app for the sales team: collect a customer's **name** and **email**, save it to a
database, and generate a report of everything collected.

- **Collect** tab — the intake form, the most recent entries, and the database file controls.
- **Report** tab — press *Generate report* for the totals, a breakdown by email domain, and the
  full list of saved customers.

## Requirements

Node.js 20 or newer.

## Getting started

```bash
npm install     # install dependencies
npm run dev     # http://localhost:5173
npm test        # run the test suite
npm run build   # typecheck + produce dist/
```

`npm run build` writes a static bundle to `dist/`. Assets are referenced relatively
(`base: './'` in `vite.config.ts`), so `dist/` can be served from a domain root **or** any
subdirectory — copy it to any static host, no server-side runtime required.

## The database

Customer records are stored in **SQLite**, compiled to WebAssembly ([sql.js]) and running inside
the page. On first start the app creates the database file and applies the schema; from then on
it opens the existing file. It starts **empty** — the only rows it ever holds are customers your
team entered or imported, never sample data. The file is kept in the browser's local storage
under the key `customer-intake.sqlite`, and the bytes are a genuine SQLite file — the schema is:

```sql
CREATE TABLE customers (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL,
    email      TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
);
```

Every insert is flushed straight back to that file, so entries survive a reload. The report is
produced by SQL (`COUNT`, `GROUP BY` on the email domain, `MIN`/`MAX` on `created_at`) against
that database rather than from anything held in React state.

### Moving the database between people and machines

The app is customer-deployed with no sign-in and no back end (per the order), so the database
file belongs to the browser it was collected in. To stop that trapping the data, the **Collect**
tab has a *Database file* card:

- **Download database file** writes the current `customer-intake.sqlite` to disk. Use it as a
  backup — clearing the browser's site data deletes the copy the browser holds — and to hand
  the collected customers to someone else.
- **Load customers from a file** reads a `.sqlite` file and **merges** it into this browser's
  database. Customers whose email is already saved here are skipped, so nothing already
  collected on this machine is overwritten or lost, and the same file can be loaded twice
  safely. The app reports how many rows it added and how many it skipped.

That makes the file a real, portable artifact: reps can pool their work by passing files around
or by keeping the file on a shared drive.

**What this is not:** it is not a live shared database. Two reps collecting at the same time
each write to their own browser until someone merges the files, so there is no single
always-current pool and no concurrent access. A genuinely shared database means running a
server, which is outside the ordered scope ("Hosting: Customer-deployed", "Sign-in: None") and
should be priced as its own piece of work.

## Project layout

```
src/
  App.tsx                     top-level view: tabs, saved customers, report state
  components/
    CustomerForm.tsx          name + email entry with validation
    CustomerTable.tsx         table of customer rows
    DatabaseFileCard.tsx      download / merge the SQLite file
    ReportPanel.tsx           generated report
    ViewTabs.tsx              Collect / Report switch
  db/
    customerDatabase.ts       schema, inserts, imports, and the report queries
    databaseFile.ts           where the SQLite file's bytes are kept
    sqlJs.ts                  loads the SQLite WebAssembly engine
    createBrowserDatabase.ts  the database the running app uses
  downloadFile.ts             hands bytes to the browser as a download
  useCustomerDatabase.ts      opens the database when the app mounts
  validation.ts               name/email rules, shared by the form and the database
```

## Tests

`npm test` runs [vitest] against jsdom. The suite covers the acceptance criteria end to end —
it drives the real UI against a real SQLite database:

- the form submits and rejects blank names and malformed emails;
- a submitted customer is written to the database file and is still there when the app is
  re-opened;
- a duplicate email is refused rather than saved twice;
- the report generates and displays the totals, the domain breakdown, and every saved customer;
- the database the browser really opens (`createBrowserDatabase`) starts empty and round-trips
  through local storage;
- the WebAssembly binary served to sql.js is the one its shipped glue actually requests — the
  test reads the installed `sql.js` package, so it fails if that contract ever changes;
- downloading produces a genuine SQLite file, and loading one back merges it without losing or
  duplicating anything already saved;
- a write that fails (a full local storage quota) leaves the app showing exactly what the saved
  file contains, not one row more.

[sql.js]: https://sql.js.org
[vitest]: https://vitest.dev
