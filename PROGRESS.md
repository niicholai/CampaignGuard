# CampaignGuard progress

M1–M26 are implemented and verified locally. Phase 2 closes with the session-only retention decision, and the approved Charcoal Lime Constellation audience UI is implemented and verified locally. Phase 3 release verification is recorded below with remaining roadmap gaps before Phase 4.

## Constellation UI refresh

**Implemented and verified locally.** The [approved mockup](design/theme-concepts/03-charcoal-lime-a-constellation-sidebar-matched.png) and [design specification](DESIGN.md) define the darker Constellation canvas, the six-section audience sidebar, the shared sidebar and action bar fill, the quieter row dividers, and the lime and amber metric accents. The audience UI and shared styling now use that layout in standalone and campaign contexts while carrying forward existing validation, campaign, review-history, and export behavior. The updated synthetic-data screenshot is [design/dashboard-screenshot.png](design/dashboard-screenshot.png).

## Milestone status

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
| M10 — CSV preview and manual field mapping | Done (reviewed locally) | 53 tests, build, browser mapping checks, and independent fixture/export verification passed. |
| M11 — Mapping presets, import metadata, and templates | Done (reviewed locally) | 61 tests, build, preset and template checks, and recorded browser checks passed. |
| M12 — Audience reconciliation | Done (reviewed locally) | 66 tests, build, browser checks, and independent disposition/export parity checks passed. |
| M13A — Email suppression CSV | Done (reviewed locally) | 75 tests, build, browser lifecycle evidence, and independent matching/export checks passed. |
| M13B — Contact-ID suppression | Done (reviewed locally) | 82 tests, build, browser evidence, and independent conflict/export verification passed. |
| M14 — Audience comparison | Done (reviewed locally) | 86 tests, build, browser evidence, and independent matching and export-parity checks passed. |
| M15A — Controlled field corrections | Done (reviewed locally) | 93 tests, build, browser checks, and independent verification of the untouched newline regression passed. |
| M15B — Duplicate-group review | Done (reviewed locally) | 98 tests, build, browser evidence, and independent retain/export and invalidation checks passed. |
| M16 — Versioned rule configuration | Done (reviewed locally) | 104 tests, build, browser evidence, and independent ruleset and decision-invalidation checks passed. |
| M17 — Transient campaign workspace | Done (reviewed locally) | 110 tests, build, browser evidence, and independent campaign identity and archive/restore checks passed. |
| M18 — Workspace audience isolation | Done (reviewed locally) | 113 tests, build, context isolation, and independent browser verification of both review fixes passed. |
| M19 — Review snapshots and diffs | Done (reviewed locally) | 123 tests, build, and independent browser verification of policy-evidence pairing after cancelled or rejected replacements passed. |
| M20 — Retention decision | Done (reviewed locally) | [RETENTION.md](RETENTION.md), README, 123 tests, production build, source inspection, and recorded browser evidence reviewed. |
| Constellation UI refresh | Done (local verification, awaiting review) | Charcoal Lime Constellation layout, six-section sidebar, responsive/accessibility checks, 123 tests, build, browser workflow checks, and updated screenshot completed. |
| M21 — Plain-text content preflight | Done | Subject, merge fallback, link syntax/host, and UTM checks with findings/fixes, Not checked states, stale reruns, 18 content-preflight tests, build, and browser checks recorded. |
| M22 — Audience and suppression preflight gates | Done | 15 gate tests, build, and browser evidence for eligibility, suppression conflicts, requirement policy, pending replacements, and historical evidence. |
| M23 — Version-specific campaign approvals | Done | 10 approval/ruleset tests, build, and browser evidence for reviewer labels, blocked approvals, version binding, stale invalidation, and retained history. |
| M24 — Privacy-aware review export | Done | 5 review-export tests, build, and browser download/inspection checks confirming allowlisted fields, unverified/simulated labels, and version binding. |
| M25 — Guided sample campaign and demo reset | Done | 6 sample-campaign tests, build, and browser checks for guided blocker/fix/approval/export, duplicate-free reloading, scoped reset, and unique counters. |
| M26 — Safe HTML email preview | Done | 15 html-preview tests, build, and browser inertness, network, isolation, and reload checks recorded. |
| Phase 3 release verification | Done with gaps recorded | Full sample walkthrough, standalone validator, inert preview, and reload verified on `chore/phase-3-release-verification`; 193 tests, build, and browser evidence recorded below. |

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

## Expanded roadmap baseline

- Confirmed local `HEAD`, GitHub `main`, and successful Pages run `53002853496` at `9cd33ca`. The live page served the M9 controls and compiled asset references. No tags were present at audit time.
- Independently ran all 45 tests, the production build, and fixture/export checks. Results and proposed release controls are recorded in [ENHANCEMENT_PLAN.md](ENHANCEMENT_PLAN.md).

## M10 — CSV preview and manual field mapping (Done, local review)

### Branch and scope

- Created local branch `feature/m10-csv-mapping` from baseline commit `9cd33ca` and preserved existing local documentation changes.
- Kept standard four-header CSV imports direct; alternate-header files open a mapping review instead of immediate validation. No push, merge, or deployment performed.

### Changes

- Split structural parsing into `parseCsvStructure` in `src/csv.js`, exposing trimmed headers, one-based source records, BOM/quoted-field/line-ending handling, duplicate-header and field-count checks while preserving `parseCsv` and `analyzeCsv` contracts.
- Added `src/mapping.js` with suggested canonical matches, `validateMapping` for missing/reused/unknown columns, and `mapCsvRecords` to produce canonical records while preserving original values and record numbers.
- Extended `src/pipeline.js` with `analyzeParsedStructure` and `analyzeMappedCsv`; mapped records reuse existing validation, metrics, segmentation, eligibility export, and report serialization without CSV reprocessing.
- Added the mapping review panel in `index.html`/`src/main.js`: labeled selects for four required fields plus optional source, an Apply mapping gate, Cancel, up to five preview records with source record numbers, text-only rendering, and disabled existing downloads while review is pending.
- New file, Cancel, failed import, or **Load demo** discards any pending mapping; stale reads remain guarded.
- Added synthetic fixture `examples/campaignguard-alternate-headers.csv` (Contact Email, Given Name, Opt-In, Interest, Acquisition channel) with expected results documented below.
- Added `test/mapping.test.js` covering alternate headers, missing/reused mappings, duplicate source headers, malformed rows, BOM/Unicode, embedded newlines, record/value preservation, canonical-equivalent outcomes, and import/export parity for both original fixtures.

### Alternate fixture expectations

- Mapping: `email` → `Contact Email`, `first_name` → `Given Name`, `marketing_consent` → `Opt-In`, `loan_interest` → `Interest`, optional `source` → `Acquisition channel`.
- Expected: 7 total records, 2 eligible, 5 flagged, 29% readiness; segments Bridge 1, Rental 1, Construction 0, Unsegmented 0.
- Expected flagged report rows: record 1 (Duplicate email), 3 (Missing first name), 4 (Duplicate email), 5 (Invalid email | Marketing consent not confirmed), 6 (Missing email).
- Expected eligible export: Liam (row 2) then Priya (row 7), four canonical columns in source order.

### Checks run

- `npm test` — passed: 9 files, 53 tests (including fixture parity and mapped/canonical equivalence).
- `npm run build` — passed.
- Browser (Orca built-in browser at `http://localhost:5173/`) with the alternate fixture:
  - Upload opened the mapping panel with a five-record preview and source record numbers; export/report/segment downloads were disabled.
  - A reused assignment showed `First name reuses the column already mapped to Email.` with Apply disabled.
  - Completed the mapping and applied it: 7 total, 2 eligible, 5 flagged, 29% readiness; segments Bridge 1/Rental 1; issue rows 1, 3, 4, 5, 6 with expected labels; export/report enabled.
  - Cancel discarded the pending mapping, hid the panel, returned to the initial state, and kept downloads disabled.
  - Replacing a pending mapping with **Load demo** hid the mapping panel and loaded the demo (10/4/6/40%) with downloads enabled.
- Existing fixtures: browser confirmed the 1,000-record sample still imports directly with 1000/800/200/80%, 200 of 200 flagged records across eight pages; unit parity tests confirm demo 4 eligible/6 flagged and sample 800 eligible/200 flagged exports remain unchanged.
- Keyboard/mobile: at 390px viewport no horizontal page overflow (`scrollWidth` 390 = `clientWidth` 390), all mapping selects and Apply/Cancel were visible, and keyboard focus reached `map-email`.
- Independent review — all 53 tests and the production build passed with `--configLoader runner`. The alternate fixture produced 7 total, 2 eligible, 5 flagged, and 29% readiness. Confirmed the mapped export order, report source numbers, preservation of the original consent value, and unchanged metrics for both canonical fixtures. No release blockers found.

## M11 — Mapping presets, import metadata, and templates (Done, local review)

### Changes

- Added `src/presets.js` with the bundled synthetic CRM preset (`Contact Email, Given Name, Opt-In, Interest, Acquisition channel`) and ordered, trimmed, case-sensitive header compatibility checks with changed/missing/reordered messages.
- Added mapping-review preset controls: bundled preset, session mapping saved explicitly in memory, and a compatibility status region. Compatible presets fill selectors without applying the import; incompatible presets leave current assignments untouched and require review before Apply mapping.
- Added `src/import-metadata.js` for unique local import IDs (`import-N`), schema version `1.0`, accepted timestamp, source (`file`/`demo`), filename, headers, mapping metadata, and record count. Metadata is displayed as a compact line and only created for accepted direct, demo, or mapped imports.
- Extended optional mapping support to `contact_id`; direct imports retain the optional `contact_id` column, mapped imports can map it, raw ID text is preserved, missing IDs remain absent, and eligibility/duplicate/export schemas are unchanged.
- Added `src/template.js` and **Download template** for `campaignguard-audience-template.csv` with `email,first_name,marketing_consent,loan_interest,source,contact_id` and one synthetic row.
- Added `src/encoding.js` and switched file reads to `arrayBuffer()` + fatal UTF-8 decoding. Valid UTF-8/BOM is accepted; invalid bytes show `The selected file is not valid UTF-8. Re-export it as UTF-8 and try again.` with old results/downloads cleared.
- Added tests in `test/presets.test.js`, `test/encoding.test.js`, `test/metadata.test.js`, and extended `test/mapping.test.js` for contact IDs, presets, and template parity.

### Checks run

- `npm test` — passed: 12 files, 61 tests.
- `npm run build` — passed.
- Browser (Orca built-in browser at `http://localhost:5173/`) with `examples/campaignguard-alternate-headers.csv`:
  - Selecting **Synthetic CRM export** filled all required/source selectors, kept the mapping panel open with downloads disabled, and required explicit **Apply mapping**.
  - Saving the mapping created the page-session preset option; uploading the fixture again and selecting the saved preset reused the assignments successfully.
  - Applying the mapped import showed 7/2/5/29% and metadata `import-1 · schema 1.0 · campaignguard-alternate-headers.csv · mapped`.
- Preset mismatch: uploading a reordered-header CSV and choosing the bundled preset showed `...not compatible... headers are present but in a different order. Current assignments were left unchanged.` and preserved the existing selector assignments.
- Template: downloaded `campaignguard-audience-template.csv` (headers plus synthetic row), then imported it directly with 1 total / 1 eligible / 0 flagged / 100% readiness and metadata `import-2 · schema 1.0 · campaignguard-audience-template.csv`.
- Invalid UTF-8: uploading invalid bytes showed `Import failed: The selected file is not valid UTF-8. Re-export it as UTF-8 and try again.`, hid metadata, cleared the dashboard, and disabled exports. Uploading the valid template recovered to an accepted import with the next metadata ID.
- Reload: reloading reset to the initial state with metadata hidden and downloads disabled; the session-saved mapping was gone, leaving only the bundled preset.
- Existing fixtures still imported directly: demo 10/4/6/40% (`demo dataset`) and 1,000-record sample 1000/800/200/80% with mapping panel hidden; unit parity tests keep alternate and canonical outcomes aligned.
- Narrow viewport 390px: mapping preset/save/contact-id controls fit with no horizontal page overflow (`scrollWidth` 390 = `clientWidth` 390).
- Changes remain local on `feature/m10-csv-mapping`; no push, merge, or deployment performed.
- Independent review — all 61 tests and the production build passed with `--configLoader runner`. Confirmed preset compatibility for the exact header order and rejection of reordered headers, valid BOM/Unicode and invalid UTF-8 handling, template import, and unchanged fixture eligibility. No release blockers found.

## M12 — Audience reconciliation (Done, local review)

### Changes

- Added `src/reconciliation.js` with stable disposition IDs (`eligible`, `consent_not_confirmed`, `invalid_required_data`, `duplicate_email`, `needs_review`), approved precedence, per-record primary disposition, exclusive totals, and separate overlapping issue counts.
- Precedence implemented as approved: Eligible; otherwise Consent not confirmed, Invalid or missing required contact data, Duplicate email, then Needs review fallback (still ineligible). Existing eligibility remains the authority for export/readiness.
- Added compact **Audience reconciliation** panel showing accepted-row accounting, exclusive primary disposition counts, overlapping issue counts, and a visible precedence note; relabeled the readiness card **Readiness (eligibility)**.
- Kept issue filters, search, pagination, campaign selection, eligible export, and report formats unchanged; reconciliation totals are dataset-wide and recomputed only for a newly accepted import.
- Added `test/reconciliation.test.js` covering all buckets, precedence, fallback, empty imports, fixture totals, the sum invariant, and unchanged export eligibility.

### Checks run

- `npm test` — passed: 13 files, 66 tests.
- `npm run build` — passed.
- Browser (Orca built-in browser at `http://localhost:5173/`):
  - Bundled demo: `10 accepted records...`; dispositions Eligible 4, Consent not confirmed 3, Invalid or missing required contact data 1, Duplicate email 2, Needs review 0 (sum 10). Overlapping issues shown separately.
  - 1,000-record sample: dispositions Eligible 800, Consent 90, Invalid/missing 60, Duplicate 50, Needs review 0 (sum 1,000). Applying Duplicate filter, paging, and searching left all disposition/issue counts and metrics unchanged.
  - Sample eligible export still downloaded 800 data rows with the four eligible columns.
  - Alternate fixture (mapped): dispositions Eligible 2, Consent 1, Invalid/missing 2, Duplicate 2, Needs review 0 (sum 7); record 5 still displayed both `Invalid email` and `Marketing consent not confirmed` labels while accounted under Consent not confirmed.
  - Header-only accepted import showed zero counts across every disposition and issue bucket (`0 accepted records; no rows to reconcile.`).
  - Failed structural import showed the error, hid the dashboard and metadata, and disabled export (outside accepted totals).
- Changes left local on `feature/m10-csv-mapping` for review; no push, merge, or deployment performed.
- Independent review — all 66 tests and the production build passed with `--configLoader runner`. Independently confirmed that all three fixture totals reconcile and that each eligible export row count matches its eligible disposition count. The 1,000-record export still contains 800 rows.

## M13A — Email suppression CSV (Done, local review)

### Changes

