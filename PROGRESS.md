# CampaignGuard progress

All planned milestones (M1–M9) are complete.

| Milestone | Status | Evidence |
| --- | --- | --- |
| M1 — Scaffold | Done | Vite entry, package scripts, lockfile, Papa Parse and Vitest installed; build and dev server verified. |
| M2 — CSV, validation, and export | Done | 24 passing tests, including regressions for quoted-empty records and a `__proto__` extra column. |
| M3 — Dashboard | Done | Dashboard wired to the data pipeline; tests, build, desktop, state, export, and mobile browser checks passed. |
| M4 — Verification | Done | 26 tests, production build, browser recovery/export/network/mobile checks, and subpath build serving verified. |
| M5 — README and handoff | Done | README covers the PRD completion criteria; all milestone gates and final acceptance review are recorded. |
| M6 — Issue-specific filtering | Done | DOM-independent filter module, tests, build, and 1,000-record browser match-count checks passed. |
| M7 — Downloadable validation reports | Done | Report serialization, UI wiring, tests, build, and 1,000-record browser download checks passed. |
| M8 — Campaign selection by interest and source | Done | 39 tests, build, release-fix browser checks, mobile/keyboard checks, and README demo steps completed. |
| M9 — Validation search and pagination | Done | Search/pagination modules, 45 passing tests, build, 1,000-record browser checks, report-scope verification, mobile/keyboard checks, and README updates completed. |

## M1 — Scaffold (Done)

### Changes

- Added `package.json` with `dev`, `build`, `preview`, and `test` scripts; `test` runs `vitest run` once by default.
- Installed `papaparse`, `vite`, and `vitest` and generated `package-lock.json`.
- Added `vite.config.js` with `base: './'` for static deployment under a repository subpath.
- Added minimal `index.html`, `src/main.js`, and `.gitignore`.
- Kept the existing `README.md` for M5.

### Checks run

- `npm install` — succeeded (52 packages; npm reported 3 vulnerabilities and warned about an uncovered `esbuild` postinstall script, but the build works).
- `npm run build` — passed; produced `dist/index.html` and a JS asset with relative paths.
- `npm test -- --version` — ran Vitest v3.2.7 through the package script. It exited with code 1 because no test files exist yet; M2 adds the suite.
- `npm run dev -- --port 5173 --strictPort` — dev server started at `http://localhost:5173/`; browser confirmed the entry point rendered the scaffold text.
- Handoff review — the local Vitest binary reported v3.2.7. The default Vite config loader hit a parent-directory access denial in the review sandbox. Running `.\node_modules\.bin\vite.cmd build --configLoader runner` passed, and the generated HTML referenced a relative asset path.

### Decisions

- Use relative Vite asset paths (`base: './'`) so the static build works under any repository subpath.
- A bare `npm test` exits 1 until M2 adds tests; this is expected at M1 and is not a blocker.

## M2 — CSV, validation, and export (Done)

### Changes

- Added `src/csv.js`: Papa Parse-based CSV import with BOM/header trimming, required and extra header handling, duplicate/missing header checks, field-count validation, ignored empty lines, record numbers, and actionable diagnostics for malformed input.
- Added `src/validation.js`: email syntax, duplicate email groups, first-name and consent checks, issue labels, eligibility, and readiness metrics.
- Added `src/segments.js`: eligible-only assignment into `bridge`, `rental`, `construction`, and `unsegmented`.
- Added `src/export.js`: eligible-only CSV serialization with the four required columns in source order and formula protection applied to exported fields only.
- Added `src/pipeline.js`: `analyzeCsv` composes parsing, validation, metrics, and segmentation for the dashboard and demo.
- Added synthetic fixture `src/demo.csv` covering all three named segments, Unsegmented, and the main validation rules.
- Added Vitest suites in `test/csv.test.js`, `test/validation.test.js`, `test/segments.test.js`, and `test/export.test.js`.

### Checks run

- `npm test` — passed: 4 test files, 21 tests. Covers normal imports, import errors and diagnostics, empty cases, validation, consent and metrics, segments, safe export, and the demo fixture through `analyzeCsv`.
- Handoff review — `.\node_modules\.bin\vitest.cmd run --configLoader runner` passed all 21 tests. The default config loader hit the same parent-directory access denial recorded in M1.
- Review fixes — `npm test` passed: 4 test files, 24 tests. Added regressions confirming a `""` record produces a field-count error, empty lines do not affect the reported record number, and a `__proto__` extra column retains its value as an own property.
- Handoff review — confirmed all 24 tests pass with `.\node_modules\.bin\vitest.cmd run --configLoader runner`.

