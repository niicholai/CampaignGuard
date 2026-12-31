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