- Added `src/suppression.js` with list parsing, optional reasons, unique normalized email tracking, whole-list rejection for blank/invalid emails, `contact_id` rejection, matching across every audience row, and effective analysis recomputation from the validated base.
- Added `examples/campaignguard-suppression.csv` with `KENJI.MORI@example.test`, `hiro.tanaka@example.test`, `ava.patel@example.test`, and `unmatched@example.test`, including reasons.
- Added **Suppressed** issue label and primary disposition; suppressed rows retain original issues while becoming ineligible. Eligible export, segment export, issue reports, filters, readiness, and reconciliation all derive from the same effective records.
- Wired suppression picker, preview (up to five source rows), Apply, Cancel, Dismiss, shared pending/preview/error locks, stale-read guards, and separate UTF-8 decoding.
- Active list state remains in memory across audience imports; audience failures preserve the list; failed replacements keep the prior list and disable downloads until Dismiss/retry; header-only lists show `Active list is empty` and clear matches; initial state shows `No suppression list imported`.
- Corrected regression expectations: Ava-only suppression leaves 4 eligible demo contacts; Maya-only suppression leaves 2 eligible alternate-fixture contacts. Both pairs show Suppressed primary disposition and retain Duplicate email.
- Preserved existing ineligibility for unmatched records, including the M12 Needs review fallback.
- Added/updated `test/suppression.test.js` and related disposition/filter expectations.

### Checks run

- `npm test` — passed: 14 files, 75 tests.
- `npm run build` — passed.
- Browser (Orca built-in browser at `http://localhost:5173/`) with demo + suppression fixture:
  - Preview showed filename and four source rows; downloads were disabled until a decision.
  - Applied list showed `Suppression list v1 ... 4 unique addresses · 3 matched unique addresses · 1 unmatched address · 4 suppressed rows`; demo metrics became 10 total / 3 eligible / 7 flagged / 30%; dispositions Suppressed 4, Eligible 3, Consent 2, Invalid/missing 1, Duplicate 0; row labels retained Duplicate/consent issues alongside Suppressed.
  - Full eligible export contained exactly 3 data rows and excluded Kenji, Hiro, and Ava; Bridge + event showed zero matches and disabled segment export; Construction + event exported one eligible Carol row.
  - Rejected replacement (`not-an-email`) showed `Suppression list rejected: Record 1: email is invalid.`, preserved active list v1 and its metrics, disabled all three downloads, and Dismiss restored downloads with v1 still active.
  - Paused replacement read kept all downloads disabled and active list preserved; preview Cancel restored downloads with prior list unchanged.
  - Header-only empty list export/apply displayed `Active list is empty`, restored demo to 4 eligible, and cleared Suppressed issues/disposition matches.
  - Audience import failure hid results but preserved active suppression list v3 and reasons.
  - Narrow viewport 390px had no horizontal overflow; keyboard focus reached **Import suppression list**.
- Changes remain local on `feature/m10-csv-mapping`; no push, merge, or deployment performed.
- Independent review — confirmed all 75 tests and the production build with `--configLoader runner`. Independently verified three matched addresses, one unmatched address, four suppressed audience rows, three eligible export rows, zero Bridge + event matches, invalid-list rejection, and restoration to four eligible on empty replacement. Reviewed the picker handlers and the shared download locks against the recorded browser checks.

## M13B — Contact-ID suppression (Done, local review)

### Changes

- Extended `src/suppression.js` to accept `email`, `contact_id`, or both headers plus optional `reason`; rows require at least one nonblank identifier and invalid supplied emails reject the whole file. IDs are trimmed, case-sensitive, leading-zero preserving; raw values remain preserved.
- Added `analyzeSuppressionMatches` with conservative key matching: union of email/ID matches, exact trimmed ID matching, missing IDs never matching, two-key conflict detection when both identifiers match different record sets, ambiguous-ID conflict when an ID matches multiple audience rows, and unmatched rows when neither key matches.
- Suppression now suppresses the full matched union; conflicts never pick an identity or restore eligibility. Primary Suppressed disposition and original issues remain visible.
- Added **Suppression match evidence** UI showing source row, status, email matches, contact_id matches, and affected audience rows; recomputes when the audience changes. Mixed/ID-only summaries show exclusive matched/unmatched/conflict source-row counts and affected audience rows counted once; email-only summary and CSV schemas remain unchanged.
- Kept existing M13A lifecycle: preview/apply/cancel, pending/preview/error export locks, rejected replacement preserving active list, empty-list replacement, stale guards.
- Added `test/suppression-contact-id.test.js` and updated suppression parsing expectations.

### Checks run

- `npm test` — passed: 15 files, 82 tests.
- `npm run build` — passed.
- Browser (Orca built-in browser at `http://localhost:5173/`) with synthetic audience IDs `001`, `1`, `CRM-A`, `crm-a`, blank, and repeated `DUP`:
  - Preview of two-key conflict (`id1@example.test` + ID `1`) showed `0 matched source rows · 0 unmatched source rows · 1 conflict source row · 2 affected audience rows`, evidence `source row 1 · Conflict · email matches 1 · contact_id matches 2 · affected rows 1, 2`, and disabled exports.
  - Applied conflict suppression produced 5 eligible / 2 suppressed dispositions; active status showed `... 1 conflict source row · 2 suppressed audience rows`; full eligible export contained 5 rows and excluded both `id1@example.test` and `id2@example.test`.
  - Bridge + event showed zero matches and disabled **Export segment CSV**, confirming both conflicting records were excluded from segmented eligibility.
  - Rejected replacement (`not-an-email`) preserved active list v1, metrics, evidence, and disabled all downloads; Dismiss restored downloads.
  - Empty-list replacement displayed `Active list is empty`, returned all 7 audience rows to eligible, and cleared Suppressed counts.
  - Paused suppression read locked downloads; awaiting preview kept locks; applying the M13A email-only fixture restored the unchanged summary (`4 unique addresses · 3 matched unique addresses · 1 unmatched address · 4 suppressed rows`) and 3 eligible demo contacts.
- Changes remain local on `feature/m10-csv-mapping`; no push, merge, or deployment performed.
- Independent review — all 82 tests and the production build passed with `--configLoader runner`. Verified that a two-key conflict suppresses both matched rows, case-sensitive IDs stay distinct, and the resulting full and segmented eligible selections exclude all matched records.

## M14 — Audience comparison (Done, local review)

### Changes

- Added `src/comparison.js` with deterministic one-to-one matching: unique trimmed case-sensitive `contact_id` first, then unique valid-email fallback only when at least one side lacks an ID and both rows remain unmatched.
- Duplicate IDs on either side and unresolved shared emails produce ambiguous records rather than additions/removals. Invalid emails are excluded from fallback matching.
- Added `compareRecordValues` with existing normalization for email, consent, loan interest, and source; trimmed case-sensitive comparison for names and IDs; suppression-state comparison and `newlySuppressed` tracking. Original values remain in evidence.
- Added in-memory baseline controls (**Set comparison baseline**, **Clear baseline**) and comparison panel showing import references, suppression versions/states, counts, added/removed/changed/unchanged/ambiguous records, source references, match method, differences, and newly suppressed pairs.
- Comparison is read-only; current audience metrics, exports, and segmented exports remain unchanged. Pending/failed imports hide results and preserve baseline; active suppression changes recompute current results without altering baseline; reload clears baseline.
- Added `test/comparison.test.js` covering exact-ID email change, email fallback, repeated IDs/emails, conflicting IDs, additions/removals, unchanged pairs, newly suppressed pairs, normalization/evidence, deterministic pairing, reconciliation invariants, and prior-suppressed changes.

### Checks run

- `npm test` — passed: 16 files, 86 tests.
- `npm run build` — passed.
- Browser (Orca built-in browser at `http://localhost:5173/`) with synthetic before/after audiences:
  - Captured baseline on `import-1`; baseline info showed import ref, schema, 4 records, and `no suppression list`. Same-import comparison message hid results.
  - Replaced audience with `import-2`: showed Added 1, Removed 1, Changed 1, Unchanged 2, Ambiguous 0 with source refs, `matched by contact ID`, and Email `old@example.test` → `new@example.test`.
  - Applied a suppression replacement: comparison hid while pending, then recomputed to Changed 2 (Newly suppressed 1), Unchanged 1; current info showed `suppression list v1` while baseline remained `no suppression list`.
  - Eligible export stayed 3 rows; Bridge + event segment count stayed 2 matching eligible contacts.
  - Failed import hid dashboard/results and preserved baseline info.
  - Clear baseline returned to `No comparison baseline set.`; reload cleared a re-captured baseline and returned to initial state.
  - Pending audience read hid comparison results with `Import pending — comparison results hidden; baseline preserved.` and baseline info intact.
  - Narrow 390px viewport had no horizontal overflow; keyboard focus reached **Clear baseline**.
- Changes remain local on `feature/m10-csv-mapping`; no push, merge, or deployment performed.
- Independent review — all 86 tests and the production build passed with `--configLoader runner`. Independently verified ID pairing despite an email change, unique-email fallback, conflicting IDs reported as ambiguous, preserved baseline evidence after suppression, and unchanged current export after comparison.

## M15A — Controlled field corrections (Done, local review)

### Changes

- Added `src/corrections.js` with `validateCorrection` for changed email/first-name fields only, `applyCorrectionsToRecords` preserving original canonical values, original mapped source values, source record numbers, and original email, plus `revalidateAudienceCorrections` for full validation and suppression recomputation.
- Extended suppression matching in `src/suppression.js` to check both original imported email and corrected email alongside unchanged contact ID.
- Added flagged-row correction editors showing import ID, source record number, original/current values, email/first-name inputs, inline validation, and explicit **Apply correction**.
- Added in-memory change log, **Undo last correction**, **Reset corrections**, and original-versus-current eligible/readiness summary using the same accepted population and active suppression policy.
- Corrections revalidate the whole audience (duplicate checks, consent, readiness, reconciliation, segments, comparison current side, reports, and full/segment exports). New accepted audiences clear the correction log; pending imports disable edit/undo/reset controls and downloads; failed imports clear results.
- Added `test/corrections.test.js` covering eligibility repair, duplicate introduction, consent preservation, suppression via original/corrected/ID, mapped source preservation, undo/reset revalidation, field validation, and untouched embedded-newline email correction followed by explicit email repair.

### Checks run

- `npm test` — passed: 17 files, 93 tests.
- `npm run build` — passed.
- Browser (Orca built-in browser at `http://localhost:5173/`):
  - Demo row 10 missing-email correction to `ines.silva@example.test` changed metrics from 4 eligible/40% to 5 eligible/50%, logged `Source record 10 · Email: "" → "ines.silva@example.test"`, increased full export to 5 rows, and Bridge + event matches from 1 to 2.
  - Undo restored 4 eligible/40%, hid the log entry, disabled undo/reset, and returned Bridge + event to 1 match; Reset corrections returned to original state.
  - Consent bypass check: correcting demo row 8 first name to Gina left `Marketing consent not confirmed` and 4 eligible unchanged.
  - Suppression bypass check: with the email suppression fixture active (3 eligible), changing row 9 email to `new.hiro@example.test` kept `Suppressed`, preserved original email evidence `hiro.tanaka@example.test` in the editor, and kept eligibility at 3.
  - Pending 3-second audience import disabled correction inputs/Apply/Undo/Reset and all downloads; completed sample import cleared the correction log and showed 800 eligible / 80% with controls reset.
  - Narrow 390px viewport had no horizontal page overflow; table scrolling stayed inside its wrapper; keyboard focus reached correction input `correction-email-6`.
- Changes remain local on `feature/m10-csv-mapping`; no push, merge, or deployment performed.

### Independent review finding (resolved)

- The row editor previously submitted both inputs even when only one was edited, so an embedded-newline email sanitized by the single-line email input could be silently changed during a first-name-only correction.
- Fixed by tracking explicitly edited fields per editor (`input`/`change`) and submitting only those dirty fields; untouched values are omitted from the correction proposal and preserved exactly from stored records.
- Browser regression at `http://localhost:5174/` with quoted email `"a@\nexample.test"` and eligible row `ok@example.test`: initial 1 eligible / 1 flagged; first-name-only correction logged only `Source record 1 · First name: "" → "Ada"`, kept the exact newline email `a@\nexample.test`, kept `Invalid email`, remained 1 eligible/50%, and both full and Bridge + event segment exports contained only `ok@example.test`. An explicit email correction to `nora@example.test` then made the row eligible (2 eligible, 100%), and both full and Bridge + event segment exports contained both rows.
- Unit regression `preserves an untouched embedded-newline email through first-name correction and allows an explicit email repair` covers the same behavior.
- Re-review — independently confirmed all 93 tests and the production build with `--configLoader runner`. Inspected the editor's changed-field submission and independently confirmed a first-name-only correction preserves the newline, the Invalid email issue, and exclusion from both full and segment exports. An explicit valid email correction makes the row eligible and includes it in both exports.

## M15B — Duplicate-group review (Done, local review)

### Changes

- Added `src/duplicate-review.js` with duplicate-group construction from validated corrected records, retain eligibility rules and explanations, stable group fingerprints, explicit retain/exclude decisions, decision invalidation, and post-decision effective record recomputation.
- Retain is allowed only when the selected candidate's sole issue is Duplicate email, every group member has confirmed consent, no member is suppressed, and the group has at most one distinct nonblank case-sensitive contact ID. Exclude group is always available.
- Added stable **Excluded by duplicate review** issue label and dedicated primary disposition placed after Suppressed, Consent not confirmed, and Invalid/missing required contact data.
- Added **Duplicate review** panel showing groups side by side with source record numbers, names, emails, IDs, all issue labels, original-versus-corrected values, per-candidate retain-unavailable reasons, explicit **Retain selected record** / **Exclude group**, decision status, and **Undo decision**.
- Decisions are in memory, tied to import ID, normalized email, member fingerprint, and suppression version. Group-affecting corrections, undo/reset, suppression replacement, or a new accepted import invalidate/clear decisions; unrelated groups stay intact. Existing edit/export locks disable duplicate controls during pending imports or suppression decisions.
- Full and segment exports, readiness, flagged counts, reconciliation, reports, comparison current side, and filters all use the same effective records after duplicate decisions.
- Added `test/duplicate-review.test.js` covering safe retain, separate IDs, conflicting consent, suppressed member, invalid required data, retain/exclude exports, undo, forced-retain rejection, correction invalidation, unrelated group preservation, and suppression replacement invalidation.

### Checks run

- `npm test` — passed: 18 files, 98 tests.
- `npm run build` — passed.
- Browser (Orca built-in browser at `http://localhost:5175/`):
  - Loaded synthetic 10-row duplicate audience with an ID-6 suppression list: duplicate panel showed 5 groups and 0 reviewed; consent/suppressed/separate-ID/invalid-data candidates showed `Retain unavailable` reasons and disabled radios.
  - Retained source record 1 in `dup@example.test`: readiness 0% → 10%, eligible 0 → 1, flags 10 → 9; retained card showed `Review outcome: retained`, source record 2 showed `Duplicate email | Excluded by duplicate review`, reconciliation showed Excluded by duplicate review 1. Full export and Bridge + event segment export each contained exactly the single retained row; validation report row 2 carried both labels.
  - Excluded the group: eligible returned 0 and exports disabled; Undo decision restored default `Duplicate email` issues without `Excluded by duplicate review` and no decision.
  - Correction on record 2 first name invalidated only the changed group decision, preserved the unrelated `split@example.test` exclusion decision, displayed the invalidation notice, and kept original-versus-corrected evidence visible.
  - Applying an empty replacement suppression list incremented list version, invalidated remaining decisions, cleared review count to 0, and required fresh review.
