# CampaignGuard product requirements

## Goal

CampaignGuard helps marketing operators review contact data, measure campaign readiness, and prepare eligible contacts for an email campaign. The portfolio MVP demonstrates deterministic validation, a repeatable review workflow, automated testing, and browser-only handling of contact data.

## Scope

- Build a single responsive, dark dashboard with Vite, vanilla JavaScript, HTML, and CSS.
- Use Papa Parse for CSV parsing and serialization, and Vitest for automated tests.
- Bundle a small synthetic demo with the application. Use synthetic data for fixtures, screenshots, and manual verification.
- Ship a static build suitable for GitHub Pages under a repository path. All contact processing takes place in browser memory. Bundle runtime assets locally and render imported values as text.
- Backend services, databases, authentication, API keys, paid services, persistent contact storage, campaign sending, and enrichment are outside MVP scope.

## Import contract

The required headers are `email`, `first_name`, `marketing_consent`, and `loan_interest`. Strip a leading BOM and trim header whitespace before checking names. Header names are case-sensitive. Accept extra columns and retain their field values in memory. Reject duplicate headers after trimming, missing required headers, malformed CSV, and records with too many or too few fields. Accept valid quoted fields, including commas and embedded newlines.

Preserve the input order and parsed field values. Ignore physically empty lines outside quoted fields. Records containing delimiters and empty values still count. A header-only file yields an empty dataset. A blank file produces a missing-header error. Use one-based data record numbers for review, excluding the header and ignored lines. Include record numbers in import errors when available.

The CSV picker and bundled demo use the same processing path. A failed import clears previous results and disables export. A later valid import recovers normally.

## Validation and segmentation

| Rule | Required behavior |
| --- | --- |
| Email syntax | Check the trimmed value using a simple, deterministic email syntax rule. Blank or syntactically invalid values are issues. Document the scope of the syntax check in the README. |
| Duplicate email | Group nonblank emails by trimmed, lowercase value. Flag every record in a group of two or more, including groups whose nonblank email is syntactically invalid. |
| First name | Flag empty or whitespace-only values. |
| Marketing consent | Only `yes`, after trimming and lowercasing, is affirmative. Every other value, including blank, `no`, and `true`, is an issue. |
| Eligibility | Eligible records have zero issues. A flagged record can have multiple issues and contributes once to the flagged count. |
| Segmentation | Assign eligible contacts to `bridge`, `rental`, or `construction` by trimmed, case-insensitive exact match. Blank and unknown interests go into an Unsegmented count and remain eligible. |

## Dashboard and export acceptance

- Show distinct initial, error, empty, and successful states. Show total, eligible, and flagged record counts, plus readiness rounded to the nearest whole percent. Compute readiness as eligible divided by total, with `0%` for an empty dataset.
- Show each flagged record by source number with all of its issues. Segment counts, including Unsegmented, add up to the eligible count.
- Enable download only when eligible records exist. Export those records in source order with columns `email`, `first_name`, `marketing_consent`, and `loan_interest`, in that order.
- At export time, prefix a single quote to a field starting with a tab, carriage return, or line feed, or whose first non-whitespace character is `=`, `+`, `-`, or `@`. Apply the check to every exported field and use Papa Parse for CSV quoting. Keep the stored field values unchanged.
- A demo import exercises all three named segments and the main validation rules. A mobile viewport gives usable access to the controls, summaries, and issue table. Imports and exports make no network requests.

## Completion criteria

The Vitest suite and production build pass. Browser checks cover the demo, an invalid import after a successful one, recovery with a valid file, export, the responsive layout, and serving the build at a GitHub Pages repository path. The README covers the business problem, features, architecture, usage, schema, validation rules, limitations, the AI-assisted workflow actually used, and possible future enhancements. Syntax validation does not verify deliverability, and the app relies on the source data for consent.

## Portfolio demo enhancements

These milestones extend the review workflow while preserving the existing import contract, eligibility rules, dashboard totals, and full eligible CSV export. Processing and downloads remain browser-only. A configurable rule editor is outside this work.

### M6 — Filter validation issues

- Add an **Issue** selector with **All issues** and one option for each existing validation issue label. The default is **All issues**.
- The table shows flagged records that contain the selected issue. Keep source order, source record numbers, and every issue label for each matching record. Each match appears once.
- Show the number of matches out of all flagged records. Show a distinct no-matches message when a selected issue has zero results in a dataset that has other flags. Preserve the existing behavior for empty datasets and datasets with zero flagged records.
- Reset the issue filter when starting a new import or loading the demo. Disable stale controls while a file is reading and after an import fails. The filter affects the issue table and the M7 report scope. Dataset-wide counts, segments, and eligible export use the full dataset.

### M7 — Download a validation report

- Add **Download validation report** to the issue panel. The report includes exactly the records matching the current issue filter and search query, in source order, with one row per record. With **All issues** selected and an empty query it includes every flagged record.
- Use file name `campaignguard-validation-report.csv` and columns `record_number,email,issues` in that order. The `issues` field contains every issue label for the record, joined with ` | `. Exclude eligible records and extra source columns.
- Reuse the eligible CSV's formula protection and Papa Parse quoting. Apply protection to every report field, including imported invalid email text. Keep the stored values unchanged.
- Disable the report button during a pending import and whenever there are no matching records, including initial, failed, empty, and zero-flagged states. The existing eligible export remains independently available based on eligibility.

### M8 — Export eligible contacts by loan interest and source

- Add a campaign selection that requires a named loan interest (**Bridge**, **Rental**, or **Construction**) and can narrow it to one acquisition source. A contact matches when it is eligible and satisfies both selected criteria. The default source option is **All sources**, which includes records with blank or missing source values.
- Use the optional, case-sensitive `source` header under the existing CSV header rules. Trim and compare source values case-insensitively. Offer one option per distinct nonblank normalized source among eligible contacts in the named loan segments. Use the first matching source spelling in input order for display. Offer **All sources** even when no source is available.
- Show the current selection count and a clear zero-match state. Reset the loan selection and source to their defaults for a new dataset. Disable segment export while reading, after a failed import, before a loan interest is picked, or when there are no matches.
- **Export segment CSV** downloads only the current selection, preserving source order and reusing the four-column eligible CSV format and formula protection. The standard **Export eligible CSV** still exports every eligible contact, and the original four segment counts continue to represent the whole eligible dataset.
- Use the bundled demo to exercise the optional `source` field. The 1,000-record sample remains the reference for filter and report counts and also demonstrates selection with **All sources** when the header is absent.

### M9 — Search and paginate validation issues

- Add a **Search flagged records** field. Trim the query, match it case-insensitively as a substring of the imported email or first name, and allow an exact match on the source record number. A blank or whitespace-only query applies no search restriction. A record must match both the active issue filter and the search query. Preserve source order, all issue labels, and one row per matching record.
- Paginate matching records in source order at 25 rows per page. Show **Previous**, **Next**, and the current page and visible row range when results span multiple pages. Disable navigation at the first and last pages. Hide pagination when one page is sufficient or there are no matches.
- Reset to page 1 when search or the issue filter changes. Reset search, issue selection, and page on a fresh CSV or demo load. Disable search and navigation during a pending import and after failure. Keep the existing initial, empty dataset, and zero-flagged states. A dataset with flags and no matching results shows a filter-and-search no-match message.
- The issue panel shows the full match count out of all flagged records. The validation report exports every matching flagged record across all pages and is disabled with zero matches. Search and pagination affect only the issue panel and validation report scope. Readiness, segment counts, and eligible exports use the full dataset.
