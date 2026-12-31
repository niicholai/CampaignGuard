# CampaignGuard

CampaignGuard is a browser-only dashboard for marketing operators who need to review contact lists, catch data-quality issues before an email campaign, and export a clean segment-ready audience. It turns a CSV into a readiness score, a per-record issue list, and segment counts, while keeping contact data in browser memory.

**[Open the live demo](https://niicholai.github.io/CampaignGuard/)** · **[Download the 1,000-record sample CSV](examples/campaignguard-synthetic-1000.csv)**

![CampaignGuard dashboard showing 1,000 contacts, 800 eligible, 200 flagged, and 80% readiness](design/dashboard-screenshot.png)

## Features

- Responsive dark dashboard with distinct initial, error, empty, and processed states.
- CSV import with schema checks and actionable diagnostics, including record numbers.
- Deterministic validation for email syntax, duplicate emails, first names, and marketing consent.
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
| `src/export.js` | Four-column eligible export, scoped segment export, validation report export, formula protection, and Papa Parse serialization. |
| `src/pipeline.js` | `analyzeCsv` composes parsing, validation, metrics, and segments. |
| `src/main.js` | Dashboard state, file/demo wiring, DOM rendering with `textContent`, and download handling. |
| `src/style.css` | Responsive layout and the DESIGN.md color tokens. |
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

### Demo workflow

1. Select **Load demo** to load the bundled synthetic dataset.
2. In **Validation issues**, choose an **Issue** filter and optionally search by **Email, first name, or record number** (exact source record number). The table shows 25 rows per page when results span multiple pages. **Download validation report** exports every matching flagged row across all pages as `campaignguard-validation-report.csv`, not only the visible page.
3. In **Eligible segments → Campaign selection**, choose **Bridge** and source **event**. The selection shows one matching eligible contact; **Export segment CSV** downloads `campaignguard-segment.csv` with that one row.
4. With `examples/campaignguard-synthetic-1000.csv`, the validation panel shows 200 flagged records across eight pages; filtering to **Duplicate email** shows 50 across two pages, and searching `THEO.YOUNG.0813` returns both duplicate pair members. Choosing **Bridge** with **All sources** shows 360 matching eligible contacts and exports 360 segment rows, while **Export eligible CSV** continues to export all 800 eligible rows.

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
- **Eligibility and readiness**: a record is eligible only with zero issues. Multi-issue records appear once in the flagged count. Readiness is eligible divided by total, rounded to the nearest whole percent, with `0%` for an empty dataset.
- **Segmentation**: eligible records are assigned to `bridge`, `rental`, or `construction` by trimmed, case-insensitive exact match. Blank and unknown interests count as Unsegmented and remain eligible.

## Export rules

Export is enabled only when eligible records exist. The export contains eligible records in source order with exactly `email`, `first_name`, `marketing_consent`, and `loan_interest`, in that order. At export time, a single quote is prefixed to any field starting with a tab, carriage return, or line feed, or whose first non-whitespace character is `=`, `+`, `-`, or `@`. Papa Parse handles CSV quoting. Stored field values remain unchanged.

The validation report exports exactly the flagged records shown by the active issue filter in source order with `record_number,email,issues`; issue labels are joined with ` | `. **Export segment CSV** downloads the eligible contacts matching the selected loan interest and source using the same four-column format. Full eligible export, dataset totals, segment counts, and readiness always reflect the complete dataset.

## Privacy

All contact processing happens in browser memory. Imports and exports make no network requests, runtime assets are bundled locally, and imported values are rendered as text rather than HTML. No contact data is persisted, sent to a server, or stored in local storage by this app.

## Limitations

- Email syntax validation does not check mailbox existence or deliverability.
- The app relies on the source data for marketing consent; it does not independently verify consent.
- Data exists only for the current browser session and is cleared on reload.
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
- Import history or saved workspaces with explicit privacy controls.
- Additional accessibility refinements and internationalized labels.