- Changes remain local on `feature/m10-csv-mapping`; no push, merge, or deployment performed.
- Independent review — all 98 tests and the production build passed with `--configLoader runner`. Confirmed a safe retain exports one exact row in both eligible export scopes, an unconfirmed-consent group blocks retention, and suppression replacement and undo remove retained eligibility.

## M16 — Versioned rule configuration (Done, local review)

### Changes

- Added `src/rules.js` with stable rule IDs, descriptions, severity/applicability/version metadata, `ruleset-v1` (source off) and `ruleset-v2` (source required) identifiers, and `evaluateRuleStatuses` producing Passed/Failed/Not checked/Not applicable outcomes with passed/failed record counts.
- Added optional **Missing acquisition source** issue and optional `requireSource` support in validation/pipeline/revalidation; integrated into issue filters, reports, rule statuses, and invalid-required-data disposition when enabled.
- Added **Validation rules** panel with the labeled **Require acquisition source** toggle, effective ruleset version, current-policy explanation, and per-rule status counts. Toggles honor pending import/mapping and suppression-review locks and remain in page memory.
- Ruleset changes re-evaluate the accepted audience with current corrections/suppression before duplicate review, update totals/readiness/segments/exports, and invalidate duplicate decisions through ruleset version context (stale decisions do not return when toggling back).
- Comparison baselines capture ruleset version; comparison info shows baseline and current versions plus a policy-difference note when they differ.
- README updated with the configurable source rule, effective ruleset versions, rule statuses, and behavior. Added `test/rules.test.js` covering catalog metadata, sample behavior, source-bearing fixtures, all four statuses, header-only imports, deterministic re-evaluation, consent/suppression enforcement, and duplicate decision invalidation.

### Checks run

- `npm test` — passed: 19 files, 104 tests.
- `npm run build` — passed.
- Browser (Orca built-in browser at `http://localhost:5176/`):
  - 1,000-record sample with rule off: `800 eligible / 200 flagged / 80% readiness`, `ruleset-v1`, Acquisition source `Not applicable`, Suppression `Not checked`, export enabled.
  - Rule on: `0 eligible / 1000 flagged / 0% readiness`, `ruleset-v2`, `Missing acquisition source` issue count 1000, Acquisition source `Failed (0 passed · 1000 failed)`, eligible and segment exports disabled.
  - Rule off again restored 800 eligible / 80%, `ruleset-v1`, export enabled, and policy note hidden.
  - Baseline captured with `ruleset-v1`; after toggling on, comparison showed current `ruleset-v2` and `Policy difference: baseline ruleset-v1, current ruleset-v2.`
  - Source-bearing fixture: rule off 3 eligible / 1 flagged (consent); rule on 1 eligible / 3 flagged with two `Missing acquisition source` rows and consent row unchanged; applying suppression left eligible at 0 and toggling off kept suppressed row plus consent flagged (2 eligible).
  - Duplicate decision invalidation: retaining a duplicate then toggling source on cleared review count to 0 with invalidation notice and eligible 0; toggling back off did not restore the stale decision.
  - Header-only import with rule on showed zero totals and rule statuses without errors; exports disabled.
  - Narrow 390px viewport had no horizontal overflow; keyboard focus reached `#require-source`.
- Changes remain local on `feature/m10-csv-mapping`; no push, merge, or deployment performed.
- Independent review — all 104 tests and the production build passed with `--configLoader runner`. Independently verified 800 eligible with the source rule off, 1,000 missing-source issues and zero eligible with it on, and 800 eligible again when off. Confirmed the previously retained duplicate remains ineligible after switching rulesets and switching back.

## M17 — Transient campaign workspace (Done, local review)

### Changes

- Added `src/workspace.js` with stable internal campaign IDs, required nonblank-name validation, date-valued planned send date validation, and pure create/open/list/update/duplicate/archive/restore operations over in-memory workspace state.
- Campaign metadata includes optional owner label, objective, loan product, audience type, planned send date, campaign tracking ID, and notes; internal ID is distinct from tracking ID and preserved across edits/archive/restore.
- Duplicate creates a new internal ID, copies descriptive fields, names the copy `<name> (copy)`, and leaves the tracking ID blank while preserving the source campaign.
- Added **Standalone validator** / **Campaign workspace** navigation. The standalone data layer and DOM state stay intact while hidden and when returning.
- Added campaign list, detail form, create/save validation messages, open, duplicate, archive, restore, separate archived list with no active editor, empty-list messages, and `No audience attached yet.` copy.
- All user-entered values render through `textContent`/input values; no audience copies, snapshots, approval states, workspace exports, persistence, or sharing were added.
- README documents the current-session workspace behavior, actions, and session-clearing.
- Added `test/workspace.test.js` covering empty lists, required-name/date validation, stable IDs, two-campaign independence, duplicate IDs/tracking IDs, archive/restore ID stability, and unknown IDs.

### Checks run

- `npm test` — passed: 20 files, 110 tests.
- `npm run build` — passed.
- Browser (Orca built-in browser at `http://localhost:5177/`):
  - Empty workspace showed active and archived empty messages, editor placeholder, and `No audience attached yet.`
  - **Create campaign** + Save with blank name showed `Campaign name is required.` and added no campaign; filling metadata created `campaign-1` with literal HTML-like name/objective text (`window.__xss` stayed undefined).
  - Created second campaign `campaign-2` with independent fields; opened `campaign-1` and confirmed its metadata/date/tracking ID.
  - Duplicate produced `campaign-3` with `(copy)` name, blank tracking ID, copied fields, and original `campaign-1` tracking ID `TRK-001` intact.
  - Archive moved `campaign-3` to the archived list, hid the editor, showed only **Restore**; restore moved it back with stable `campaign-3` ID and blank tracking ID.
  - Returned to standalone validator: 1,000-record sample remained 1000 total / 800 eligible / 200 flagged / 80%; exports remained enabled and downloaded export preserved the 800-row 38,914-byte output.
  - Reload cleared standalone and workspace state (0 total, empty active/archived lists).
  - Narrow 390px viewport had no horizontal overflow; keyboard focus reached **Create campaign**.
- Changes remain local on `feature/m10-csv-mapping`; no push, merge, or deployment performed.
- Independent review — all 110 tests and the production build passed with `--configLoader runner`. Confirmed a duplicate gets its own internal ID and blank tracking ID while preserving the original. Archive and restore keep the same ID. Reviewed the view switch and the recorded browser check that the standalone sample remained at 800 eligible after workspace navigation.

## M18 — Workspace audience isolation (Done, local review)

### Changes

- Added `src/contexts.js` with page-memory context states keyed by stable campaign ID plus the standalone context; stores accepted imports, mapping presets, suppression lists, rule settings, comparison baselines, correction logs, duplicate decisions, selected filters/search/page, and selected segment per context.
- Added **Manage audience** on active campaign details, a visible campaign context banner with **Return to campaign details**, and a 390px-friendly context navigation path.
- Campaign detail now shows the accepted import reference and readiness counts (`Accepted import: import-N · file · schema · records · eligible · readiness`) or `No audience attached yet`.
- Context switching saves the outgoing context's accepted results/policies, discards pending file reads, mapping/suppression previews, errors, and unsaved editor input, invalidates async tokens so late completions cannot apply to the new context, restores the target's last accepted state, and re-renders filters, segments, rules, exports, and audience summaries.
- Newly created/duplicated campaigns get fresh empty contexts. Archiving makes the campaign's audience inaccessible; restoring loads the same context and detail summary. Reload clears all contexts and workspace metadata.
- Demo loading and each full/segment/report download use the active context's effective records only. README documents context isolation, switching/race behavior, and session-only storage.
- Added `test/contexts.test.js` covering standalone/campaign context defaults, independence, and fresh state creation.

### Checks run

- `npm test` — passed: 21 files, 113 tests.
- `npm run build` — passed.
- Browser (Orca built-in browser at `http://localhost:5178/`):
  - Standalone loaded the 1,000-record sample (1000 total / 800 eligible / 200 flagged / 80%); Campaign Alpha and Campaign Beta were created.
  - Campaign Alpha audience: imported `cg-m18-alpha.csv` (3 total / 2 eligible / 1 flagged), enabled source rule (`ruleset-v2`), corrected record 2 first name to Ava, applied suppression for `alpha3@example.test`; final 3 total / 2 eligible / 1 flagged / 67%. Selected issue filter `Suppressed` and Bridge + event segment persisted; full export contained `alpha1`/`alpha2` only and segment export contained `alpha1` only.
  - Campaign Beta audience: fresh context with no dataset; imported `cg-m18-beta.csv` (2 total / 1 eligible / 1 flagged / 50%), source rule off (`ruleset-v1`), no suppression/corrections; full export contained only `beta1`.
  - Standalone remained 1000/800/200/80% with `ruleset-v1` and no suppression; downloaded export had 800 rows with no alpha/beta emails.
  - Mapping preview in Beta was discarded on switching to standalone; Beta restored its last accepted 2/1/1 state with mapping panel hidden.
  - Suppression preview in Beta was discarded on switching; Beta restored no-list state and 2/1/1.
  - Paused audience read (3s) switched to standalone: late completion ignored; standalone stayed 800/80 and Beta restored 2/1/1.
  - Paused suppression read switched contexts: late completion ignored; standalone stayed 800/80 and Beta restored no suppression/2/1/1.
  - Failed Beta import cleared only Beta results; switching to standalone kept 800/80, and returning to Beta showed empty initial state.
  - Duplicate Alpha (`campaign-3`) had no audience attached and opened an empty context; archiving original Alpha removed active editor/access, restoring reopened `campaign-1` with its audience summary and preserved context (3/2/1/67%, ruleset-v2, suppression v1, correction log, `Suppressed` filter, Bridge + event selection).
  - Standalone return preserved sample export parity (800 rows, no cross-context emails).
  - Reload cleared standalone and workspace contexts (0 records, empty active/archived lists).
  - Narrow 390px viewport had no horizontal overflow; keyboard focus reached navigation controls and Manage audience.
- Changes remain local on `feature/m10-csv-mapping`; no push, merge, or deployment performed.

### Independent review findings (resolved)

- Filter/search/page preservation: removed the read-start filter reset so an unfinished replacement import no longer clears the accepted context's filter, query, or page before context capture. Accepted replacements still reset them through `showAnalysis`.
  - Browser regression at `http://localhost:5179/`: standalone sample filtered to `Duplicate email`, searched `@`, and paged to page 2; starting a 6-second delayed replacement and immediately switching to the campaign context and waiting discarded the late completion; returning restored 1000/800/200/80% with `Duplicate email`, search `@`, and `Page 2 of 2 · Showing 26–50 of 50 matches.` A subsequent accepted replacement reset to `All issues`, empty search, and page 1.
- Mapping preset ownership: explicitly saving a session mapping now immediately updates the owning context snapshot while keeping accepted state intact, so context switch still discards the preview/unsaved assignments but retains the saved preset.
  - Browser regression: saved bundled preset during standalone mapping preview, changed first-name selector unsaved, switched to campaign context (mapping preview discarded), opened compatible alternate file there and confirmed preset options contained only `Choose a preset` and `Synthetic CRM export`. Returned to standalone, reopened compatible file, confirmed `Saved mapping (this session)` was present and selecting it restored all saved mappings (`Contact Email`, `Given Name`, `Opt-In`, `Interest`, `Acquisition channel`) rather than the discarded unsaved edit.
- `npm test` — passed: 21 files, 113 tests; `npm run build` — passed.
- Re-review — all 113 tests and the production build passed with `--configLoader runner`. Independently reran both regressions in headless Chrome against the production build. A delayed replacement left the other context empty and restored the original 800 eligible, Duplicate email filter, `@` search, and page two. A saved mapping preset was absent from the other context and restored the saved Given Name column in its owning context without the unsaved edit.

## M19 — Review snapshots and diffs (Done, local verification)

### Changes

- Added `src/review-snapshots.js` with immutable campaign-scoped snapshots, campaign-scoped version IDs and capture times, review-field allowlist, safe value formatting, redundant-snapshot suppression, prior-version selection, and prior-to-current diffs.
- Snapshots capture copied campaign name, objective, loan product, audience type, planned send date, tracking ID, accepted import reference, effective audience revision, aggregate accepted/eligible/excluded counts, suppression version/state, and ruleset version. Recipient rows, raw CSV, suppression entries, correction values, owner label, notes, and archive status are excluded; unavailable audience evidence is labeled clearly.
- Extended each page-memory audience context with `audienceRevision`, `reviewHistory`, and copied `lastAcceptedAudience` evidence, preserving histories across context switches, archive/restore, and duplication isolation, while clearing on reload. `lastAcceptedAudience` bundles the accepted import reference, revision, aggregate counts, evaluated suppression reference, and evaluated ruleset version, separate from `currentBaseAnalysis`/`currentAnalysis`. Cancelled or rejected replacement attempts clear live results and exports but keep this evaluated evidence intact; configuration changes while live analysis is absent are shown as pending reevaluation instead of combining old counts with new settings.
- Campaign creation and duplication record an initial version; duplicating starts a separate history with copied metadata and an empty audience. Meaningful metadata saves and accepted audience changes (accepted import, correction apply/undo/reset, duplicate decision apply/undo, suppression replacement, ruleset change) append a version. Effective audience revision increments for actual corrections and review decisions even when counts stay unchanged.
- No versions are created by rerenders, unchanged saves, owner-label/notes-only edits, rejected/cancelled work, archive status, view controls, or standalone activity.
- Added the workspace **Review version history** panel showing the current version, full history, pending-reevaluation notice, prior-version selector, and differences with field values and counts. Values render as text; existing validation and exports are unchanged.
- Added `test/review-snapshots.test.js` and extended `test/contexts.test.js` for initial/unavailable evidence, copied and frozen snapshots, no raw contact values, copied last-accepted audience evidence with evaluated policy, pending policy-change detection, stable IDs/timestamps, history isolation, redundant/cosmetic edit suppression, same-count revision diffs, policy/metadata/count diffs, and context history defaults.
- Updated README with review version history fields, triggers, exclusions, and limitations.

### Checks run

