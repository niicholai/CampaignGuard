# CampaignGuard implementation roadmap

The original MVP was scoped to approximately two hours. Complete one milestone per implementation turn, including the portfolio demo enhancements below.

## Working agreement for DeepSeek

1. Read `PRD.md`, `DESIGN.md`, `ROADMAP.md`, and `PROGRESS.md`. Check the working tree and preserve existing user changes.
2. Work on the first pending milestone in `PROGRESS.md`, or continue its in-progress milestone. Treat `PRD.md` as the source of truth for behavior. Record scope conflicts before making a change that would alter acceptance criteria.
3. Keep parsing, validation, segmentation, and export independent of the DOM. Keep temporary fixtures synthetic and avoid unrelated dependencies, features, and restructuring.
4. Run the milestone checks and repair failures within the milestone. Record actual results in `PROGRESS.md`. If a gate cannot be verified, leave the milestone in progress or blocked and record the reason and exact next check.
5. End the turn after the current milestone. Summarize changes, checks, and open issues so the next turn can pick up from `PROGRESS.md`.

### Milestone branches and pull requests

1. Use one feature branch and one pull request per independently mergeable milestone by default. Start an independent milestone from updated `main`, for example `feature/m23-versioned-approvals`.
2. After local verification and milestone review, commit the reviewed changes, push the feature branch to GitHub, and open or update its pull request before starting the next milestone. Open a draft when the pull request is being shared for review before merge approval. Include the milestone scope, verification results, and any outstanding checks. Record the PR link in `PROGRESS.md`.
3. Keep fixes for review findings on the existing milestone branch and push them to the same pull request.
4. If the next milestone depends on an unmerged milestone and work needs to continue, branch from the predecessor's pushed commit and target the predecessor's feature branch in the new pull request. After the predecessor merges, retarget the dependent pull request to `main` and verify that its diff contains only the dependent milestone.
5. A feature-branch push is a review checkpoint. Merge to `main` only after the required checks pass and the project owner approves the merge. Merging to `main` can trigger the GitHub Pages deployment.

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

## M6 — Issue-specific filtering (45–60 minutes)

Add the issue selector, matching count, and no-match state to the existing issue panel. Put the selection logic in a DOM-independent function that M7 can reuse. Test exact issue matching, a multi-issue record appearing once with every label, eligible records being excluded, source order, and zero matches.

**Gate** — Run `npm test` and `npm run build`. Import `examples/campaignguard-synthetic-1000.csv` and verify 200 rows under All issues, 50 duplicate-email matches, 30 invalid-email matches, 30 missing-name matches, and 90 consent matches. Verify Missing email shows zero matches with the filtered empty state. Check that switching filters preserves dataset-wide metrics and that the next import resets to All issues.

## M7 — Downloadable validation reports (1.5–2.5 hours)

Wire a report download to the same selected rows as M6. Reuse existing CSV formula protection and add focused tests for column order, a multi-issue row, filter scope, source ordering, and raw invalid email values that begin with formula-triggering characters. Round-trip the report through Papa Parse. Keep the eligible download flow available separately.

**Gate** — Run `npm test` and `npm run build`. In the browser, download the All issues report and the Duplicate email report from the 1,000-record sample. Verify they have 200 and 50 data rows, respectively, and that the eligible CSV still has 800. Check the button during a pending import, after a failed import, and with a zero-match filter.

## M8 — Campaign selection by interest and source (2–4 hours)

Add a small selection area to the eligible segments panel and keep its matching logic independent of the DOM. Test loan interest and source matching together, normalized source deduplication, an absent `source` column, zero matches, and exclusion of matching flagged records. Verify that both export paths use the existing serializer and that segment export preserves input order.

**Gate** — Run `npm test` and `npm run build`. In the bundled demo select **Bridge** and **event**, then confirm the segment CSV has one eligible row. Select **Bridge** with **All sources** on the 1,000-record sample and confirm the segment CSV has 360 eligible rows while the full eligible export stays at 800. Check keyboard access and narrow-screen wrapping for all new controls. Update the README with the finished demo steps and record the final verification in `PROGRESS.md`.

## M9 — Validation search and pagination (1.5–2.25 hours)

First extend the existing DOM-independent issue matching logic with search. Then paginate the matching rows for display and keep the full matches available to report export. Add focused Vitest cases for case and whitespace normalization, email and first-name substrings, exact record numbers, combined issue and search criteria, empty matches, source order, and first, last, and partial pages. Verify the report uses the full matching set.

**Gate** — Run `npm test` and `npm run build`. In a browser, import the 1,000-record sample and verify 200 matches across eight pages. Select Duplicate email and verify 50 matches across two pages. On page two download a 50-row report. With that filter selected, search for `THEO.YOUNG.0813` and verify both members of the duplicate pair and a two-row report. Search for source record `6` and verify one match. Then search for a nonmatching term, verify the no-match message and disabled download, and load the demo to verify search and pagination reset. Check controls with the keyboard and at a narrow mobile width. Confirm the full eligible export still contains 800 rows when the sample is active. Update the README and record results in `PROGRESS.md`.

## M10 and later — Expanded campaign operations roadmap

Continue with **M10 — CSV preview and manual field mapping** in the [enhancement implementation plan](ENHANCEMENT_PLAN.md). It records the verified post-M9 baseline, Phase 1 milestones, later release dependencies, and the development branch strategy.
