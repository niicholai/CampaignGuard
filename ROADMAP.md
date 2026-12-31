# CampaignGuard implementation roadmap

Budget approximately two hours. Complete one milestone per implementation turn.

## Working agreement for DeepSeek

1. Read `PRD.md`, `DESIGN.md`, `ROADMAP.md`, and `PROGRESS.md`. Check the working tree and preserve existing user changes.
2. Work on the first pending milestone in `PROGRESS.md`, or continue its in-progress milestone. Treat `PRD.md` as the source of truth for behavior. Record scope conflicts before making a change that would alter acceptance criteria.
3. Keep parsing, validation, segmentation, and export independent of the DOM. Keep temporary fixtures synthetic and avoid unrelated dependencies, features, and restructuring.
4. Run the milestone checks and repair failures within the milestone. Record actual results in `PROGRESS.md`. If a gate cannot be verified, leave the milestone in progress or blocked and record the reason and exact next check.
5. End the turn after the current milestone. Summarize changes, checks, and open issues so the next turn can pick up from `PROGRESS.md`.

## M1 — Scaffold (10 minutes)

Add a minimal vanilla Vite entry point, package scripts, and a lockfile. Add Papa Parse and Vitest. Set up asset paths for a static deployment under a repository subpath. Keep the existing README for the documentation milestone.

**Gate** — Install dependencies, run `npm run build`, and confirm `npm test -- --version` runs Vitest through the package script. Start the Vite dev server and confirm the entry point loads. Set `npm test` to run the suite once by default.

## M2 — CSV, validation, and export (35 minutes)

Implement in order: CSV parsing and schema checks, record issue detection and unique-record metrics, segment assignment, then CSV serialization with formula protection. Create the synthetic demo fixture. Add the Vitest cases below as each part lands.

| Test group | Coverage |
| --- | --- |
| Normal import | Required headers, extra columns, quoted comma, embedded newline, source order, and unchanged parsed values. |
| Import errors | Unterminated quotes, short and long records, missing headers, duplicate trimmed headers, and actionable diagnostics. Accept a leading BOM and whitespace around header names. |
| Empty cases | Blank file error, header-only result, ignored empty lines, and a delimiter-only record that is counted and flagged. |
| Validation | Missing name, blank or invalid email, and trimmed case-insensitive duplicates. Flag every duplicate member and keep blank emails out of duplicate groups. |
| Consent and metrics | Accept `yes` and ` YES `, deny blank, `no`, and `true`. Confirm all issues appear on a record with multiple issues and that it is counted once. Check readiness rounding and `0%` for zero records. |
| Segments | Exercise all three named groups, Unsegmented, case and whitespace normalization, and exclusion of flagged records. |
| Safe export | Verify the four headers, eligible rows in source order, and unchanged in-memory values. Cover formula prefixes with and without leading whitespace, leading tab/CR/LF, and commas, quotes, and newlines. Round-trip the file through Papa Parse. |

**Gate** — `npm test` passes. The demo parses through the same public data functions a CSV import will use and exercises the main validation rules and all named segments.

## M3 — Dashboard (35 minutes)

Wire file selection and demo loading to the data functions. Add the summary cards, issue table, segment counts, and CSV download, then apply the palette and responsive layout in [DESIGN.md](DESIGN.md). Handle read failures and make sure a stale read cannot overwrite a newer selection. Render imported values using text nodes or `textContent`.

**Gate** — Run `npm test` and `npm run build`. Load the demo and verify metrics, issue details, and segment counts. Run the browser checks in [DESIGN.md](DESIGN.md#m3-design-check), including enabled and disabled export states.

## M4 — Verification (25 minutes)

Run the complete test suite and production build. In a browser, import a valid synthetic file, follow it with a malformed one, and confirm recovery with a valid file. Check the downloaded CSV, try a narrow viewport, and inspect network activity during import and export. Serve the production output under a GitHub Pages-style repository path and verify the app loads there.

**Gate** — Record automated and manual results in `PROGRESS.md`. Fix reproducible acceptance failures and re-run the affected checks before marking this milestone complete.

## M5 — README and handoff (15 minutes)

Write the README using the completion criteria in `PRD.md`. Include install, run, test, build, and GitHub Pages instructions and a minimal synthetic CSV example. Describe the AI-assisted workflow as it happened. Leave follow-up feature ideas in the README.

**Gate** — Review the README steps against the project scripts and recorded checks. Reconcile the PRD acceptance criteria against the completed work and record any remaining gaps in `PROGRESS.md`.