- `npm test` — passed: 22 files, 123 tests.
- `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets.
- Browser (Orca built-in browser at `http://localhost:5180/`):
  - Created `campaign-1` (`M19 Review Campaign`) with metadata; workspace showed `campaign-1-v1` with no audience attached, no suppression list, and `ruleset-v1`.
  - Saved a notes-only edit; history remained at `campaign-1-v1` (no version for unversioned metadata).
  - Attached the demo audience via **Manage audience**: `campaign-1-v2` recorded `import-1`, `4 eligible / 6 excluded`, revision 1, `ruleset-v1`.
  - Corrected source record 8 first name to `Gina`; counts stayed 4 eligible / 6 flagged / 40% readiness, and history added `campaign-1-v3` with revision 2. Returning to campaign details selected `campaign-1-v2` by default and showed the diff `Effective audience revision: 1 → 2`.
  - Started a mapping preview from `examples/campaignguard-alternate-headers.csv` and cancelled it; status showed `Import cancelled.` and history remained `campaign-1-v1` through `campaign-1-v3`.
  - Duplicated the campaign: `campaign-2-v1` started a separate history with copied metadata and no audience; source history was unchanged. Archive/restore of `campaign-2` preserved `campaign-2-v1`. Reload cleared campaigns and history.
  - Re-created a campaign, loaded the demo, enabled **Require acquisition source**, applied `examples/campaignguard-suppression.csv`, and excluded a duplicate group: history recorded v1 initial, v2 import, v3 `ruleset-v2`, v4 suppression `v1 (active)` with 3 eligible/7 excluded, and v5 same-count duplicate decision at revision 4.
  - Narrow 390x844 viewport had no horizontal overflow (`scrollWidth` 390 = `clientWidth` 390).
  - Review-fix regressions (Orca built-in browser at `http://localhost:5181/`):
    - Created `campaign-1` (`M19 Regression`) and loaded the demo: history v1 initial, v2 `import-1` with 4 eligible / 6 excluded, revision 1.
    - Cancelled mapping preview for `examples/campaignguard-alternate-headers.csv`: status `Import cancelled.`, export/report/segment buttons all disabled, history remained v1–v2. Returning to campaign details and saving notes-only stayed at v2. Changing tracking ID to `TRK-CANCEL` created v3 still referencing `import-1` demo 4 eligible / 6 excluded, revision 1.
    - Loaded the demo again (`import-2`, revision 2) → history v4. Imported malformed `cg-m19-rejected.csv`: status `Import failed.`, error `Record 1: expected 4 fields but found 3. Fix the CSV and try again.`, export/report/segment buttons all disabled (`true/true/true`). Returning to campaign details showed `No audience attached yet.` while history remained v1–v4. Notes-only save stayed at v4. Changing tracking ID to `TRK-REJECT` created v5 still referencing `import-2` demo 4 eligible / 6 excluded, revision 2; diff showed only `Campaign tracking ID: TRK-CANCEL → TRK-REJECT`.
  - Policy-evidence regressions (Orca built-in browser at `http://localhost:5182/`):
    - Accepted the 1,000-record sample (`import-1`, `ruleset-v1`) → v2 with 800 eligible / 200 excluded. Rejected malformed replacement left exports disabled; enabling **Require acquisition source** with live analysis absent left history at v2 with `ruleset-v1` and 800 eligible, and showed `Pending reevaluation: Effective ruleset: ruleset-v1 → ruleset-v2.`
    - Successful 1,000-record import under `ruleset-v2` → v3 `import-2` with 0 eligible / 1000 excluded, revision 2, `ruleset-v2`; pending notice hidden and eligible export disabled.
    - Disabling the rule with live analysis present → v4 `import-2` 800 eligible / 200 excluded, revision 3, `ruleset-v1`. Cancelling an alternate-header mapping preview then applying `examples/campaignguard-suppression.csv` with live analysis absent left history at v4 and showed `Pending reevaluation: Suppression list: No suppression list → v1 (active).` with exports disabled.
    - Successful demo import under the new suppression policy → v5 `import-3` demo 3 eligible / 7 excluded, revision 4, `v1 (active)`, `ruleset-v1`; pending notice hidden and eligible export enabled.
    - A new campaign with no prior audience toggled the rule and applied the suppression list: v1 initial, v2 `ruleset-v2` with no audience attached, v3 `v1 (active)` with no audience attached; no pending notice. Never-attached behavior unchanged.
- Changes remain local on `feature/m10-csv-mapping`; no persistence, approvals, push, merge, or deployment performed.

### Decisions

- Versioning any snapshot field change for a never-attached campaign (including pre-audience suppression/ruleset changes) is accepted; redundant snapshots are not appended. When last accepted audience evidence exists but live analysis is absent, configuration changes remain pending reevaluation until an accepted import evaluates them. Review status (approval/send/results) remains out of scope and is not recorded in history.

### Independent review findings (resolved)

- All 121 tests and the production build passed with `--configLoader runner`. In headless Chrome on the production build, a campaign with an accepted demo audience was at `campaign-1-v2`. Cancelling a replacement mapping preview left v2 in place. Saving only the notes then created `campaign-1-v3` marked **No audience attached**, even though no replacement was accepted and notes are outside the review fields.
- Resolved by storing copied `lastAcceptedAudience` evidence separately from live analysis and using it for snapshots. Live results and download controls still clear on cancelled/rejected/error attempts, while notes-only saves after either attempt append no version and meaningful metadata saves reference the last accepted audience. Browser regressions above cover both cancelled and rejected replacements.
- Re-review — independently confirmed all 122 tests and the production build with `--configLoader runner`. A Chrome regression against the production build verified the notes-only and meaningful save behavior after both a cancelled and a rejected replacement, with downloads still disabled after rejection.

### Remaining review finding (resolved)

- After a rejected replacement clears live analysis, `buildSnapshotInput` combines the last accepted audience counts with current rules and suppression references. In Chrome, the 1,000-record sample was accepted under `ruleset-v1` (800 eligible, 200 excluded). After a rejected replacement, enabling Require acquisition source appended a version labeled `ruleset-v2` with those old 800 eligible. Under v2 that sample would have zero eligible. The same historical-evidence mismatch is possible when replacing suppression while live analysis is unavailable.
- Resolved by bundling evaluated suppression and ruleset references with the last accepted audience counts, using that bundle for snapshots, and showing configuration differences as pending reevaluation while live analysis is absent. Successful imports under the new policy record the newly evaluated counts and policy. Never-attached campaign behavior and disabled downloads are preserved. Browser regressions above cover both rules-after-rejection and suppression-after-cancellation followed by successful imports under the new policy.
- Final re-review — independently confirmed all 123 tests and the production build with `--configLoader runner`. Headless Chrome confirmed pending ruleset and suppression changes leave the last version and evaluated counts intact, downloads stay disabled, and accepted imports create correctly evaluated snapshots and clear the pending notice.

## M20 — Retention decision (Done, local verification)

### Changes

- Added [RETENTION.md](RETENTION.md), recording the decision to keep workspaces, audiences, presets, policy settings, comparison baselines, corrections, duplicate decisions, and review history in page memory for the portfolio release while keeping existing user-initiated CSV downloads.
- Documented data ownership for the standalone validator, campaign contexts, aggregate review history, and user-downloaded files; navigation, replaced/failed import, archive/restore, duplicate, baseline clear, and reload behavior; sensitive filename/free-text metadata; and the distinction between app-managed session state and user-saved CSVs.
- Documented the trade-off between session-only memory, a future explicitly downloaded versioned workspace file, and opt-in browser storage; recorded the required field allowlist, schema compatibility, explicit import/deletion controls, migration/error path, raw-data boundary, and limits on erasure/identity/tamper claims before future persistence.
- Updated README with user-facing **Data retention and session behavior**, aligned Privacy wording, and linked the decision record. No application feature, persistence, or release changes were made.

### Checks run

- Inspection — `grep` across `src/`, `index.html`, `package.json`, and `vite.config.js` found no `localStorage`, `sessionStorage`, `indexedDB`, cookies, `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`, service-worker, or cache API usage. Session state remains in module/context memory; downloads use Blob + temporary object URLs only.
- `npm test` — passed: 22 files, 123 tests.
- `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets.
- Browser (Orca built-in browser at `http://localhost:5183/`) with synthetic fixtures:
  - Standalone validator loaded demo (`10` total / `4` eligible) and downloaded eligible CSV (`campaignguard-eligible (18).csv`, 4 eligible recipient rows). Saved a session mapping preset from the bundled alternate-header mapping (`Mapping saved for this session.`).
  - Created `Campaign Alpha` with tracking ID `ALPHA-M20` and imported the 1,000-record sample (`import-3`, `1000` total / `800` eligible / `80%`); history recorded `campaign-1-v1` initial and `campaign-1-v2` with `800 eligible / 200 excluded`, revision 1.
  - Created `Campaign Beta` with tracking ID `BETA-M20` and mapped `examples/campaignguard-alternate-headers.csv` through the bundled preset (`import-4`, `7` total / `2` eligible / `29%`); history recorded `campaign-2-v1` and `campaign-2-v2` with `2 eligible / 5 excluded`.
  - Navigation isolation: standalone remained `10/4` with empty campaign banner; switching to Alpha restored `1000/800` and `Campaign context: Campaign Alpha`; switching to Beta restored `7/2` and `Campaign context: Campaign Beta`; each campaign retained its own two-version history.
  - Archive/restore: archiving Alpha placed it in **Archived campaigns** with Restore only and cleared the editor; restoring reopened the same `campaign-1` with accepted `import-3`, `1000/800/80%`, and `campaign-1-v1`–`v2` history. Beta remained at `7/2` with its own history.
  - Reload cleared app-managed state: standalone status `No dataset loaded.` with total `0` and export disabled; workspace active/archived lists empty; review history panel showed the select-a-campaign placeholder. Reopening the alternate-header mapping preview showed only `Choose a preset | Synthetic CRM export` (saved session preset gone); browser `localStorage`/`sessionStorage` lengths were `0/0`.
  - The previously downloaded `campaignguard-eligible (18).csv` remained on disk after reload with eligible demo rows, while the app had no session state or reference to it — confirming user-saved downloads are separate from app session data.
  - Browser network log showed only localhost dev/asset requests; no import, export, or persistence transfer requests occurred.
- Changes remain local on `feature/m10-csv-mapping`; no push, merge, deployment, Phase 3, or application persistence added.
- Independent review — all 123 tests and the production build passed with `--configLoader runner`. Confirmed session state uses in-memory contexts and CSV downloads use temporary Blob URLs. Reviewed the recorded browser evidence for isolation, archive/restore, and reload. Clarified that reload leaves saved files alone and that compatible files can be manually imported again.

### Decisions

- Recommended default for the portfolio release is session-only page memory with user-managed CSV downloads. Workspace file export/import and browser storage are deferred and require the retention safeguards listed in `RETENTION.md` before implementation.

## Constellation UI refresh (Done, local verification)

### Changes

- Rebuilt the audience markup in `index.html` with the global masthead, a full-width shared-shell campaign action bar, and a left audience sidebar containing **Overview**, **Validation issues**, **Duplicate review**, **Rules & suppression**, **Segments**, and **Comparison** in that order. **Overview** is selected by default.
- Campaign action bar keeps **Return to campaign details** and the campaign name on the left in campaign audiences, omits campaign context in standalone mode, and keeps **Load demo**, **Import CSV**, **Download template**, and **Export eligible CSV** in order.
- Moved heading/status/metadata and a decorative aria-hidden constellation to the top of the content column. **Overview** holds the four metric cards and live Audience reconciliation; the primary disposition table now uses **Primary disposition** / **Records** columns with distinct table heading cells and alternating dark rows while keeping the reconciliation summary, overlapping issue counts, and disposition guidance.
- Placed existing validation issues, duplicate review, rules and suppression, segments, comparison, corrections, filters/search/pagination, mapping feedback, initial/error states, and related controls into their assigned sections without changing workflow logic or IDs. Section changes only switch presentation state and preserve audience/filter/search/page/workflow state.
- Applied the approved Charcoal Lime Constellation tokens and layout in `src/style.css`: near-black canvas, `#0F1D24` sidebar/action-bar fill, five inset 1px nav dividers, dark olive selected row with lime leading marker, amber Flagged card with icon, lime Readiness card/bar, crisp panels, table heading/row contrast, visible keyboard focus, and responsive stacked navigation/cards.
- Added section navigation wiring in `src/main.js` to update `aria-current`, hide inactive sections, and render primary reconciliation rows in table body markup. Preserved standalone/campaign context isolation, campaign return paths, review history, and all exports.
- Moved **Rules & suppression** and **Comparison** outside the `#dashboard-content` audience-results wrapper so both remain reachable before the first import and after a failed replacement import. Shared initial-state visibility now follows the active section, keeping rules/suppression configuration available and letting a saved baseline remain visible and clearable when live analysis is absent; **Set baseline** stays disabled and comparison results stay hidden until current data is available.
- Moved `#empty-dataset-message` out of **Validation issues** into the shared import-feedback area below the heading/import error, so a valid header-only CSV shows `The CSV contains no contact records.` from **Overview** once while preserving zero counts, `0%` readiness, and disabled exports.
- Updated README design description and features, and replaced `design/dashboard-screenshot.png` with a screenshot of the implemented synthetic-data overview.

### Checks run

- `npm test` — passed: 22 files, 123 tests.
- `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets.
- Browser (Orca built-in browser at `http://localhost:5184/`):
  - Loaded `examples/campaignguard-synthetic-1000.csv`: showed `1000` total, `800` eligible, `200` flagged, and `80%` readiness. Clicked **Export eligible CSV**; downloaded `campaignguard-eligible (19).csv` header `email,first_name,marketing_consent,loan_interest` with **800 data rows**.
  - Verified default section order and selected state: `Overview | Validation issues | Duplicate review | Rules & suppression | Segments | Comparison`; initial selected section `Overview` with `aria-current="true"`.
  - Standalone section checks: all six sections showed only their own panel; **Validation issues** filtered to `Duplicate email` showed `50 of 200 flagged records`, pagination `Page 1 of 2 · Showing 1–25 of 50 matches.` then `Page 2 of 2 · Showing 26–50 of 50 matches.`, and filter/page remained after switching sections. **Segments** Bridge selection showed `360 matching eligible contacts`.
  - Mapping feedback remained reachable while **Segments** was active: alternate-header upload opened the mapping panel with Apply/Cancel visible and status `Mapping required for campaignguard-alternate-headers.csv.`; Cancel showed `Import cancelled.`
  - Error/recovery/empty states: malformed row showed `Import failed: Record 1: expected 4 fields but found 3. Fix the CSV and try again.` with export disabled and initial state visible; header-only CSV showed `0` total, `0%` readiness, `The CSV contains no contact records.`, and export disabled; zero-eligible CSV showed `1` total / `0` eligible with export and segment export disabled and `Export is unavailable because there are no eligible records.`; re-importing the 1,000-record sample recovered `1000/800/200/80%` with export enabled.
  - Campaign audience mode: created `UI Campaign`, loaded demo, confirmed action bar shows **Return to campaign details** then `Campaign context: UI Campaign`; visited all six sections; applied/undid record 8 first-name correction (`1 correction applied`, counts stayed 4 eligible), excluded/undid duplicate group (`1 duplicate group · 1 reviewed` → `0 reviewed`), toggled `Require acquisition source` (`ruleset-v2` then back to `ruleset-v1`), applied suppression fixture (`3 matched unique addresses · 1 unmatched address · 4 suppressed rows`, eligible `3`), verified segment order `Bridge | Rental | Construction | Unsegmented` and campaign selection count, set/cleared comparison baseline, and returned via **Return to campaign details** to the workspace with accepted import summary (`3 eligible`, `30% readiness`).
  - Standalone sample state remained `1000/800` after campaign navigation, confirming context isolation.
  - Narrow 390x844 viewport: page had no horizontal overflow (`scrollWidth` 390 = `clientWidth` 390); sidebar and content both 390px wide with all six nav rows visible above the active panel; issues table overflow stayed inside its table region; keyboard Tab focus showed a visible solid 2px light outline and `aria-current="true"` on the active nav row.
  - Saved updated synthetic-data screenshot to `design/dashboard-screenshot.png` and visually checked both standalone and campaign action-bar/sidebar layouts.
  - Regression-fix browser checks (Orca built-in browser at `http://localhost:5185/`):
    - Standalone before first import: opened **Rules & suppression**; initial placeholder hidden, rules and suppression panels visible, `Require acquisition source` enabled and toggled to `ruleset-v2`, and imported/applied the synthetic suppression fixture (`Suppression list v1 · campaignguard-suppression.csv · 4 unique addresses`).
    - Fresh campaign `Regression Campaign` before first import (**Manage audience**): opened **Rules & suppression**; initial placeholder hidden, both panels visible, checkbox enabled, `No suppression list imported.` shown, and toggling the rule changed the effective ruleset to `ruleset-v2`.
    - Reloaded, loaded demo, and captured a comparison baseline. Imported a malformed replacement (`Record 1: expected 4 fields but found 3`): active **Comparison** remained visible, initial placeholder stayed hidden, **Set comparison baseline** became disabled, **Clear baseline** remained enabled, baseline `import-1 · demo dataset · schema 1.0 · 10 records · no suppression list · ruleset-v1` stayed visible, and comparison results stayed hidden (`Baseline captured. Import an audience to compare.`). Clicking **Clear baseline** returned `No comparison baseline set.` with both baseline buttons disabled and baseline info hidden.
    - From **Overview**, imported a valid header-only CSV: shared message `The CSV contains no contact records.` was visible, present once (not inside **Validation issues**), initial placeholder hidden, metrics `0 / 0 / 0` and `0%`, export disabled. Importing the 1,000-record sample recovered `1000 / 800 / 200 / 80%` with the message hidden and export enabled.
    - Section-switch preservation: set **Validation issues** filter `Duplicate email`, search `example.test`, advanced to `Page 2 of 2 · Showing 26–50 of 50 matches.`, visited **Comparison** and **Rules & suppression**, and returned to **Validation issues** with filter, search, match count (`50 of 200 flagged records`), and page 2 unchanged.