### Review findings (resolved)

- A four-column CSV containing a data record made up of `""` returned an empty dataset. Empty physical lines are now removed before Papa Parse, so the quoted empty field remains a one-field record and produces a field-count error while truly empty lines are still ignored.
- A CSV with an extra column named `__proto__` lost that column's value. Imported fields are now defined as own data properties, preserving `__proto__` and other special header names.

### Decisions

- Email syntax uses a simple deterministic pattern: trimmed value must contain a non-whitespace local part, one `@`, and a dotted domain. Documented for the README in M5.
- Issue labels are plain text: `Missing email`, `Invalid email`, `Duplicate email`, `Missing first name`, and `Marketing consent not confirmed`.
- Data functions remain DOM-independent; `analyzeCsv` is the shared public path for CSV imports and the demo.

## M3 — Dashboard (Done)

### Changes

- Replaced the scaffold markup in `index.html` with the CampaignGuard masthead, import controls, summary cards, validation issues table, eligible segment panel, state panels, and footer.
- Added `src/style.css` using the five DESIGN.md color tokens, tabular numbers, semantic layout, responsive grids, wrapping table cells, confined horizontal table scrolling, and visible keyboard focus.
- Rewrote `src/main.js` to wire `Load demo` and the CSV file picker to `analyzeCsv`, render summary metrics, issues, and segments with `textContent`/DOM nodes, clear results on failure, guard against stale file reads, and download eligible CSV through `serializeEligibleCsv`.
- Implemented initial, error, empty-dataset, zero-eligible, zero-flagged, and processed states with accessible status and alert regions.

### Checks run

- `npm test` — passed: 4 test files, 24 tests.
- `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets.
- Handoff review — all 24 tests and the production build passed independently with `--configLoader runner` on both local binaries.
- Browser (Orca built-in browser, dev server at `http://localhost:5173/`):
  - Initial state showed the import instruction and disabled export.
  - `Load demo` produced 10 total, 4 eligible, 6 flagged, 40% readiness, one eligible record per segment, and six issue rows with all issues shown. Desktop screenshot matched the reference hierarchy and action order.
  - Malformed CSV upload cleared prior results, showed `Import failed: Record 2: expected 4 fields but found 2. Fix the CSV and try again.`, and disabled export.
  - Header-only CSV showed zero counts, `0%` readiness, `The CSV contains no contact records.`, and disabled export.
  - Zero-eligible CSV showed three flagged rows, `0%` readiness, disabled export, and the explanation that export is unavailable.
  - Zero-flagged CSV showed `No validation issues found.` and enabled export; clicking export downloaded `campaignguard-eligible.csv`.
  - Mobile viewport (390x844) with a long synthetic email had no page overflow (`scrollWidth` 390 = `clientWidth` 390); the table scrolled only inside its focusable wrapper, controls remained usable, and issue labels wrapped.

### Decisions

- Kept the M2 issue labels (`Marketing consent not confirmed`) rather than the mockup's example wording; PRD behavior and text-label requirement are unchanged.
- The demo and file picker use the same `analyzeCsv` pipeline; imported values are rendered as text nodes only.
- The M4 verification follow-up for carriage-return-only line endings remains open for M4.

## M4 — Verification (Done)

### Changes

- Fixed terminal line-ending handling in `src/csv.js` for carriage-return-only CSV files; added regression coverage for header-only and data-row CR files, quoted CR line breaks, and blank-line versus quoted-empty handling.
- Disabled export when a file read begins in `src/main.js`; export is re-enabled only after the latest successful import. Stale reads remain ignored.

### Checks run

