# CampaignGuard

CampaignGuard is a browser-only dashboard for marketing operators who need to review contact lists, catch data-quality issues before an email campaign, and export a clean segment-ready audience. It turns a CSV into a readiness score, a per-record issue list, and segment counts, while keeping contact data in browser memory.

**[Open the live demo](https://niicholai.github.io/CampaignGuard/)** · **[Download the 1,000-record sample CSV](examples/campaignguard-synthetic-1000.csv)**

![CampaignGuard dashboard showing 1,000 contacts, 800 eligible, 200 flagged, and 80% readiness](design/dashboard-screenshot.png)

The screenshot above shows the implemented **Charcoal Lime Constellation** audience layout with synthetic 1,000-record data: left-side audience navigation, a shared sidebar and action bar color, and lime and amber accents. See the [approved mockup](design/theme-concepts/03-charcoal-lime-a-constellation-sidebar-matched.png) and [design specification](DESIGN.md).

## Features

- Responsive Charcoal Lime Constellation dashboard with distinct initial, error, empty, and processed states.
- Six-section audience sidebar in both standalone and campaign contexts: **Overview**, **Validation issues**, **Duplicate review**, **Rules & suppression**, **Segments**, and **Comparison**, with Overview open by default and section changes preserving audience/workflow state.
- CSV import with schema checks and actionable diagnostics, including record numbers.
- Deterministic validation for email syntax, duplicate emails, first names, and marketing consent, plus an optional **Require acquisition source** rule.
- Versioned ruleset summary with **Passed**, **Failed**, **Not checked**, and **Not applicable** rule statuses.
- CSV preview and manual column mapping with presets, session-saved mappings, import metadata, optional `contact_id`, and downloadable template.
- Suppression-list import by email, `contact_id`, or both with preview, conflict evidence, and application lifecycle.
- Duplicate-email review with explicit retain/exclude decisions and undo.
- In-row email and first-name corrections with original-value evidence, change log, undo, and reset.
- Audience comparison against an in-memory baseline with normalized diff and ambiguity reporting.
- Transient campaign workspace with metadata editor, create/open/duplicate/archive/restore actions, and session-only storage.
- Per-campaign audience isolation with **Manage audience**, campaign context banner/return path, and independent audience, suppression, rules, corrections, decisions, filters, baselines, and exports per campaign and standalone validator.
- Immutable per-campaign review version history with current version, prior-to-current diffs, effective audience revision, aggregate counts, suppression/ruleset references, and no recipient rows or raw CSV.
- Campaign-scoped plain-text content preflight for subject, preview text, and body with deterministic missing-subject, first-name merge fallback, link syntax/host, and UTM findings; explicit allowed-host and required-UTM policy inputs; clear Not checked states; and specific fixes per finding.
- Optional, clearly labeled inert HTML preview for pasted campaign HTML with a documented allowlist of formatting/layout elements, synthetic-recipient merge values, non-navigating links, removed scripts/forms/embeds, no external resource requests, and per-campaign page-memory isolation.
- Campaign-scoped audience and suppression preflight gates using current evaluated analysis: blocks zero-eligible audiences and unresolved suppression conflicts, reports Not checked without a current evaluated audience, shows historical snapshot evidence without satisfying gates, and exposes an explicit per-campaign suppression-list requirement with missing, applied-empty, and awaiting-reevaluation states.
- Session-only, version-specific simulated approvals with required reviewer labels, fresh content preflight results, passing applicable content and gate checks, blocking unavailable reasons in the UI, recorded aggregate check outcomes/audience/policy references, and version-bound approval history.
- Privacy-aware JSON review summary download for each recorded simulated approval, using an explicit field allowlist, stable IDs in the filename, simulated/unverified labels, and no recipient rows, source filenames, suppression entries, corrections, email copy, destination URLs, or free-text check evidence.
- Guided synthetic sample campaign with one intentional missing-fallback blocker, stable sample ID, duplicate-free reloading, end-to-end preflight/approval/review-summary workflow, and scoped **Reset demo** that preserves other campaigns and the standalone validator.
- Issue-specific filtering, email/first-name/record-number search, 25-row pagination, match counts, a no-match state, and downloadable validation reports.
- Eligibility and readiness metrics plus eligible-only segment counts for Bridge, Rental, Construction, and Unsegmented.
- Campaign selection by loan interest and optional acquisition source with segment CSV export.
- Safe eligible-contact CSV export with formula-injection protection.
- Bundled synthetic demo dataset that exercises the validation rules and all named segments.
- No network requests during import or export; runtime assets are bundled locally.

## Architecture

The data layer is independent of the DOM:

| File | Responsibility |
| --- | --- |
| `src/csv.js` | Papa Parse import, BOM/header handling, schema and field-count validation, empty-line handling, record numbering. |
| `src/validation.js` | Record issue detection, eligibility, and readiness metrics. |
| `src/segments.js` | Eligible-only segmentation into `bridge`, `rental`, `construction`, and `unsegmented`. |
| `src/filters.js` | DOM-independent issue filter and search selection for the issue table and validation report. |
| `src/pagination.js` | Source-order page slicing for the validation issue table. |
| `src/campaign.js` | DOM-independent loan-interest and source matching plus source option derivation. |
| `src/rules.js` | Rule catalog, ruleset versions, and evaluated rule status summaries. |
| `src/corrections.js` | In-memory email/first-name overlays and full revalidation. |
| `src/suppression.js` | Suppression-list parsing, matching evidence, and effective-record application. |
| `src/duplicate-review.js` | Duplicate groups, retain/exclude decisions, and invalidation. |
| `src/reconciliation.js` | Exclusive dispositions and overlapping issue counts. |
| `src/comparison.js` | Baseline comparison matching and differences. |
| `src/mapping.js` | Manual column mapping and validation. |
| `src/workspace.js` | Transient campaign metadata model and create/open/duplicate/archive/restore operations. |
| `src/contexts.js` | In-memory audience context store keyed by stable campaign IDs plus one standalone context. |
| `src/review-snapshots.js` | Immutable campaign review snapshots, campaign-scoped version IDs, review-field allowlist, and prior-to-current diffs. |
| `src/content-preflight.js` | DOM-independent plain-text content checks for merge fallbacks, link extraction/syntax/hosts, and required UTM parameters. |
| `src/html-preview.js` | DOM-independent allowlist sanitizer and tree renderer for the inert pasted-HTML preview, with synthetic-recipient merge substitution and removal statistics. |
| `src/preflight-gates.js` | DOM-independent audience eligibility, suppression conflict, and required suppression-list gate evaluation from current analysis and suppression results. |
| `src/approvals.js` | DOM-independent simulated approval readiness checks and immutable version-bound approval records/history. |
| `src/review-export.js` | Allowlisted versioned JSON review-summary report builder, serializer, and stable filename helper. |
| `src/sample-campaign.js` | Guided synthetic sample campaign metadata, plain-text content, policy inputs, and audience CSV/analysis. |
| `src/export.js` | Four-column eligible export, scoped segment export, validation report export, formula protection, and Papa Parse serialization. |
| `src/pipeline.js` | `analyzeCsv` composes parsing, validation, metrics, and segments. |
| `src/main.js` | Dashboard state, file/demo wiring, DOM rendering with `textContent`, and download handling. |
| `src/style.css` | Responsive layout and dashboard styles. |
| `index.html` | Semantic dashboard shell. |

Control flow: the file picker or **Load demo** sends CSV text to `analyzeCsv`. The result drives the summary cards, validation table, segment bars, and export availability. Imported values are always rendered as text, and the stored values are never mutated by export protection.

## Usage

Requirements: Node.js and npm.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Then choose **Import CSV** or **Load demo**.

Other scripts from `package.json`:

```sh
npm test        # run the Vitest suite once
npm run build   # create the static production build in dist/
npm run preview # preview the production build locally
```

### Pull request checks

After a feature or milestone passes local review, the DeepSeek handoff should cover committing the intended changes, pushing the feature branch to `niicholai/CampaignGuard`, opening or updating a ready-for-review PR targeting `main`, and reporting the PR URL and check results. See [AGENTS.md](AGENTS.md#completed-feature-and-milestone-handoffs).

Pull requests to `main` require **CampaignGuard tests and build** and **SonarCloud Code Analysis**. Non-draft pull requests from CampaignGuard branches opened by repository collaborators are squash-merged automatically when both checks pass for the current commit. Fork pull requests use the same checks and are merged manually.

### Demo workflow

1. Select **Load demo** to load the bundled synthetic dataset.
2. In **Validation issues**, choose an **Issue** filter and optionally search by **Email, first name, or record number** (exact source record number). The table shows 25 rows per page when results span multiple pages. **Download validation report** exports every matching flagged row across all pages as `campaignguard-validation-report.csv`, not only the visible page.
3. In **Eligible segments → Campaign selection**, choose **Bridge** and source **event**. The selection shows one matching eligible contact; **Export segment CSV** downloads `campaignguard-segment.csv` with that one row.
4. With `examples/campaignguard-synthetic-1000.csv`, the validation panel shows 200 flagged records across eight pages; filtering to **Duplicate email** shows 50 across two pages, and searching `THEO.YOUNG.0813` returns both duplicate pair members. Choosing **Bridge** with **All sources** shows 360 matching eligible contacts and exports 360 segment rows, while **Export eligible CSV** continues to export all 800 eligible rows.

### Campaign workspace (current browser session)

Use the **Standalone validator** and **Campaign workspace** navigation buttons to switch views. The standalone validator remains fully usable without campaign setup, and its imported audience, filters, decisions, and exports are preserved while navigating away and back.

The workspace keeps campaign metadata in page memory only and clears it on reload. It supports **Create campaign**, **Open**, **Duplicate**, **Archive**, and **Restore**:

- A required nonblank name, plus optional owner label, objective, loan product, audience type, planned send date, campaign tracking ID, and notes.
- Each campaign has a stable internal local ID (`campaign-1`, ...) distinct from the user-entered tracking ID. Editing, archiving, and restoring preserve that ID.
- **Duplicate** creates a new internal ID and copies the descriptive fields with a clearly named copy name and a blank tracking ID.
- Archived campaigns appear in a separate list and have no active editor until restored.
- The planned send date is a date value only; no send or scheduling operation occurs.
- Campaigns show **No audience attached yet** until an audience is imported, then show the accepted import reference and readiness counts. Review version history is available for saved campaigns; approvals are simulated and session-only; privacy-aware review summary downloads are available for recorded approvals; **Load sample campaign** and **Reset demo** support the guided sample workflow; the optional inert HTML preview stays preview-only. Sharing and persistence are reserved for later milestones. Entered text is rendered as inert text.
- The guided sample uses internal ID `campaign-sample` and synthetic contacts/content/policy. It opens with one intentional blocker in the subject (`{{first_name}}` missing a fallback). Its notes and workspace status explain the fix (`{{first_name|Friend}}`) and next steps. Load it repeatedly to reopen the same sample without duplicates; **Reset demo** removes only `campaign-sample` and its context, leaving same-name user campaigns, their audiences/approvals, and the standalone validator untouched. Recreated samples preserve monotonic version and approval counters for the page session, so version IDs, approval IDs, and review-summary filenames stay unique across resets.

### Campaign audience isolation

Each active campaign detail has **Manage audience**, which opens the existing validator in that campaign's context with a visible campaign banner and **Return to campaign details** path. Duplicated/new campaigns start with no audience data; archiving preserves but makes a campaign's audience inaccessible until restore, which reopens the same context.

The page keeps one standalone context plus one context per campaign keyed by stable campaign ID. Each context owns its accepted import, mapping preset, active suppression list, ruleset setting, comparison baseline, correction log, duplicate decisions, filters, search/page, and selected segment. Switch contexts to restore only that context's state; full and segment exports and demo loading are scoped to the active context. Switching discards unfinished file reads, mapping/suppression previews, and unsaved editor input while preserving the context's last accepted results and applied policies; late async completions are ignored. Explicitly saved mapping presets are stored in their owning context immediately, while unfinished previews and unsaved assignments are discarded on switch. Abandoning a pending replacement import preserves the last accepted filter, search query, and page; an accepted replacement resets them. Reload clears all workspace metadata and audience contexts.

## Campaign preflight (M21–M22)

Each saved campaign has a **Campaign preflight** panel on its campaign details page. Subject, preview text, plain-text body, allowed hosts, required UTM tags, the **Require suppression list for this campaign** setting, and content check results are kept in page memory per campaign and clear on reload. Standalone validation has no campaign preflight. Editing a draft or the saved campaign tracking ID shows a stale notice; choose **Run preflight checks** or **Rerun preflight checks** to replace content findings. Audience and suppression gates update from the current campaign context without needing a content-check rerun.

- **Audience and suppression gates:** With a current evaluated audience, **Audience eligibility** passes when eligible contacts exceed zero and blocks with a fixing finding when eligible is zero. **Suppression conflicts** uses the existing suppression results to block when an applied list has unresolved conflict source rows. When no suppression list is applied and **Require suppression list** is off, both the conflict check and requirement check report **Not applicable**; with the requirement on, the conflict check reports **Not checked** and the missing-list requirement blocks. If no current evaluated audience exists, or an audience/suppression replacement is pending or previewed, affected gates report **Not checked** with a reason until evaluation resolves. Latest review snapshot evidence is shown as historical evidence only and cannot satisfy current gates.
- **Suppression-list requirement:** **Require suppression list for this campaign** defaults to off. When off, the requirement check reports **Not applicable**. When on: a missing list reports **Failed** with a blocking fix; an applied empty (header-only) list reports **Passed** only when current evaluation results exist for a current audience; a nonempty applied list reports **Passed** only under the same evaluated conditions; and an applied list without a current audience, current suppression summary, or resolved replacement reports **Not checked** (awaiting evaluation). Unresolved conflicts remain governed by the separate conflict gate.

- **Merge syntax:** only first-name merge fields are checked. Supported tokens are `{{first_name}}` and `{{first_name|Fallback}}`; field names are trimmed and case-insensitive, and the first `|` separates a literal fallback that must contain non-whitespace text. Unknown tokens are left untouched. The merge check scans subject, preview text, and body.
- **Link extraction:** only the plain-text body is scanned. Markdown `[label](destination)` destinations (including an empty `[label]()`) and non-whitespace bare tokens containing `://` are extracted in body order; wrappers, trailing sentence punctuation, and unmatched closing brackets are trimmed. Bare domains, email addresses, and `mailto:` text outside markdown destinations are outside scope.
- **Checks per link:** every candidate destination must start with `http://` or `https://` before parsing and parse as an absolute `http:` or `https:` URL; malformed, empty, `https:/...`, or unsupported destinations get a malformed finding and skip host/UTM checks. Valid http(s) links are checked against allowed hosts when that policy is nonblank (exact hostname match, case-insensitive, port ignored, no wildcards or implicit subdomains) and against every required UTM tag when that policy is nonblank (lowercase query names, nonblank values). When the campaign tracking ID is nonblank, every `utm_campaign` value on a valid link must exactly match the trimmed tracking ID, including duplicate query keys and blank values. UTM and host checks apply to all valid links in the body; they are not live availability checks.
- **Not checked:** checks report **Not checked** with a reason instead of passing when the body is blank, no links exist, allowed hosts are blank, required UTM tags are blank, or the tracking ID or a `utm_campaign` value is unavailable. All current findings are blocking; configurable warning severity, warning-acceptance rationale, and persistence are not implemented.

## HTML preview (M26)

Each saved campaign has an optional **HTML preview (optional, inert)** area in its **Campaign preflight** panel for pasted HTML. The pasted HTML is kept in page memory keyed by that campaign, isolated from other campaigns, and cleared on reload; it is never written to preflight, review snapshots, approvals, review-summary downloads, or standalone validation. The plain-text draft above remains the source of record for those workflows, and the guided sample campaign stays on its plain-text workflow with an empty HTML preview.

- **Supported elements:** `h1`–`h4`, `p`, `br`, `hr`, `div`, `blockquote`, `ul`, `ol` (optional numeric `start`), `li`, `table`, `thead`, `tbody`, `tfoot`, `tr`, `th`, `td` (optional numeric `colspan`/`rowspan`), `caption`, `strong`, `b`, `em`, `i`, `u`, `s`, `small`, `code`, `pre`, and `span`. All other tags and attributes are removed or ignored; escaped markup stays literal text and comments/doctypes are dropped.
- **Inert behavior:** `script`, `style`, `iframe`, `frame`, `object`, `embed`, `svg`, `math`, `textarea`, `select`, `option`, `title`, `head`, `template`, and similar containers are removed with their contents. Forms, inputs, buttons, images, links, meta refresh, and other unsupported elements are dropped. Optional table end tags are closed when a new `tr`, `td`/`th`, or table section opens; starting a sibling cell closes the open cell and its descendants within the current row while preserving nested tables. Links (`a`) render as non-navigating `span` text with their normalized `http(s)` destination shown; `javascript:`, relative, protocol-relative, and other schemes are not shown, and unquoted destinations keep trailing slashes. The preview creates only allowlisted DOM elements with text nodes and numeric table/list attributes, so pasted HTML cannot execute scripts, submit forms, navigate, or load external resources. Input over 100,000 characters is rejected with a message instead of rendered; rendered output is capped at 5,000 nodes, including the generated destination span and text for each link.
- **Synthetic merge preview:** `{{first_name}}` and `{{first_name|Fallback}}` (case-insensitive field, trimmed, first `|` separates fallback) render as the synthetic recipient first name `Alex`; unknown merge tokens stay literal. The status line labels the synthetic preview, reports removed-element and neutralized-link counts, and the preview has an accessible name and keyboard-focusable region.

## Review version history

Each saved campaign has its own page-memory review history. A campaign starts with an initial version when created or duplicated (`campaign-1-v1`, `campaign-2-v1`, ...); a duplicate starts a new history with copied metadata and an empty audience. Archive and restore preserve the original history, histories stay isolated per campaign, and reload clears them with the workspace.

A new immutable version is recorded for a meaningful metadata save or an accepted audience change from an accepted import, correction apply/undo/reset, duplicate decision, suppression replacement, or ruleset change. A cancelled or rejected replacement attempt leaves live results and download controls guarded as before, but keeps the copied last accepted audience evidence separate so history is unchanged and later metadata versions still reference that accepted audience. Last accepted counts stay bundled with the suppression and ruleset settings that evaluated them. If configuration changes while live analysis is absent after a cancelled or rejected replacement, the workspace labels the difference as pending reevaluation instead of pairing old counts with the new settings, and a successful import under the new policy records the evaluated result. A campaign that has never attached an audience still records configuration changes with audience evidence unavailable. The effective audience revision increments for actual corrections and review decisions even when counts stay unchanged, so same-count changes remain visible. Rerenders, rejected or cancelled work, unchanged saves, owner-label/notes-only edits, archive status, view controls such as search, paging and segment selection, and standalone validator activity do not create or alter campaign versions.

Each snapshot captures copied review evidence only:

- Campaign name, objective, loan product, audience type, planned send date, and campaign tracking ID.
- Accepted audience import reference and effective audience revision.
- Aggregate accepted, eligible, and excluded counts (unavailable before an audience is attached).
- Suppression list version/state and the effective ruleset version.

Snapshots exclude recipient rows, raw CSV, suppression entries, correction values, owner label, notes, and archive status. The workspace shows the current version, the full history, and a selectable prior-to-current diff; unavailable audience values are labeled clearly. History explains state changes and preserves aggregate evidence, but cannot reproduce historical recipient lists after replacement. It records no send or results event; simulated approvals are recorded separately against immutable review version IDs, and validation/exports are unchanged.

## CSV schema and example

Required headers are `email`, `first_name`, `marketing_consent`, and `loan_interest`. Header names are case-sensitive. A leading BOM is stripped and header whitespace is trimmed before checking names. Extra columns are accepted and retained in memory. Duplicate headers, missing required headers, malformed CSV, and records with too many or too few fields are rejected with actionable errors including one-based data record numbers when available. Header-only files produce an empty dataset; blank files produce a missing-header error. Physically empty lines outside quoted fields are ignored, while records containing delimiters and empty values still count.

Minimal synthetic example:

```csv
email,first_name,marketing_consent,loan_interest
ava.patel@example.test,Ava,yes,bridge
ben.carter@example.test,Ben, YES ,rental
not-an-email,Cy,no,construction
```

The bundled `src/demo.csv` is also synthetic and demonstrates duplicate, invalid, missing-email, missing-name, and consent issues.

To reproduce the screenshot, open the live demo, choose **Import CSV**, and select the [1,000-record synthetic sample](examples/campaignguard-synthetic-1000.csv). It produces **80% readiness**, with 800 eligible and 200 flagged records. The eligible segments contain 360 Bridge, 280 Rental, and 160 Construction contacts. The flagged rows include 25 duplicate pairs, 30 invalid email addresses, 30 missing first names, 60 negative consent values, and 30 missing or unknown consent values.

## Validation and segmentation rules

- **Email syntax**: the trimmed value must have a non-whitespace local part, one `@`, and a dotted domain. Blank values are missing-email issues; nonblank values that do not match are invalid-email issues. This simple deterministic check does not verify deliverability.
- **Duplicate email**: nonblank emails are grouped by trimmed, lowercase value. Every record in a group of two or more is flagged, including records whose email is syntactically invalid. Blank emails are not grouped as duplicates.
- **First name**: empty or whitespace-only values are flagged.
- **Marketing consent**: only `yes`, after trimming and lowercasing, is affirmative. Every other value, including blank, `no`, and `true`, is an issue.
- **Require acquisition source (optional, off by default)**: when enabled, a blank, whitespace-only, or missing `source` produces **Missing acquisition source**, excludes the row, appears in the issue filter/report, and counts under invalid or missing required contact data. The import schema and export columns do not change. The effective ruleset is `ruleset-v1` when off and `ruleset-v2` when on; the rule summary shows per-rule `Passed`, `Failed`, `Not checked`, or `Not applicable` outcomes. Suppression is `Not checked` when no list has been applied and completed (`Passed`/`Failed`) after an explicit list, including an empty list. Toggling the setting re-evaluates the accepted audience with corrections and suppression, invalidates duplicate review decisions, and is recorded with comparison baselines; the comparison view shows a policy difference when baseline and current ruleset versions differ.
- **Eligibility and readiness**: a record is eligible only with zero issues. Multi-issue records appear once in the flagged count. Readiness is eligible divided by total, rounded to the nearest whole percent, with `0%` for an empty dataset.
- **Segmentation**: eligible records are assigned to `bridge`, `rental`, or `construction` by trimmed, case-insensitive exact match. Blank and unknown interests count as Unsegmented and remain eligible.

## Export rules

Export is enabled only when eligible records exist. The export contains eligible records in source order with exactly `email`, `first_name`, `marketing_consent`, and `loan_interest`, in that order. At export time, a single quote is prefixed to any field starting with a tab, carriage return, or line feed, or whose first non-whitespace character is `=`, `+`, `-`, or `@`. Papa Parse handles CSV quoting. Stored field values remain unchanged.

The validation report exports exactly the flagged records shown by the active issue filter in source order with `record_number,email,issues`; issue labels are joined with ` | `. **Export segment CSV** downloads the eligible contacts matching the selected loan interest and source using the same four-column format. Full eligible export, dataset totals, segment counts, and readiness always reflect the complete dataset.

## Version approval (M23)

Each saved campaign has a **Version approval** panel. Approvals are simulated local records: reviewer labels are not verified, approvals are session-only, clear on reload, and are not tamper-resistant, and no send, legal approval, or results event is implied.

Approval of the current review version requires a nonblank reviewer label, fresh content preflight results bound to that review version ID, complete expected check outcomes, and passing results for all applicable content and audience/suppression checks. **Not applicable** checks are allowed; failed mandatory checks, mandatory checks marked **Not checked**, missing/incomplete check outcomes, stale/missing/unbound preflight, version mismatch, pending audience or suppression replacements, and duplicate approval of the same version block the action and are explained in **Why approval is unavailable**. Historical approvals stay visible on their versions even when the current draft, pending replacement, or unavailable audience makes the current state ineligible; the panel distinguishes that historical record from current-state readiness.

Each approval record stores the campaign ID, version ID, reviewer label, timestamp, content/gate check outcomes, aggregate accepted/eligible/excluded counts and readiness, effective ruleset version, and suppression state/version reference. Recipient rows, raw CSV, suppression entries, and correction values are excluded. Review snapshots version content subject/preview/body and review policy inputs (allowed hosts, required UTM tags, require suppression list) alongside tracking ID, audience, suppression, and ruleset references; a meaningful content, policy, tracking ID, audience, or suppression change creates a new version that requires fresh approval. Previous approvals stay visible on the versions they belong to.

## Review summary export (M24)

Each recorded simulated approval in **Approval history** has a **Download review summary** action. It downloads a versioned JSON report (`reportType: "campaignguard-review-summary"`, `schemaVersion: "1.0"`) whose filename includes the stable campaign, review version, and approval IDs: `campaignguard-review-summary-<campaignId>-<versionId>-<approvalId>.json`.

The report is built from that approval's immutable record using an explicit field allowlist: approval/campaign/version IDs, reviewer label marked **unverified**, approval timestamp, simulated labels, aggregate audience counts, ruleset version, suppression state/version reference, and check IDs/scope/statuses. It excludes recipient rows, source filenames, suppression entries, correction values, email copy, destination URLs, content bodies, and free-text check labels/messages/evidence. Only versions with recorded approvals expose the action; unapproved versions and other campaigns cannot download it.

## Data retention and session behavior

CampaignGuard keeps workspaces, audiences, presets, policy settings, comparison baselines, corrections, duplicate decisions, and review history in page memory for the current session. The full retention decision is recorded in [RETENTION.md](RETENTION.md).

- **Navigation:** Switching between the standalone validator, campaigns, and **Manage audience** keeps each context's accepted state in page memory; views restore only their own context. Unfinished reads, previews, errors, and unsaved editor input are discarded on a context switch. Standalone activity does not create campaign history.
- **Archive and restore:** Archiving hides a campaign and makes its audience context inaccessible until restore. Restore reopens the same stable campaign ID, audience context, and review history. Archive status is not versioned.
- **Replaced versus failed imports:** A successful replacement becomes the current audience and adds a new review version with aggregate counts. A cancelled or rejected replacement clears live results and keeps downloads disabled while preserving the last accepted audience evidence for history; configuration changes until the next accepted import are shown as pending reevaluation.
- **Reload:** Reloading clears all app-managed state, including workspace metadata, active and archived campaigns, campaign and standalone audiences, saved session mapping presets, suppression lists, corrections, duplicate decisions, comparison baselines, and review history. **Reset demo** clears only the guided sample campaign (`campaign-sample`) and its context/approvals/history; user-created campaigns and the standalone validator are preserved. The app also uses no local storage, session storage, IndexedDB, cookies, or backend storage.
- **Downloads:** **Export eligible CSV**, **Export segment CSV**, **Download validation report**, and **Download template** create files saved by your browser outside the app session. Reload leaves saved files untouched. CampaignGuard does not track or delete them, and you can manually import a compatible saved CSV. Reports and eligible exports can contain contact data. Filenames and free-text campaign metadata can also contain sensitive details.

## Privacy

All contact processing happens in browser memory. Imports and exports make no network requests, runtime assets are bundled locally, imported values are rendered as text rather than HTML, and the inert HTML preview builds allowlisted DOM nodes without links, images, frames, styles, or external resource attributes, so it makes no network requests. Review version history stores aggregate evidence and metadata only, never recipient rows, raw CSV, suppression entries, or correction values. Simulated approval records use the same aggregate evidence and allowlist exclusions; review summary downloads contain only the documented report fields. No contact data is persisted, sent to a server, or stored in local storage, session storage, IndexedDB, or cookies by this app; user-downloaded CSV/JSON files are separate files on the user's device.

## Limitations

- Email syntax validation does not check mailbox existence or deliverability.
- The app relies on the source data for marketing consent; it does not independently verify consent.
- Content preflight checks plain text only. URL syntax and allowed-host checks do not verify live link availability. Audience and suppression gates use the current evaluated audience only; historical snapshots are evidence only. All current content and gate findings are blocking; configurable warning treatment and warning-acceptance rationale are not implemented. Required preview/footer, unsubscribe/footer, product/copy mismatch, and test-artifact checks are not implemented, and synthetic preview profiles are limited to the single `Alex` recipient. Reruns replace findings and mark stale results but do not diff resolved, new, and unchanged findings across reruns. The HTML preview is a sanitized, inert, preview-only rendering of pasted HTML for a single synthetic recipient (`Alex`); it is not used by preflight, review versions, approvals, or review-summary JSON exports, and it does not verify email-client rendering, CSS support, or live link availability. Approvals are simulated, session-only, and not tamper-resistant; review summary JSON exports contain allowlisted aggregate/check metadata only and do not include HTML preview, finding details, warning dispositions, limitations text, or persistence.
- App-managed session data clears on reload. User-saved downloads are separate files.
- There is no backend, database, authentication, API integration, campaign sending, or enrichment.
- The simple email rule intentionally accepts more addresses than a full RFC-style validator.

## GitHub Pages deployment

In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**. The [Pages workflow](.github/workflows/deploy-pages.yml) runs on pushes to `main` and can also be run from the **Actions** tab. It installs locked dependencies, runs the tests, builds the app, and publishes `dist/`.

The Vite config uses `base: './'` so deployed JavaScript and CSS load relative to the repository path. The published site is [niicholai.github.io/CampaignGuard](https://niicholai.github.io/CampaignGuard/).

## AI-assisted workflow actually used

CampaignGuard was built as a portfolio example with an AI coding agent working from the planning documents in this repository. The product requirements, design specification, roadmap, and progress log were written first. The work progressed from scaffolding to the data modules and dashboard, followed by verification and documentation. Vitest covers the fixes for quoted-empty records, `__proto__` extra columns, and carriage-return-only line endings. A browser check confirmed that export is disabled while an import is pending. The milestone checks are recorded in `PROGRESS.md`.

## Possible future enhancements

- Configurable validation and segmentation rules per campaign.
- Duplicate-contact review and merge workflow.
- More detailed email validation without external network checks.
- Explicit workspace file export/import or opt-in browser storage after an approved retention design.
- Additional accessibility refinements and internationalized labels.