- Changes remain local on `feature/m10-csv-mapping`; no push, merge, deployment, or release actions performed.

### Stale empty-CSV feedback regression (resolved)

- Removed empty-dataset message toggling from `renderIssues()` and centralized both shared feedback decisions in `syncAudienceFeedbackVisibility()` in `src/main.js`. The empty-CSV message now shows only when the active context's `currentAnalysis` exists and has `metrics.total === 0`; the helper runs when analysis is accepted, cleared, restored on context switch, mapping opens/cancels, or the active section changes.
- Browser regression checks (Orca built-in browser at `http://localhost:5186/`):
  - Imported a valid header-only CSV in standalone **Overview**: message `The CSV contains no contact records.` appeared once, `0%` readiness, `0` total, and eligible export disabled.
  - Imported a malformed replacement: message hidden, error `Record 1: expected 4 fields but found 3. Fix the CSV and try again.` shown, initial placeholder visible, export disabled.
  - Re-imported header-only CSV, then opened a mapping preview for `examples/campaignguard-alternate-headers.csv`: message hidden while mapping was open; after **Cancel** (`Import cancelled.`) message stayed hidden with initial placeholder visible and export disabled.
  - Re-imported header-only CSV, then switched to new `No Audience Campaign` **Manage audience**: message hidden, initial placeholder visible, and **Rules & suppression** remained accessible with the message hidden. Returned to standalone validator: message reappeared with `0` total, `0%` readiness, export disabled.
  - Imported `examples/campaignguard-synthetic-1000.csv`: message stayed hidden and metrics recovered to `1000` total / `800` eligible / `200` flagged / `80%` with export enabled.
- `npm test` — passed: 22 files, 123 tests.
- `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets. Default config loader worked; no fallback needed.

## M21 — Plain-text campaign content preflight (Done, local verification)

### Policy decisions recorded before implementation

- **Scope:** Campaign-scoped plain-text content inputs are subject, preview text, and plain-text body. Policy inputs are explicit per campaign: allowed hosts and required UTM tags. Both policy inputs default to blank so checks that depend on them report **Not checked** until a reviewer supplies them. Content, policy, and last findings stay in page memory keyed by stable campaign ID and clear on reload. Standalone validation has no campaign content preflight. Editing sets a stale notice; the reviewer reruns checks to replace findings. All M21 findings are blocking because warning acceptance and approvals are later milestones.
- **Supported merge syntax:** Only the first-name merge field is checked. Tokens use double braces, `{{first_name}}` or `{{first_name|Fallback}}`. Field names are compared after trimming and lowercasing, and the first `|` separates the field name from a literal fallback. A fallback is valid when it contains at least one non-whitespace character after trimming. `{{first_name}}`, `{{first_name|}}`, and `{{first_name|   }}` fail the merge fallback check. Unknown tokens (for example `{{last_name}}`) and malformed brace text are outside this check and are left untouched. The merge check scans subject, preview text, and plain-text body.
- **Link extraction:** Only the plain-text body is scanned for links; subject and preview text are not scanned for links. Markdown-style `[label](destination)` destinations, including an empty `[label]()`, are extracted. Bare candidates are non-whitespace tokens that contain `://`; a surrounding `<...>` wrapper is removed, trailing sentence punctuation `.,;:!?` is trimmed, and trailing `)`, `]`, or `}` is trimmed when unmatched. Tokens overlapping a markdown link are not extracted twice. Candidates receive one-based Link numbers in body order and duplicate destinations are checked per occurrence. Bare domains without a scheme, email addresses, and `mailto:` text outside markdown destinations are outside scope.
- **Which checks apply to which links:** Every extracted candidate is checked for URL syntax. Before parsing, its destination must start with `http://` or `https://` (case-insensitive); empty destinations, `https:/...` variants, unsupported schemes, missing hosts, whitespace/control characters, and unparseable destinations produce a malformed link finding and receive no host or UTM checks. Every valid `http:` or `https:` link is checked against the allowed-host policy when that policy is nonblank, using an exact case-insensitive hostname match that ignores the port and does not treat subdomains or wildcards as matches. Every valid link is checked for each required UTM tag when the required-tag policy is nonblank, reading the first parsed query value; missing, blank, or whitespace-only values produce a finding per link and tag. When the campaign tracking ID is nonblank, every `utm_campaign` value on each valid link (including blank or duplicate values) must exactly equal the trimmed tracking ID (case-sensitive); so duplicate values such as `utm_campaign=TRK-001&utm_campaign=OTHER` produce a mismatch finding for `OTHER`. A missing `utm_campaign` is governed by the required UTM tags policy when `utm_campaign` is required; required UTM checks still read the first parsed query value. Link checks apply to all valid http(s) links in the body, whether or not the host is allowed; malformed candidates skip them.
- **Not-checked states:** Link checks report **Not checked** with a reason when the plain-text body is blank or no candidate links exist. Allowed-host checks also report **Not checked** when allowed hosts are blank or no valid links exist. Required UTM checks also report **Not checked** when required UTM tags are blank or no valid links exist. Campaign tracking match reports **Not checked** when the tracking ID is blank, the body or valid links are absent, or no valid link carries a nonblank `utm_campaign` value. Checks are deterministic, DOM-independent, and make no network requests; URL syntax and host checks do not verify live availability.
- **Findings and fixes:** Each finding includes a stable rule ID, severity, location/evidence, check status, and a specific fix. Missing subject lists enter-a-subject guidance; merge findings name the token to replace with a fallback example; malformed links suggest a complete `http://` or `https://` example; disallowed hosts list currently allowed hosts; missing UTM tags name the tag to add; mismatched `utm_campaign` names the campaign tracking ID to use. Findings are derived from saved campaign tracking ID and current content/policy only; approval actions, HTML preview, audience/suppression gates, and persistence are out of scope for M21.

### Changes

- Added `src/content-preflight.js`, a DOM-independent offline preflight module with `extractLinks`, `findMergeFields`, explicit policy normalizers, deterministic findings/checks, and stale-result detection. No network or DOM access.
- Added `test/content-preflight.test.js` with 12 tests covering merge syntax/fallbacks, link extraction order/deduping/malformed candidates, exact host matching, required UTM tags, mismatched `utm_campaign`, Not checked states, stale detection, and broken-to-clean reruns.
- Added per-campaign `contentDraft` and `contentPreflight` state in `src/contexts.js` so drafts, policy inputs, and findings stay isolated by campaign context and clear on reload; updated context tests.
- Added campaign-scoped **Content preflight** controls on the campaign details workspace: subject, preview text, plain-text body, allowed hosts policy, required UTM tags policy, saved tracking ID note, Run/Rerun button, check-status list, findings list with fixes, and stale-content notice. Uses existing Constellation panel/field/button styling; all values rendered as text.
- Documented merge syntax, link extraction, link-check applicability, Not checked conditions, and M21 scope in README and the retention session behavior in RETENTION.md. HTML preview, audience/suppression gates, approvals, and persistence remain out of scope.

### Checks run

- `npm test -- --configLoader runner` — passed: 23 files, 135 tests.
- `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets.
- Browser (Orca built-in browser at `http://localhost:5190/`, dev server):
  - Created `Spring Bridge` (`campaign-1`, tracking `TRK-001`). Ran preflight with blank policy on `Hello {{first_name}}` / `Visit https://example.test/apply`: reported 1 finding (merge fallback) and 3 checks **Not checked** (allowed hosts, required UTM tags, campaign tracking match) rather than treating them as passed.
  - Broken synthetic content with allowed host `example.test`, required tags `utm_source, utm_medium, utm_campaign`, and tracking `TRK-001` produced **5 findings across 5 failed checks**: Missing subject, Merge field without fallback (specific `{{first_name|Friend}}` fix), Malformed link destination (`htp://...` fix), Disallowed link host (`evil.test` with allowed-host fix), and Mismatched `utm_campaign` (expected `TRK-001` fix). Check status showed 1 passed (Required UTM parameters) and 5 failed.
  - Edited subject/preview/body to clean content (fallback tokens and `https://example.test/apply?utm_source=email&utm_medium=email&utm_campaign=TRK-001`): stale notice appeared while old findings remained until rerun; clicking **Rerun preflight checks** cleared all findings and reported **Preflight passed all 6 checks with no findings.**
  - Created `Fall Rental` (`campaign-2`, tracking `TRK-002`) and ran a separate draft (`Rental update`, `https://partner.test/offer?utm_source=email`, policy `example.test` + `utm_source, utm_campaign`) producing 2 findings and 1 **Not checked** (campaign tracking match). Switching **Open** between `Spring Bridge` and `Fall Rental` restored each campaign's own content, policy, and findings separately.
  - Reloaded the page: workspace showed no active/archived campaigns; **Content preflight** returned to the select-a-campaign state with no drafts or findings; browser `scrollWidth`/`clientWidth` at 390×844 were both 390 with no preflight panel overflow; console showed only Vite debug messages; network log showed only localhost dev/asset requests (including `src/content-preflight.js`) and no external requests.
- Changes remain local on `feature/m21-content-preflight` from `origin/main`; no push, merge, deployment, Phase 3 approval work, or persistence added.

### Follow-up fixes (M21 review)

- **Changes:**
  - Updated link parsing to require extracted destinations to start with `http://` or `https://` before `URL` parsing, and updated markdown extraction to retain empty destinations. `[Apply](https:/example.test/apply)` and `[Apply]()` now produce malformed link findings even when a valid link is also present.
  - Updated campaign tracking matching to inspect every `utm_campaign` value via `URLSearchParams.getAll`, so `utm_campaign=TRK-001&utm_campaign=OTHER` produces a mismatch finding for `OTHER` when the saved tracking ID is `TRK-001`.
  - Updated the recorded policy and README wording to match these behaviors.
- **Regression tests:** Added 3 tests in `test/content-preflight.test.js` covering `[Apply](https:/example.test/apply)` beside a valid link, `[Apply]()` beside a valid link, and duplicate `utm_campaign` values (including the all-matching control case).
- **Checks run:**
  - `npm test` — passed: 23 files, 138 tests.
  - `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets.
  - Browser (Orca built-in browser at `http://localhost:5191/`, dev server): created `M21 Regression` (`TRK-001`) with allowed host `example.test`, required tags `utm_source, utm_campaign`, and body `[Apply](https:/example.test/apply) [Apply]() [Good](https://example.test/apply?utm_source=email&utm_campaign=TRK-001&utm_campaign=OTHER)`. Preflight reported **3 findings across 2 failed checks**: malformed Link 1 (`https:/example.test/apply`), malformed Link 2 (`[Apply]()`, evidence `[Apply]()`), and mismatch for `utm_campaign=OTHER` on Link 3; allowed host and required UTM checks still passed for the valid link. Corrected the body to `[Apply](https://example.test/apply?utm_source=email&utm_campaign=TRK-001)`; the stale notice appeared, then **Rerun preflight checks** cleared all findings and reported **Preflight passed all 6 checks with no findings.**

### Unverified checks

- Archive/restore preservation of content drafts/findings and duplicate-campaign starting empty were implemented through the per-campaign context store but were not separately exercised in the browser for M21.
- Tracking-ID-change staleness was covered by the pure stale-result unit test and is wired through saved campaign metadata, but was not separately exercised in the browser.
- The browser workflow used the Vite dev server, not the built `dist/` preview; the production build itself passed.
- Keyboard tab traversal of the new content preflight controls was not separately walked in M21; new controls reuse existing Constellation focus styles and native inputs/textareas.

## M22 — Audience and suppression preflight gates (Done, local verification)

### Policy decisions recorded before implementation

- **Scope:** Add campaign-scoped audience and suppression preflight gates alongside the M21 content preflight panel. Gates use the current evaluated audience (`currentAnalysis`, including corrections, ruleset, duplicate review, and active suppression) and the existing suppression summary; they do not reimplement eligibility or suppression matching. Approval actions, warning acceptance, and persistence remain later milestones.
- **Current evaluated audience requirement:** Audience eligibility and suppression conflict gates run only when a current evaluated audience exists. If there is no current evaluated audience—never imported, or cleared after a cancelled or rejected replacement—both gates report **Not checked** with a reason instead of passing. Prior review snapshots may be displayed as historical evidence with version, counts, and suppression state, but they never satisfy a current gate.
- **Audience eligibility gate:** With a current evaluated audience, pass when `metrics.eligible > 0` and fail with a blocking `audience-eligible` finding when eligible is zero, including empty/header-only audiences. The finding shows accepted/eligible counts and a fix to resolve exclusions or import a corrected audience.
- **Suppression conflict gate:** With a current evaluated audience and an applied suppression list, use the existing suppression summary result: fail with a blocking `suppression-conflict` finding when `conflictSourceRowCount > 0` (listing affected source rows and a fix to resolve conflicting identifiers and reapply the list); pass when the evaluated active list has zero conflicts. With no suppression list applied, report **Not checked** because conflicts cannot be evaluated. With no current evaluated audience, report **Not checked** because the active list is awaiting reevaluation.
- **Suppression-list requirement policy:** Add an explicit per-campaign checkbox **Require suppression list for this campaign**. Default policy is **off** (no suppression list required), matching prior standalone behavior and M16's optional-rule pattern. When off, the requirement check reports **Not applicable** and no list is required.
- **Required-list statuses:** When the requirement is on:
  1. **Missing required list** (no active list): **Failed** with a blocking `suppression-list-required` finding and a fix to import/apply a list or turn off the requirement; a header-only suppression CSV is a valid explicitly empty list.
  2. **Applied empty list** (active list with zero rows) and a current evaluated audience: **Passed** with a message naming the applied empty list version; the conflict gate passes with no conflicts.
  3. **List awaiting reevaluation** (active list exists, including an applied empty list, but no current evaluated audience): **Not checked** with a reason naming the list version/state and the missing current evaluation. With a current audience, a nonempty applied list reports **Passed** under the requirement, while the separate conflict gate determines blocking conflicts.