- `npm test` — passed: 4 files, 26 tests.
- `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets.
- Handoff review — independently confirmed all 26 tests and the production build pass with the local binaries and `--configLoader runner`.
- Browser (Orca built-in browser, dev server at `http://localhost:5173/`):
  - Imported a valid CSV, then a malformed CSV (error shown and export disabled), then the valid file again; recovery succeeded with 2 eligible records and enabled export.
  - Downloaded export contained exactly `email,first_name,marketing_consent,loan_interest`, `alex@example.test,Alex,yes,bridge`, and `jordan@example.test,Jordan,yes,rental`.
  - Paused a 5-second file read; during the pending read export was disabled with status `Reading cg-zero-flagged.csv…`; after completion status changed to `Imported cg-zero-flagged.csv.` and export re-enabled.
  - Resource requests were unchanged before and after imports and export download (no network requests for import/export).
  - Mobile viewport at 390x844 with the demo confirmed no page overflow (`scrollWidth` 390 = `clientWidth` 390) and reachable controls.
- Production build served at `http://127.0.0.1:4174/CampaignGuard/` from a copied `dist/` directory under a GitHub Pages-style subpath: the page loaded `.../CampaignGuard/assets/index-*.js` and CSS via relative paths, and `Load demo` produced the expected 10/4/6/40% dashboard.

### Unverified

- None.

## M5 — README and handoff (Done)

### Changes

- Replaced the placeholder README with concise documentation covering the business problem, features, architecture, usage, CSV schema and synthetic example, validation and export rules, privacy, limitations, GitHub Pages deployment, the actual AI-assisted workflow, and future enhancements.
- Documented the verified local subpath test separately from a live GitHub Pages deployment.

### Checks run

- README commands checked against `package.json`: `npm install`, `npm run dev`, `npm test`, `npm run build`, and `npm run preview` match the project scripts.
- `npm test` — 26 passing tests (recorded in M4).
- `npm run build` — production build passed (recorded in M4).
- Browser verification results recorded in M3/M4 cover the demo, invalid import after success, recovery, export, responsive layout, network inactivity during import/export, and local subpath serving.
- Closeout review — independently confirmed all 26 tests and the production build with `--configLoader runner`. Clarified which fixes have automated regression coverage and which were verified in the browser.

### Final acceptance review

- Vitest suite and production build pass.
- Browser checks cover the demo, invalid-after-valid import, valid recovery, export, responsive layout, and GitHub Pages-style repository-path serving (local subpath).
- README covers the business problem, features, architecture, usage, schema, validation rules, limitations, AI-assisted workflow, and future enhancements as required by `PRD.md`.
- Remaining gaps in MVP scope: none recorded. The local repository-subpath serving test passed. Live GitHub Pages deployment is outside the completed work.

## MVP closeout

All milestones M1–M5 are Done. No open blockers.

## M6 — Issue-specific filtering (Done)

### Changes

- Added `src/filters.js` with `ALL_ISSUES`, issue option labels, and DOM-independent `filterFlaggedRecords` for reuse by M7.
- Added the labeled **Issue** select, polite match-count status, and `No flagged records match this issue.` state to the validation issues panel.
- Reset the filter on new imports/demo loads, disabled it while reading and after failures, and kept metrics, segments, and eligible export dataset-wide.
- Added `test/filters.test.js` covering all-issues results, exact matching, multi-issue records appearing once with all labels, eligible exclusion, source order, and zero matches.

### Checks run

- `npm test` — passed: 5 files, 31 tests.
- `npm run build` — passed.
- Handoff review — independently confirmed all 31 tests and the production build with the local binaries and `--configLoader runner`.
- Browser (Orca built-in browser at `http://localhost:5173/`) with `examples/campaignguard-synthetic-1000.csv`:
  - Dataset totals stayed 1000 total / 800 eligible / 200 flagged / 80% across filter changes.
  - `All issues`: 200 of 200 flagged records.
  - `Duplicate email`: 50 of 200 flagged records.
  - `Invalid email`: 30 of 200 flagged records.
  - `Missing first name`: 30 of 200 flagged records.
  - `Marketing consent not confirmed`: 90 of 200 flagged records.
  - `Missing email`: 0 of 200 flagged records, with the table hidden and the no-match message shown.
  - Selecting **Load demo** after filtering reset the selector to **All issues** and showed 6 of 6 flagged records.

## M7 — Downloadable validation reports (Done)

### Changes

- Added `REPORT_COLUMNS` and DOM-independent `serializeValidationReport` in `src/export.js`, reusing `protectFormulaValue` and Papa Parse serialization.
- Added the **Download validation report** button to the issue toolbar, reusing M6 matching records as the report scope.
- Report download uses `campaignguard-validation-report.csv`, contains `record_number,email,issues` in that order, joins issue labels with ` | `, and protects every report field.
- Disabled the report button during pending imports, after errors, and whenever the active filter has no matches; eligible export remains independent.
- Added `test/report.test.js` covering filter scope, source order, multi-issue rows, raw invalid email protection, and stored-value preservation.

### Checks run

- `npm test` — passed: 6 files, 34 tests.
- `npm run build` — passed.
- Handoff review — independently confirmed all 34 tests and the production build with `--configLoader runner`. Round-tripped the sample downloads through Papa Parse and verified the report headers, source order, and row counts of 200, 50, and 800 for All issues, Duplicate email, and eligible export respectively.
- Browser (Orca built-in browser at `http://localhost:5173/`) with `examples/campaignguard-synthetic-1000.csv`:
  - **All issues** report downloaded with header `record_number,email,issues` and 200 data rows.
  - **Duplicate email** report downloaded with header `record_number,email,issues` and 50 data rows.
  - **Export eligible CSV** still downloaded 800 data rows with the four eligible columns.
  - **Download validation report** was disabled with form status `0 of 200 flagged records` under the zero-match **Missing email** filter.
  - During a paused 5-second read, report and filter controls were disabled while status showed `Reading cg-zero-flagged.csv…`.
  - After uploading a malformed CSV, report and filter controls were disabled with status `Import failed.`.

## M8 — Campaign selection by interest and source (Done)

### Changes

- Added DOM-independent `src/campaign.js` with `filterCampaignContacts`, `getCampaignSources`, `normalizeLoanInterest`, and `ALL_SOURCES`.
- Added **Campaign selection** controls to **Eligible segments**: **Loan interest**, **Source**, match count, zero-match message, and **Export segment CSV**.
- Source options are derived from eligible contacts across all named loan segments, deduplicated case-insensitively, and labeled using the first input spelling; **All sources** uses a dedicated empty option value separate from imported values and includes blank/missing source values.
- Segment export reuses `serializeEligibleCsv`; the header export, dataset totals, readiness, and segment counts remain independent of the campaign selection.
- Added `test/campaign.test.js` covering combined matching, source normalization, blank/missing sources, absent `source` header, first-spelling deduplication, eligible-only exclusion, and zero matches.
- Updated the README architecture, export rules, and demo workflow steps.

### Checks run

- `npm test` — passed: 7 files, 38 tests.
- `npm run build` — passed.
- Handoff review — independently confirmed all 38 tests and the production build with `--configLoader runner`.
- Release fixes — `npm test` passed: 7 files, 39 tests; `npm run build` passed. Added regressions for literal source `All`, cross-segment source options, and zero matches when the selected source belongs to another loan segment.
- Release review — independently reran all 39 tests and the production build with `--configLoader runner`. Round-tripped the segment CSVs through Papa Parse to confirm literal `All`, wildcard, and zero-match behavior. Confirmed the 1,000-record sample still exports 360 Bridge contacts and 800 eligible contacts overall.
- Browser (Orca built-in browser at `http://localhost:5173/`) with a synthetic fixture containing `All`, `Event`, a blank source, and `Referral`:
  - **Bridge** + literal source **All** showed `2 matching eligible contacts`; `campaignguard-segment.csv` contained exactly the two `All` rows and excluded the blank/Event rows.
  - Source options listed distinct eligible named-segment sources (`All`, `Event`, `Referral`) from the full dataset.
- Browser with the bundled demo:
  - Source options included `referral` and `event`, with `referral` available only from the Rental segment.
  - Selecting **Bridge** + **referral** showed `0 matching eligible contacts`, displayed `No eligible contacts match this campaign selection.`, and disabled **Export segment CSV**.
  - Selecting **Bridge** + **event** still showed `1 matching eligible contact` with export enabled.
  - Selected **Bridge** + **event**: exported `campaignguard-segment.csv` contained one row for `kenji.mori@example.test`.
- Browser with `examples/campaignguard-synthetic-1000.csv`:
  - Selected **Bridge** + **All sources**: showed `360 matching eligible contacts` and exported 360 segment rows.
  - **Export eligible CSV** still exported 800 rows with the four eligible columns.
  - For the sample without a `source` column, the source selector offered only **All sources**.