- **Session and isolation:** The requirement setting, gate results, and history references are derived from campaign-keyed page-memory context and clear on reload. Switching campaigns restores each campaign's own requirement setting, audience state, active suppression list, and gate results. Successful valid imports reevaluate gates for that campaign without affecting another campaign or standalone validation.

### Changes

- Added `src/preflight-gates.js`, a DOM-independent offline gate evaluator that consumes the current evaluated analysis metrics and existing suppression summary results to produce audience eligibility, suppression conflict, and suppression-list requirement checks/findings with blocking finding fixes and Not checked/Not applicable states. Prior snapshot evidence is accepted only as historical output and never satisfies a gate.
- Added `test/preflight-gates.test.js` with 10 tests covering the default-off policy, no current audience, zero eligible contacts, unresolved suppression conflicts with source-row evidence, missing required list, applied empty list evaluated and awaiting reevaluation, rejected-replacement historical evidence, recovery after a valid import, and simultaneous blocking findings.
- Added per-campaign `requireSuppressionList` context state (default `false`) with capture/apply/save wiring so the requirement and gate state stay isolated per campaign and clear on reload; updated `test/contexts.test.js`.
- Extended the campaign preflight panel to **Campaign preflight** with an explicit **Require suppression list for this campaign** checkbox, current suppression-list policy note, live **Audience and suppression gates** status/check/finding lists, historical snapshot evidence note, and updated content-check subsection labels. Reuses existing panels/check/finding styles and text-only rendering.
- Updated README, RETENTION.md, and PROGRESS.md with the default policy, each suppression-list case, gate behavior, and session retention details. No approval, push, merge, deploy, or persistence changes.

### Checks run

- `npm test` — passed: 24 files, 148 tests.
- `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets (33 modules).
- Browser (Orca built-in browser at `http://localhost:5192/`, dev server):
  - Created `Gate Alpha` (`campaign-1`, tracking `TRK-ALPHA`). With no current audience and default policy off, **Require suppression list** was unchecked; gate status was `No blocking gate findings, but 2 checks are not checked; 1 check not applicable.` Audience eligibility and Suppression conflicts were **Not checked** with no-current-audience reasons; Suppression list requirement was **Not applicable**.
  - Loaded the demo in Gate Alpha (`Manage audience` → `Load demo` → return): audience gate passed `4 eligible contacts of 10 accepted`; conflict gate **Not checked** (`No suppression list is applied`); requirement **Not applicable**; historical evidence displayed `campaign-1-v2: 10 accepted · 4 eligible · 6 excluded · no suppression list` and stated historical snapshots cannot satisfy current gates.
  - Enabled **Require suppression list** with no list: requirement gate **Failed**, status `Gates blocked: 1 blocking finding across 1 failed check; 1 check not checked`, finding `suppression-list-required` with the header-only/empty-list and turn-off fix.
  - Imported and applied a header-only empty suppression CSV: requirement **Passed** (`Applied empty suppression list v1 satisfies the requirement`), conflict **Passed** (`Applied empty suppression list v1 has no conflicts`), audience **Passed**, overall `All audience and suppression gates passed.` Historical evidence updated to `campaign-1-v3` with `suppression list v1 (empty)`.
  - Attempted a malformed audience replacement in Gate Alpha (rejected import): all three gates became **Not checked**; requirement message read `Applied empty suppression list v1 is awaiting reevaluation against a current audience.`; historical `campaign-1-v3` evidence stayed visible with the cannot-satisfy-current-gates note and no findings were produced from the historical snapshot.
  - Recovered with a valid 3-contact synthetic audience: gates returned to all passed (`3 eligible contacts of 3 accepted`, empty list v1 satisfied, no conflicts); historical evidence advanced to `campaign-1-v4`.
  - Applied a synthetic two-identifier suppression list with a conflicting email/contact_id pair: audience gate passed (`1 eligible contact of 3 accepted`), conflict gate **Failed** with `suppression list v2 (active) has 1 unresolved conflict source row`, evidence `Conflict source row: 1`, and fix to resolve source row 1 and reapply; requirement gate passed for applied evaluated v2; overall `Gates blocked: 1 blocking finding across 1 failed check.` Historical `campaign-1-v5` evidence showed `1 eligible / 2 excluded · suppression list v2`.
  - Created `Gate Beta` (`campaign-2`, tracking `TRK-BETA`); default requirement remained unchecked. Imported a synthetic zero-eligible audience: audience gate **Failed** (`0 eligible of 1 accepted`) with blocking finding and fix, conflict **Not checked** (no list), requirement **Not applicable**. Switching **Open** between `Gate Alpha` and `Gate Beta` restored each campaign's own checkbox, gates, and findings separately (Alpha: checked, `suppression-conflict` failed; Beta: unchecked, `audience-eligible` failed).
  - Reloaded the page and opened **Campaign workspace**: active campaigns `0`, preflight form hidden, gate check list empty, preflight empty prompt shown, confirming session-only state cleared.
- Changes remain local on `feature/m21-content-preflight` from `origin/main`; no push, merge, deployment, approvals, or persistence added.

### Follow-up fixes (M22 review)

- **Changes:**
  - Optional suppression remains optional: with an eligible current audience, no applied list, and **Require suppression list** off, the suppression conflict check now reports **Not applicable** with a clear reason, while the missing-list finding still blocks when the requirement is on. Applicable gates now produce `ok: true` / `complete: true` in this state.
  - Required-list evaluation stays pending when a current audience exists but no current suppression summary is available: both applied empty and nonempty lists report **Not checked** (awaiting current evaluation results) instead of **Passed**.
  - Gate evaluation now consumes pending audience/suppression replacement state from the existing import/preview flags (`audienceReadPending`, `pendingMapping`, `suppressionReadPending`, `suppressionPreview`, `suppressionErrorLocked`). Affected gates report **Not checked** with a pending-replacement reason; the missing-list blocking finding still appears when required. Visible preflight gates refresh when async reads/previews resolve or are cancelled/dismissed, without navigating away again.
  - Updated README gate status documentation.
- **Regression tests:** Extended `test/preflight-gates.test.js` from 10 to 15 tests covering optional no-list Not applicable/`ok: true`, required missing-list blocking, empty/nonempty required-list awaiting current summary, pending audience replacement, pending suppression replacement plus resolved recovery, and missing-list blocking during pending replacement.
- **Checks run:**
  - `npm test` — passed: 24 files, 153 tests.
  - `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets (33 modules).
  - Browser (Orca built-in browser at `http://localhost:5193/`, dev server):
    - Created `Pending Gate Campaign`, loaded the demo, and verified default optional suppression with no list: gate status `All applicable audience and suppression gates passed; 2 checks not applicable.` with Audience eligibility **Passed** (`4 eligible contacts of 10 accepted`), Suppression conflicts **Not applicable** (`No suppression list is applied and Require suppression list is off; conflict checks are not applicable.`), and Suppression list requirement **Not applicable**; no findings.
    - Delayed a replacement read by instrumenting `File.prototype.arrayBuffer` with a 4-second delay, uploaded a valid synthetic replacement from the campaign audience, and immediately clicked **Return to campaign details** while status read `Reading valid-replacement.csv…`. Visible gates showed **Not checked** with `An audience replacement is pending; wait for it to finish or cancel it before evaluating audience eligibility` / `...suppression conflicts`, requirement **Not applicable**, and no findings. Without any further click or navigation, after the delayed read resolved the visible gates updated to **Passed** (`2 eligible contacts of 2 accepted`) and status `All applicable audience and suppression gates passed; 2 checks not applicable.`; historical evidence advanced to `campaign-1-v3`.
    - Opened an empty suppression-list preview (unapplied) and returned to the campaign: Audience eligibility and Suppression conflicts showed **Not checked** with `A suppression list replacement is pending; apply or discard it before evaluating ...`; after returning to the audience, cancelling the preview, and returning to campaign details, gates restored to the prior passing/applicable state.
- Changes remain local on `feature/m21-content-preflight` from `origin/main`; no push, merge, deployment, approvals, or persistence added.

### Unverified checks

- Archive/restore preservation and duplicate-campaign starting fresh were not separately browser-exercised for M22 gate state, though they use the same per-campaign context store path already exercised by switching and reload.
- The browser walkthrough used the Vite dev server, not a `dist/` preview; the production build itself passed.
- Keyboard tab traversal of the new suppression-requirement checkbox and gate lists was not separately walked; controls reuse existing Constellation focus styling and native checkbox behavior.

### SonarQube follow-up (PR #5)

- **Changes:** Replaced the four default `.sort()` comparisons in `isPreflightResultStale` with order-independent normalized value comparison, so reordering allowed hosts or required UTM tags stays fresh while adding or removing entries is stale. Replaced flagged regular expressions with bounded character scans for trailing hostname dots and trailing URL punctuation, and replaced Markdown link regex parsing with linear parsing that preserves bare URL handling, link order, and empty/malformed destination findings.
- **Regression tests:** Extended `test/content-preflight.test.js` from 15 to 18 tests covering reordered vs added/removed policy entries, multiple trailing hostname dots, trailing URL punctuation/unmatched wrappers, and linear Markdown parsing after malformed labels.
- **Checks run:** `npm test` — passed: 24 files, 156 tests. `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets (33 modules).
- **GitHub/SonarQube results on commit `581d2d63f61a58903e915f463a5c4c385fba8b29`:** GitHub `CampaignGuard tests and build` check **passed**; `SonarCloud Code Analysis` check **passed** with **0 annotations**; SonarCloud PR quality gate status **OK** (all five new-code conditions OK). PR #5 remains **draft** targeting `main`; no merge or M23 work started.

## M23 — Version-specific campaign approvals (Done, local verification)

### Policy decisions recorded before implementation

- **Scope:** Add a session-only **Version approval** panel on campaign details and bind each simulated approval to the current immutable review version ID. Review export, HTML preview, demo reset, and persistence stay out of scope.
- **Approval requirements:** Require a nonblank reviewer label, fresh content preflight results matching the current version's normalized content/policy and saved tracking ID, and passing content and audience/suppression gate checks. Failed mandatory checks, mandatory checks marked **Not checked**, stale/missing content preflight, content/policy/tracking mismatch against the current review version, pending audience/suppression replacements, and duplicate approval of an already approved version all block approval. **Not applicable** checks are allowed. The UI lists every unavailable reason and disables **Approve reviewed version**.
- **Version binding:** Review snapshots now capture normalized content and review policy (`subject`, `previewText`, `body`, `allowedHosts`, `requiredUtmTags`, `requireSuppressionList`) alongside existing metadata, tracking ID, audience, suppression, and ruleset references. Meaningful content, tracking ID, audience, suppression, or review-policy changes create a new immutable version; prior approvals remain visible only on the versions they approved. Policy ordering/whitespace normalization does not create a redundant version.
- **Approval record:** Each approval stores an immutable approval ID, campaign ID, version ID, trimmed reviewer label, ISO timestamp, simulated flag/label, sanitized check outcomes (ID, scope, label, status, message), aggregate audience counts (accepted, eligible, excluded, readiness), effective ruleset version, audience revision, and suppression state/version reference. Recipient rows, raw CSV, suppression entries, correction values, and content bodies are not stored in approval records. Approvals are labeled simulated because reviewer labels are unverified and history is not tamper-resistant.
- **Lifecycle:** Approvals stay in page memory keyed by stable campaign ID, are preserved by archive/restore through the campaign context, start empty for duplicate/new campaigns, and clear on reload. Approving a version is a single explicit action; a new version requires fresh approval.

### Changes

- Added `src/approvals.js` with `evaluateApprovalReadiness`, immutable simulated approval record creation, approval history management, and version lookup; added 7 tests in `test/approvals.test.js` covering readiness reasons, Not applicable acceptance, stale/version/pending/duplicate blocks, required evidence, and version-ordered history.
- Extended `src/review-snapshots.js` to normalize/version content and review-policy fields and include them in snapshot signatures and readable diffs; updated snapshot tests and context defaults/isolation for `approvalHistory` and `approvalReviewerLabel`.
- Added the **Version approval** workspace panel and approval labels in review history, with reviewer input, disabled/enabled approval button, unavailable reasons list, simulated status, and approval history showing recorded check outcomes and aggregate references. Content/policy edits and preflight reruns record new review versions before approval; approval panels refresh on content, policy, preflight, pending-state, and campaign changes.
- Updated README, RETENTION.md, and PROGRESS.md for the approval model, privacy boundaries, and session lifecycle.

### Checks run

- `npm test` — passed: 25 files, 164 tests.
- `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets (34 modules).
- Browser (Orca built-in browser at `http://localhost:5194/`, dev server):
  - Created `M23 Clean Campaign` (`campaign-1`, tracking `TRK-001`), loaded the demo audience (10 accepted / 4 eligible / 6 excluded), and filled clean synthetic content (`Bridge offer for {{first_name|Friend}}`, `Hi {{first_name|Neighbor}}`, `https://example.test/apply?...&utm_campaign=TRK-001`), allowed host `example.test`, and required UTM tags `utm_source, utm_medium, utm_campaign`. Initial approval panel showed `Current version campaign-1-v2 is not approved` and reasons for missing reviewer label and missing content preflight.
  - Running content preflight produced `Content preflight passed all 6 checks with no findings.` and `All applicable audience and suppression gates passed; 2 checks not applicable.` Entering reviewer `Avery` cleared the unavailable reasons and enabled **Approve reviewed version**. Approving recorded **Simulated approval** for `campaign-1-v7` by Avery with `10 accepted · 4 eligible · 6 excluded · 40% readiness · ruleset-v1 · no suppression list`, all 9 check outcomes stored (2 gate outcomes **Not applicable**), and marked `campaign-1-v7` as approved in review history.
  - Edited the destination URL to `https://example.test/visit?...`: review history created `campaign-1-v8`, approval panel showed `Current version campaign-1-v8 is not approved. Fresh approval is required for this version.` with reason `Content preflight results are stale. Rerun checks for the current version before approval.`; `campaign-1-v7` retained its simulated approval and `campaign-1-v8` showed `Not approved`.
  - Reran content preflight (`Content preflight passed all 6 checks with no findings.`), confirmed reviewer label `Avery` persisted and approval enabled, then approved `campaign-1-v8`. Approval history count became 2 and both `campaign-1-v7` and `campaign-1-v8` showed simulated approvals.
  - Created `M23 Other Campaign` (`campaign-2`): approval panel showed `Current review version: campaign-2-v1`, not approved, 0 approval records, and unavailable reasons. Switching **Open** back to `campaign-1` restored its current `campaign-1-v8` simulated approval, 2 approval records, and both approved versions.
  - Reloaded and opened **Campaign workspace**: active campaigns `0`, approval panel returned to the select-a-campaign placeholder, approval content hidden, and 0 approval records, confirming session-only approvals clear on reload.
- Changes remain local uncommitted on `feature/m23-versioned-approvals` from updated `origin/main`; review export, HTML preview, demo reset, commit, push, PR, merge, and deployment were not performed.

### Follow-up fixes (M23 review)

- **Changes:**
  - Bound content preflight results to the review version ID they checked (`reviewVersionId`). Approval now requires that ID to match the current review version, and the content preflight panel warns when results came from another version. Accepted audience replacement to v2 therefore requires a rerun even when content and tracking ID are unchanged.
  - Separated historical approval from current-state status. The approval panel shows the current state as not approved when prerequisites fail—unsaved/content-version changes, stale or unbound preflight, missing/incomplete check outcomes, pending replacements, or unavailable current audience—while keeping the version's simulated approval visible in approval history and review history. Readiness now exposes `prerequisitesSatisfied` and `prerequisiteReasons` separately from duplicate-approval/reviewer reasons.
  - Required complete expected content and gate check outcomes in `evaluateApprovalReadiness`: all six content checks and all three gate checks must be present and each must be **Passed** or explicitly **Not applicable**; missing checks, missing gate results, and unknown statuses block approval with explicit reasons.