- Mobile viewport (390x844): page had no horizontal overflow (`scrollWidth` 390 = `clientWidth` 390); campaign controls wrapped within the panel and stayed visible.
- Keyboard focus reached **Loan interest** with its accessible label present; native selects and buttons retain standard keyboard behavior and visible focus styles.

### Review findings (resolved)

- The imported source value `All` previously collided with the **All sources** wildcard. **All sources** now uses a dedicated empty option value, so literal `All` filters only matching contacts; verified count and exported rows in tests and browser.
- Source options now include distinct eligible sources across all named loan segments, excluding flagged and unsegmented records. Selecting a source available only in another segment shows zero matches and disables segment export; verified in tests and browser.

## M9 — Validation search and pagination (Done)

### Changes

- Extended `src/filters.js` with search: trimmed case-insensitive substrings of imported email or first name plus exact source record number matching, combined with the active issue filter and keeping full source order.
- Added `src/pagination.js` with `PAGE_SIZE = 25` and `paginateRecords` for source-order page slicing and boundary metadata.
- Added the labeled **Search flagged records** field, no-match wording `No flagged records match your filters or search.`, and **Previous/Next** pagination with `Page X of Y · Showing A–B of N matches.` status.
- Search, issue filter, and page reset on fresh CSV/demo loads; search and navigation disable during pending reads and after errors; reports continue to receive the full matching set across all pages.
- Added focused search and pagination tests, plus a report-across-pages test; updated README demo steps.

### Checks run

- `npm test` — passed: 8 files, 45 tests.
- `npm run build` — passed.
- Handoff review — independently confirmed all 45 tests and the production build with `--configLoader runner`. With the 1,000-record sample, independently verified that the duplicate filter has 25 visible rows on page two and 50 report rows, the example email search yields two report rows, and source record `6` yields one.
- Browser (Orca built-in browser at `http://localhost:5173/`) with `examples/campaignguard-synthetic-1000.csv`:
  - **All issues** showed `200 of 200 flagged records` across eight pages with `Page 1 of 8 · Showing 1–25 of 200 matches.` and 25 visible rows; Previous was disabled on page 1.
  - **Duplicate email** showed `50 of 200 flagged records` across two pages with 25 rows per page; page 2 showed `Page 2 of 2 · Showing 26–50 of 50 matches.` and Next was disabled.
  - Downloading the report from page 2 produced 50 data rows, confirming the report uses all matching rows across pages.
  - With **Duplicate email** active, search `THEO.YOUNG.0813` showed `2 of 200 flagged records`, both duplicate-pair emails, one page hidden pagination, and a two-row validation report.
  - Search `6` matched exactly source record 6 (one result).
  - Search `zzzz-nothing` showed the no-match message, hid the table/pagination, and disabled report download.
  - **Load demo** reset search to empty, issue filter to **All issues**, page state, and showed `6 of 6 flagged records` with pagination hidden.
  - **Export eligible CSV** from the sample still produced 800 rows.
  - Pending-import check: search and pagination buttons were disabled while status was `Reading cg-zero-flagged.csv…` and re-enabled after success.
- Mobile viewport (390x844): no page horizontal overflow (`scrollWidth` 390 = `clientWidth` 390); search and pagination controls wrapped within the panel.
- Keyboard focus reached **Search flagged records** and native controls remained keyboard accessible.
- Changes left local for review (not committed).

## Next action

None — all planned milestones are complete and ready for local review.

## Update after each milestone

- Set its status to In progress, Blocked, or Done. Use Done once the gate passes.
- Summarize the changes and record the commands or browser checks actually run with their outcomes. Mark checks that could not be run explicitly.
- Record any scope or behavior decision that affects a later milestone. For a blocker, include the exact failure and what needs to happen next.
- Replace the next action with the next pending milestone or the first unresolved check.

## Open blockers

None recorded.

## Resolved follow-up history

- M4 carriage-return-only line endings: fixed and covered by regressions for header-only files, trailing CR on data rows, quoted CR breaks, and quoted-empty versus blank-line behavior.
- M4 export during pending import: export is disabled at read start and enabled only by the latest successful import.