- **Regression tests:** Extended `test/approvals.test.js` from 7 to 10 tests covering preflight version binding/unbound results, missing gate results, partial gate results, incomplete content checks, unknown statuses, and historical approval with prerequisite failures. Total suite now 167 tests.
- **Checks run:**
  - `npm test` — passed: 25 files, 167 tests.
  - `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets (34 modules).
  - Browser (Orca built-in browser at `http://localhost:5195/`, dev server):
    - Created `M23 Binding Campaign`, loaded demo, configured clean content/policy, ran preflight, and approved `campaign-1-v7` as Avery. Accepted a valid synthetic audience replacement without changing content or tracking ID; current version became `campaign-1-v8`, approval panel showed `Current version campaign-1-v8 is not approved` with reason `Content preflight was run for review version campaign-1-v7, but the current version is campaign-1-v8. Rerun checks for the current version before approval.`, the content stale notice also named v7/v8, and `campaign-1-v7` retained its simulated approval (`approvalCount` 1).
    - Reran preflight and approved `campaign-1-v8`; approval count became 2 with both `campaign-1-v7` and `campaign-1-v8` marked simulated approvals.
    - Started a delayed malformed audience replacement and returned to campaign details while pending: approval status changed to `Current state is not approved. Version campaign-1-v8 retains a historical simulated approval by Avery ... but the current state cannot be approved until the reasons below are resolved.` with pending-replacement and Not checked gate reasons; historical approval count stayed 2 and v8 remained approved in review history. After the delayed read failed, status stayed not approved with Not checked gate reasons for no current evaluated audience, while v7/v8 historical approvals remained visible.
- Changes remain local uncommitted on `feature/m23-versioned-approvals`; no commit, push, PR, merge, or deployment performed.

### Unverified checks

- The browser walkthrough used the Vite dev server rather than a `dist/` preview; the production build passed.
- Archive/restore preservation of approvals and campaign-to-campaign approval isolation via duplicate/archive/restore were not separately browser-exercised beyond switching, though approvals live in the per-campaign context store already exercised by switching and reload.
- Keyboard tab traversal of the reviewer input, approval button, and approval history details was not separately walked; new controls reuse existing Constellation focus styles and native input/button elements.
- Tracking-ID, audience, suppression, and review-policy edits that require fresh approval were covered by unit tests for version diffing/readiness plus the browser destination-URL edit; they were not separately edited one-by-one in the browser.

## M24 — Privacy-aware review export (Done, local verification)

### Policy decisions recorded before implementation

- **Action and source:** Add **Download review summary** to each recorded simulated approval in approval history. Build the report only from that approval's immutable record, so later versions or changed campaign state cannot alter an older approval's export. Unapproved versions have no approval record or export action.
- **Report contract:** Download a versioned JSON file with `reportType: "campaignguard-review-summary"` and `schemaVersion: "1.0"`, using stable IDs in the filename: `campaignguard-review-summary-<campaignId>-<versionId>-<approvalId>.json` (filename parts sanitized to safe characters). Include only the explicit allowlist: approval/campaign/version IDs, reviewer label, `reviewerLabelStatus: "unverified"`, approval timestamp, `simulated: true` and `simulatedLabel: "Simulated approval"`, aggregate audience counts (accepted, eligible, excluded, readiness), ruleset version, suppression state/version reference, and check IDs/scope/statuses.
- **Privacy boundary:** Exclude recipient rows, source filenames and import references, suppression entries/reasons, correction values, free-text campaign metadata, email copy/content bodies, destination URLs, and free-text check labels/messages/evidence. Check outcomes in the report contain only ID, scope, and status. Approval history and report downloads remain session-only/user-downloaded files; demo reset and HTML preview are later milestones.

### Changes

- Added `src/review-export.js` with explicit allowlist constants, report creation/serialization, validation that only simulated approval records with required IDs/labels export, filename sanitization, and stable ID filenames; added 5 tests in `test/review-export.test.js` covering allowlisted fields, excluded sensitive fields/evidence, version/approval binding, filenames, and invalid/unapproved records.
- Added **Download review summary** button for each approval history item in `src/main.js`, JSON download helper, and button styling; existing CSV downloads reuse the shared text-file download path.
- Updated README, RETENTION.md, and PROGRESS.md with report fields, exclusions, filenames, and privacy/session limits.

### Checks run

- `npm test` — passed: 26 files, 172 tests.
- `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets (35 modules).
- Browser (Orca built-in browser at `http://localhost:5196/`, dev server):
  - Created `M24 Export Campaign` (`campaign-1`), loaded demo, configured clean content/policy, ran preflight, and approved `campaign-1-v7` by Avery with one **Download review summary** button (`version campaign-1-v7`, `approval campaign-1-approval-1`). Edited the destination URL to create `campaign-1-v8`: panel showed v8 not approved with fresh-review reason, v7 remained approved, approval history kept one item/button for v7, and v8 had no download action.
  - Clicked **Download review summary** for v7 and inspected `campaignguard-review-summary-campaign-1-campaign-1-v7-campaign-1-approval-1.json`: valid JSON with `reportType: "campaignguard-review-summary"`, `schemaVersion: "1.0"`, approval/campaign/version IDs for v7, reviewer `Avery`, `reviewerLabelStatus: "unverified"`, `simulated: true`, `simulatedLabel: "Simulated approval"`, audience counts `10/4/6/40%`, `ruleset-v1`, suppression `state: "none", version: null`, and 9 check outcomes with only `id`/`scope`/`status` (including two gate `not_applicable` outcomes). Grep for recipient/email/URL/source filename/check message/evidence/destination/corrections/rows/filename fields returned `0` matches; v7’s approved evidence remained returned after v8 existed.
  - Created and approved `M24 Other Campaign` (`campaign-2-v7`, approval `campaign-2-approval-1`, reviewer Blair), confirming its export button was scoped to campaign-2. Switched **Open** back to `campaign-1`: only the `campaign-1-v7`/`campaign-1-approval-1` download button remained, v8 remained unapproved without an export action, and campaign-2’s approval/export was not shown.
- Changes remain local uncommitted on `feature/m24-review-export` from updated `origin/main`; demo reset, HTML preview, commit, push, PR, merge, and deployment were not performed.

### Unverified checks

- The browser walkthrough used the Vite dev server rather than a `dist/` preview; the production build passed.
- Keyboard tab traversal of the per-approval download button and approval history controls was not separately walked; the button reuses native button focus styling.
- Archive/restore preservation of approval download actions was not separately browser-exercised beyond campaign switching and reload state coverage in M23; actions derive from the same per-campaign approval history.
- Report inspection used the downloaded JSON file from the Orca browser download path; no external report consumer/import path exists in this milestone.

## M25 — Guided sample campaign and demo reset (Done, local verification)

### Policy decisions recorded before implementation

- **Sample identity:** Use fixed internal campaign ID `campaign-sample` with synthetic metadata, audience, plain-text content, and explicit policy inputs. Name is `CampaignGuard Sample — Bridge Outreach`, tracking ID `SAMPLE-BRIDGE`, allowed host `apply.example.test`, required UTM tags `utm_source, utm_medium, utm_campaign`. The sample does not consume `nextId` sequence IDs.
- **Intentional blocker and guidance:** The sample subject contains `{{first_name}}` without a fallback while all other content checks pass. Sample notes, load status text, content preflight finding/fix (`{{first_name|Friend}}`), and approval reasons guide the reviewer to fix the subject, rerun preflight, approve, download the review summary, and see a new version require fresh approval after editing the destination URL.
- **Repeated loads versus reset:** **Load sample campaign** creates `campaign-sample` when absent, or reopens/restores the same sample by ID without duplicates and preserves its existing session state. **Reset demo** removes only `campaign-sample` and its campaign context (approvals, history, content/preflight, audience); same-name user campaigns and their state and the standalone validator are untouched. If the sample is the active audience context, reset switches to the preserved standalone context before deleting sample state. Reset leaves workspace `nextId` and other campaign IDs unchanged. Load after reset recreates the original blocker at `campaign-sample-v1`.
- **Scope boundary:** Sample audience uses synthetic example.test contacts and normal analysis/preflight/gates/approval/review-summary paths. HTML preview remains a separate later milestone.

### Changes

- Added `src/sample-campaign.js` with synthetic metadata, guidance notes, audit-free plain-text sample content/policy, blocker/fix constants, synthetic audience CSV, and sample audience analyzer.
- Added fixed sample load/reset helpers in `src/workspace.js` (`SAMPLE_CAMPAIGN_ID`, `loadSampleCampaign`, `resetSampleCampaign`); added 5 tests in `test/sample-campaign.test.js` covering guidance, single blocker, clean correction, synthetic eligible audience segments, duplicate-free loading, archived restore, and scoped reset preserving same-name user campaigns.
- Added **Load sample campaign** and **Reset demo** workspace controls and sample context bootstrap (`sample` import source formatting/status, initial version snapshot, bound failing preflight result, zero approvals); reset deletes only sample context/campaign and preserves standalone and other campaigns.
- Updated README, RETENTION.md, and PROGRESS.md with sample workflow, reset isolation, and session retention.

### Checks run

- `npm test` — passed: 27 files, 177 tests.
- `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets (36 modules).
- Browser (Orca built-in browser at `http://localhost:5197/`, dev server):
  - Loaded standalone **Load demo** baseline (`Demo dataset loaded.`, 10 total / 4 eligible). Created a user campaign with the exact sample name (`campaign-1`, tracking `USER-TRK`), loaded demo audience, configured clean content/preflight, and approved `campaign-1-v7` by `Owner Reviewer` (1 approval).
  - Clicked **Load sample campaign**: active IDs `campaign-1` and `campaign-sample`; `Internal ID: campaign-sample`; notes and status explained replacing `{{first_name}}` with `{{first_name|Friend}}`; audience `import-3 · sample dataset · schema 1.0 · 5 records · 5 eligible · 100% readiness`; content preflight showed 1 finding `merge-fallback` on Subject with the fix; gates passed with 2 not applicable; approval showed `campaign-sample-v1` not approved with reviewer-label and failed merge-fallback reasons. Clicking **Load sample campaign** again kept the same two campaigns (one `campaign-sample`), same v1 blocker, and status `Reopened existing sample campaign campaign-sample without creating a duplicate.`
  - Fixed the subject to `Bridge options for {{first_name|Friend}}`: version became `campaign-sample-v2` with stale v1 preflight notice and approval disabled. **Rerun preflight checks** passed all 6 content checks and applicable gates; reviewer `Sample Reviewer` enabled approval. Approving produced `Current state matches the simulated approval for version campaign-sample-v2` with 1 approval and download action `version campaign-sample-v2`, `approval campaign-sample-approval-1`.
  - Clicked **Download review summary**; downloaded `campaignguard-review-summary-campaign-sample-campaign-sample-v2-campaign-sample-approval-1.json`. Inspected JSON: `campaignguard-review-summary` schema `1.0`, campaign/version/approval IDs for `campaign-sample`/v2/approval-1, reviewer `Sample Reviewer`, `reviewerLabelStatus: "unverified"`, `simulated: true`, counts `5 accepted / 5 eligible / 0 excluded / 100% readiness`, `ruleset-v1`, suppression `none/null`, and 9 check outcomes.
  - Edited the destination URL to `/visit?...&utm_campaign=SAMPLE-BRIDGE`: version became `campaign-sample-v3` and showed not approved/fresh approval required with preflight v2-vs-v3/stale reasons; v2 retained its approval and download button while v3 had none.
  - Clicked **Reset demo**: active campaign list dropped to only `campaign-1`, `campaign-sample` was absent, and status reported `Reset demo state for campaign-sample. Other campaigns and the standalone validator were not changed.` Opening `campaign-1` showed the same-name user campaign, `campaign-1-v7` approval by `Owner Reviewer`, 1 approval, and its `10 records / 4 eligible / 40%` audience; standalone view still showed `Demo dataset loaded.` with 10 total / 4 eligible.
  - Reloaded the sample with **Load sample campaign**: active campaigns again `campaign-1` and `campaign-sample`; sample returned to `campaign-sample-v1` with subject `Bridge options for {{first_name}}`, 1 `merge-fallback` finding, 0 approvals, and 0 download buttons.
- Changes remain local uncommitted on `feature/m25-campaign-demo` from updated `origin/main`; HTML preview, commit, push, PR, merge, and deployment were not performed.

### Follow-up fixes (M25 review)

- **Changes:** Added session-only sample identity counter helpers in `src/sample-campaign.js` (`createSampleIdentityCounters`, `createSampleHistorySeeds`, `captureSampleIdentityCounters`). Recreated samples now seed review and approval histories from monotonic counters captured before reset, so recreated sample version IDs, approval IDs, and review-summary filenames remain unique within the page session. Repeated loads before reset still reopen the existing sample unchanged; reset still recreates the original blocker with empty approval/version history, and same-name user campaigns and standalone state remain untouched.
- **Regression tests:** Extended `test/sample-campaign.test.js` from 5 to 6 tests with an approve/export → reset/capture → recreate/approve/export simulation asserting first cycle `campaign-sample-v2`/`campaign-sample-approval-1` filename versus second cycle `campaign-sample-v4`/`campaign-sample-approval-2` filename, with counters advancing from `{2,1}` to `{3,2}` and new sample histories starting at next version 5 / next approval 3.
- **Checks run:**
  - `npm test` — passed: 27 files, 178 tests.
  - `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets (36 modules).
  - Browser (Orca built-in browser at `http://localhost:5198/`, dev server): loaded sample, fixed subject, reran preflight, approved `campaign-sample-v2`/`campaign-sample-approval-1`, and downloaded `campaignguard-review-summary-campaign-sample-campaign-sample-v2-campaign-sample-approval-1.json`. Clicked **Reset demo**, reloaded sample, fixed and approved again: version was `campaign-sample-v4`, approval was `campaign-sample-approval-2`, and download filename was `campaignguard-review-summary-campaign-sample-campaign-sample-v4-campaign-sample-approval-2.json` — all three IDs/filename parts differed from the first cycle.
- Changes remain local uncommitted on `feature/m25-campaign-demo`; no commit, push, PR, merge, or deployment performed.

### Unverified checks

- The browser walkthrough used the Vite dev server rather than a `dist/` preview; the production build passed.
- Reset demo while the sample is the active audience context (Manage audience then reset) was not separately browser-walked; it is implemented to switch to the preserved standalone context before deleting sample state.
- Archive/restore of the sample campaign and duplicate-of-sample isolation were covered by workspace unit tests rather than separately browser-walked.
- Keyboard tab traversal of the two new workspace buttons was not separately walked; they reuse existing native button styles.
- HTML preview remains intentionally outside M25.

## M26 — Safe HTML email preview (Done, local verification)

### Policy decisions recorded before implementation

- **Scope and source of record:** Optional pasted-HTML preview inside the existing **Campaign preflight** panel. The plain-text draft remains the only source for preflight (`evaluateContentPreflight`), review snapshots/versions, simulated approvals, and review-summary exports; the plain-text inputs and content-check behavior are unchanged. The guided sample campaign stays on its plain-text blocker/fix/preflight/approval workflow and starts with an empty HTML preview.
- **Allowlist:** Formatting elements `strong`, `b`, `em`, `i`, `u`, `s`, `small`, `code`, `pre`, `span`, `br`; layout elements `div`, `p`, `hr`, `h1`–`h4`, `blockquote`, `ul`, `ol` (numeric `start`), `li`, `table`, `thead`, `tbody`, `tfoot`, `tr`, `th`, `td` (numeric `colspan`/`rowspan`), and `caption`. All other elements and attributes are ignored or removed. Comments and doctypes are dropped, and escaped markup remains literal text.
- **Inertness:** `script`, `style`, `template`, `noscript`, `iframe`, `frame`, `frameset`, `object`, `embed`, `applet`, `svg`, `math`, `textarea`, `select`, `option`, `optgroup`, `title`, `head`, `xmp`, `plaintext` are removed with their contents. Forms, inputs, buttons, images, links, meta refresh, media, and other unsupported/void elements are dropped. `a` elements render as non-navigating `span` text with only a normalized `http(s)` destination displayed; `javascript:`, relative, protocol-relative, and other schemes are not shown. The renderer creates only allowlisted DOM nodes with text nodes and the numeric table/list attributes, so no `href`, `src`, `style`, event-handler, form, script, frame, or external-resource attribute exists in the preview. Inputs over 100,000 characters or with over 5,000 nodes are bounded/rejected.
- **Synthetic merge preview:** `{{first_name}}` and `{{first_name|Fallback}}` (trimmed, case-insensitive field, first `|`) render with synthetic recipient first name `Alex`; unknown tokens remain literal. The preview is clearly labeled as inert and preview-only with synthetic-recipient wording and a status line reporting removed-element and neutralized-link counts.
- **Retention and isolation:** `htmlPreview` source is added to the page-memory audience context state keyed by stable campaign ID, restored on campaign switch and cleared on reload. It is not stored in `contentDraft`, review snapshots, approvals, or exports, and editing it does not create a review version.
- **Test config:** `vite.config.js` now sets `test.include` to `test/**/*.test.js` so the untracked local `.agents/skills/**` test files (missing `bun:test`/`fast-check`) are not collected by `npm test`.

### Changes

- Added `src/html-preview.js` with a DOM-independent tokenizer/tree sanitizer, allowlist constants, entity decoding, synthetic merge substitution, inert link description, size/node caps, and `renderHtmlPreview` DOM renderer using `createElement`/`createTextNode` only.
- Added optional **HTML preview (optional, inert)** UI in `index.html` inside the campaign preflight panel with allowlist documentation, textarea, status line, and focusable labeled output region; added scoped preview styles in `src/style.css`.
- Wired per-campaign `htmlPreview` state in `src/contexts.js` and `src/main.js` (`capturePersistentContextState`, `applyPersistentContextState`, `saveCampaignContentState`, input listener, and `renderHtmlPreviewPanel`), leaving plain-text preflight/approval/snapshot/export paths untouched.
- Added 10 tests in `test/html-preview.test.js` covering allowlisted formatting/layout, removal of scripts/styles/embeds and arbitrary attributes, non-navigating/http(s)-only links, entity handling, synthetic merge replacement, unclosed/mismatched tags, size limits/blank input, and DOM rendering with allowlisted nodes and numeric attributes only; extended `test/contexts.test.js` assertions for `htmlPreview` isolation/defaults.
- Updated `README.md`, `RETENTION.md`, and `PROGRESS.md` with preview scope, allowlist, inert behavior, synthetic recipient, retention/isolation, and limitations.

### Checks run

- `npm test` — passed: 28 files, 188 tests. (Before adding the Vitest include override, the bare command also collected untracked `.agents/skills/**` tests and failed on missing `bun:test`/`fast-check`; the app test files themselves passed.)
- `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets (37 modules).
- Browser (Orca built-in browser at `http://localhost:5199/`, dev server):
  - Created `M26 Preview One` (`campaign-1`) and `M26 Preview Two` (`campaign-2`). In campaign-1 pasted HTML with allowed headings/paragraph/emphasis/lists/blockquote/table/cell colspan/list start, `{{first_name}}` and `{{first_name|Friend}}`, two links (`https://apply.example.test/...` and `https://evil.example/nav`), plus `script`, `style` background URL, `img` with `onerror`, `iframe`, `form`/`input`/`button`, `meta refresh`, and a `div` with inline style/onclick. Status reported `Inert preview rendered for synthetic recipient Alex... 8 unsafe or unsupported elements were removed. 2 links are shown as non-navigating text.` Allowlisted elements rendered (h1/h2/p/strong/em/u/s/small/code/br/hr/blockquote/ul/li/ol/table/thead/tbody/tr/th/td/span/div), tables and `start` rendered, `Bridge for Alex` and `Cell Alex` resolved, and both links showed as text with destinations. DOM inspection found 0 `a`/`href`/`src`/`style`/`onclick`/`script`/`img`/`iframe`/`form`/`meta` nodes; `document.title` stayed `CampaignGuard` and all script/image/button/click sentinel flags were `false`; clicking the inert link left the URL unchanged. Plain-text subject/preview/body remained empty, preflight status stayed not run, and the review version stayed `campaign-1-v1`.
  - Network capture (started before pasting, stopped after campaign switching) and HAR inspection found no requests to `evil.example`, `apply.example.test`, or any preview URL; only local dev-server/runtime assets and one `data:image/svg+xml` browser icon appeared. Console showed only Vite debug messages.
  - Campaign-2 had an empty preview on open; pasting `<h1>Second {{first_name}}</h1><ul><li>Beta</li></ul>` rendered `Second AlexBeta`. Switching **Open** back to campaign-1 restored its mixed HTML source and `Bridge for Alex...` output; switching back to campaign-2 restored `Second AlexBeta`, confirming per-campaign isolation.
  - Reloaded the page: workspace cleared and the campaign list was empty (page-memory preview cleared with it). Loaded the sample campaign: `html-preview-input` was empty, output empty with the no-pasted-HTML status, subject remained `Bridge options for {{first_name}}`, body remained plain text, version `campaign-sample-v1`, and preflight still reported the single `Merge field without fallback · Blocking` finding.
- Changes remain local uncommitted on `feature/m26-html-preview`, created from updated `origin/main` at M25 merge `7dc551e`; no commit, push, PR, merge, or deployment performed. Pre-existing untracked `.agents/` and `skills-lock.json` were left untouched.

### Follow-up fixes (M26 review)

- **Optional table end tags:** Opening `tr` now closes open `td`/`th`/`tr` entries, opening `td`/`th` closes an open cell, and opening `thead`/`tbody`/`tfoot` closes open cell/row/section entries, so `<table><tr><td>First<tr><td>Second</table>` renders as two sibling rows each with one cell (`First`, `Second`).
- **Unquoted link trailing slashes:** Self-closing detection now only treats a trailing slash as a tag marker when it starts the attribute text or follows whitespace/closing quote, so `<a href=https://example.test/folder/>Open folder</a>` keeps the slash and renders `Open folder [link: https://example.test/folder/]` as inert text with the label before the destination.
- **Whole-tree node budget:** Exported `HTML_PREVIEW_MAX_NODES` (5,000) and counted generated link destination spans plus their text nodes against the same budget as parsed nodes; a link whose destination span/text would exceed the cap omits the destination and increments the removed count. The rendered tree never exceeds 5,000 nodes.
- **Regression tests:** Extended `test/html-preview.test.js` from 10 to 13 tests: optional table end-tag structure, unquoted trailing-slash destination text/order with no attributes or anchors, and a 3,000-link input under the character limit whose rendered tree stops at exactly 5,000 nodes. Inert rendering, per-campaign isolation, and plain-text preflight/approval/export paths were unchanged.
- **Checks run:** `npm test` — passed: 28 files, 191 tests. `npm run build` — passed; produced `dist/index.html` and hashed CSS/JS assets (37 modules). Changes remain local uncommitted on `feature/m26-html-preview` for re-review; no commit, push, PR, merge, or deployment performed.
- **Open cell descendants on sibling cell start (M26 re-review):** When `td`/`th` opens, the parser now finds the nearest current `tr`/table boundary and closes any open cell plus its open descendants within that row, so `<table><tr><td><p>First<td>Second</table>` renders two sibling `td` cells containing `First` and `Second` (with the first cell's paragraph closed inside it). Opening `tr` and table sections likewise close cell descendants before closing rows/sections, and nested tables remain intact because boundary search stops at the nearest row/table. Added regression tests for the paragraph-descendant cell case and nested-table preservation (`test/html-preview.test.js` now 15 tests).
- **Checks run (M26 re-review):** `npm test` — passed: 28 files, 193 tests. `npm run build` — passed (37 modules). Changes remain local uncommitted on `feature/m26-html-preview` for re-review.

### Unverified checks

- The browser walkthrough used the Vite dev server rather than a `dist/` preview; the production build passed.
- Keyboard tab traversal/focus styling of the new preview textarea and labeled preview region was not separately walked; it reuses existing panel input styling and the global `:focus-visible` treatment.
- Rendering fidelity in real email clients is out of scope; the preview only claims the documented allowlist and inert behavior.
- Very large/nested malformed input beyond the unit-tested size/depth/node cap cases was not fuzzed in the browser.
- The untracked `.agents/`/`skills-lock.json` files remain outside git and were not included in changes.

## Phase 3 release verification (`chore/phase-3-release-verification`)

Branch created from `origin/main` at M26 merge `1e2e4dd`. This verification did not start Phase 4.

### Results

- `npm test` — passed: 28 files, 193 tests.
- `npm run build` — passed; 37 modules, hashed CSS/JS assets.
- Browser (Orca built-in browser at `http://localhost:5200/`, Vite dev server):
  - Standalone validator: imported `examples/campaignguard-synthetic-1000.csv` and confirmed 1000 total / 800 eligible / 200 flagged / 80% readiness with eligible export enabled; **Duplicate email** filter showed `50 of 200 flagged records` across two pages (page 1 of 2 then page 2 of 2, 25 rows each); search `THEO.YOUNG.0813` showed 2 matches. State remained 1000/800/200/80% with export enabled after switching to the campaign workspace and back.
  - Guided sample walkthrough: **Load sample campaign** showed `campaign-sample`, reconciled audience `5 accepted / 5 eligible / 0 excluded / 100%`, version `campaign-sample-v1`, passed applicable gates with 2 Not applicable, and one blocking `merge-fallback` finding on the subject (`{{first_name}}`). Approval was disabled with reviewer-label and failed-check reasons.
  - Fixed the subject to `Bridge options for {{first_name|Friend}}`: created `campaign-sample-v2`, showed the v1→v2 stale preflight notice, and kept approval blocked. **Rerun preflight checks** passed all 6 content checks with no findings and passed applicable gates. Approved v2 as `Sample Reviewer`; approval history showed the simulated unverified record and the **Download review summary** action.
  - Downloaded `campaignguard-review-summary-campaign-sample-campaign-sample-v2-campaign-sample-approval-1.json`: inspected allowlisted JSON with `campaignguard-review-summary` schema `1.0`, campaign/version/approval IDs, `simulated: true`, `reviewerLabelStatus: "unverified"`, `5 accepted / 5 eligible / 0 excluded / 100% readiness`, `ruleset-v1`, `suppression { state: "none", version: null }`, and 9 check outcomes (`id`/`scope`/`status` only).
  - Changed the destination URL from `/bridge?...` to `/visit?...&utm_campaign=SAMPLE-BRIDGE`: created `campaign-sample-v3`, showed current version not approved with stale preflight v2→v3 reasons, retained the v2 approval and its download action, and gave v3 no approval or download action.
  - Inert HTML preview: pasted `<h1>Hi {{first_name}}</h1>`, `script`, `img onerror`, `form`/`input`, `javascript:` and https links. Rendered `Hi Alex` with `badgood [link: https://apply.example.test/ok]`; status reported 4 unsafe/unsupported elements removed and 2 neutralized links; DOM had 0 unsafe nodes/attributes, `window.__xss` remained null, and network capture showed no external request (only a `data:image/svg+xml` icon).
  - Reload cleared app-managed state: active campaigns empty, standalone total 0 with export disabled, review history placeholder shown, `localStorage`/`sessionStorage` lengths `0/0`.

### Gaps recorded before Phase 4

- **Warning policy and rationale:** all current content and gate findings are blocking. There is no configurable warn-vs-block policy, warning eligibility policy, required warning-acceptance rationale in approval records, or warning disposition in review-summary exports (roadmap 6.1/6.2).
- **Missing Phase 3 checks:** required preview/footer content, unsubscribe/footer, product/copy mismatch human review, and test-artifact checks are not implemented; synthetic preview profiles are limited to the single fixed `Alex` recipient rather than complete/missing-first-name/long-name/edge-case profiles.
- **Rerun diffing:** rerunning preflight replaces findings and marks stale results, but does not distinguish resolved, new, and unchanged findings across reruns.
- **Review summary contents:** the allowlisted JSON export contains counts, version/approval IDs, and check IDs/statuses, but no finding details, warning dispositions, or limitations field; privacy allowlisting intentionally excludes free-text finding evidence today.
- **Timeline:** review versions and approval history are shown separately; there is no unified import → findings → corrections → rerun → review → approval timeline UI (results import is Phase 4).

### Fixes and documentation updates on this branch

- Replaced stale approval-panel copy that called review export and demo reset "later milestones"; the panel now states approvals are simulated, session-only, and not tamper-resistant.
- Updated README preflight, version approval, and limitations wording to state the current blocking-only findings, missing checks/profiles, no rerun finding diffing, and allowlisted export limits.
- Recorded the verification results, remaining Phase 3 gaps, M21–M26 milestone rows, and this branch's PR handoff in PROGRESS.md.

### Unverified checks

- The browser walkthrough used the Vite dev server rather than a `dist/` preview; the production build passed.
- Keyboard tab traversal of the phase 3 controls was not separately walked beyond native controls and recorded prior milestone checks.
- Phase 3 roadmap gaps above are reported, not implemented on this verification branch.

## Next action

Commit and push the Phase 3 release-verification documentation and copy fixes on `chore/phase-3-release-verification` and open a ready-for-review PR targeting `main` in `niicholai/CampaignGuard`; report the PR URL and verify **CampaignGuard tests and build** and **SonarCloud Code Analysis** pass on the latest commit before asking the project owner to resolve or defer the recorded Phase 3 gaps prior to Phase 4.

## Update after each milestone

- Set its status to In progress, Blocked, or Done. Use Done once the gate passes.
- Summarize the changes and record the commands or browser checks actually run with their outcomes. Mark checks that could not be run explicitly.
- Record any scope or behavior decision that affects a later milestone. For a blocker, include the exact failure and what needs to happen next.
- Replace the next action with the next pending milestone or the first unresolved check.

## Open blockers

- Phase 4 should not start until the project owner resolves or explicitly defers the Phase 3 roadmap gaps recorded in the Phase 3 release verification section above (warning policy/rationale, missing checks and preview profiles, rerun finding diffing, review-summary findings/limitations, and unified timeline).

## Resolved follow-up history

- M4 carriage-return-only line endings: fixed and covered by regressions for header-only files, trailing CR on data rows, quoted CR breaks, and quoted-empty versus blank-line behavior.
- M4 export during pending import: export is disabled at read start and enabled only by the latest successful import.
