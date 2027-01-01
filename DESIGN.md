# CampaignGuard design specification

**Approved direction — Charcoal Lime Constellation.** Use the [final sidebar mockup](design/theme-concepts/03-charcoal-lime-a-constellation-sidebar-matched.png) as the visual target for the next UI implementation. It shows a campaign audience after loading a synthetic dataset. The [M3 mockup](design/dashboard-reference.png) is a historical reference. Keep the [product requirements](PRD.md) and the current application behavior as the source for data, state, and workflows.

## Palette and typography

Use a near-black canvas with distinct, solid blue-charcoal surfaces. Give the sidebar and the campaign action bar the same background token. Keep lime and amber accents concentrated on actions and metrics. Keep surfaces crisp and flat, without haze, bloom, or luminous outlines. Use the following CSS color targets, normalized from the approved PNG. Tune foreground and border shades as needed for accessible contrast.

| CSS token | Color | Apply to |
| --- | --- | --- |
| `--color-canvas` | `#02080B` | Page and masthead background |
| `--color-shell` | `#0F1D24` | Shared fill for the campaign action bar and sidebar |
| `--color-panel` | `#142129` | Neutral summary cards and content panels |
| `--color-table-heading` | `#324656` | Table heading cells |
| `--color-row` / `--color-row-alt` | `#070F15` / `#0F1D24` | Alternating table rows |
| `--color-text` / `--color-text-muted` | `#F4F5F3` / `#AAB8C3` | Primary and secondary text |
| `--color-action` / `--color-on-action` | `#AAE331` / `#101702` | Lime primary actions and their dark labels |
| `--color-nav-selected` | `#293521` | Active sidebar row, with a lime marker and light label |
| `--color-nav-divider` | `#28343C` | Subtle inset separators between sidebar rows |
| `--color-flagged-bg` / `--color-flagged-accent` | `#452903` / `#FABD00` | Flagged card fill, amber count and icon |
| `--color-readiness-bg` / `--color-readiness-border` | `#1E2F0A` / `#4B7504` | Readiness card fill and subdued olive outline |
| `--color-progress` / `--color-progress-track` | `#A7E32E` / `#6D7073` | Readiness fill and track, with the track darkened slightly from the PNG for contrast |

Use the local system sans-serif stack, strong headings, large tabular metric values, and consistent modest corner radii. Keep normal text at a contrast ratio of at least 4.5:1. Check the contrast of meaningful control boundaries, focus indicators, and chart fills against adjacent colors. Sidebar dividers are decorative. Give keyboard focus its own visible treatment.

## Desktop layout

1. Place the shield and CampaignGuard wordmark in a slim masthead. Keep **Standalone validator** and **Campaign workspace** as the global view controls.
2. Below the masthead, place a full-width campaign action bar. In a campaign audience, put **Return to campaign details** and the campaign name at the left. In standalone mode, omit that campaign context. Keep **Load demo**, **Import CSV**, **Download template**, and **Export eligible CSV** in that order. Use outlined secondary buttons and a solid lime eligible export with a clear disabled state.
3. Below the action bar, use a left sidebar about 15% of the desktop workspace and a wider content column. The sidebar contains **Overview**, **Validation issues**, **Duplicate review**, **Rules & suppression**, **Segments**, and **Comparison**, in that order. Use the shared action bar fill, five inset 1 px horizontal dividers between rows, and a thin vertical boundary. Make the whole row interactive. Highlight the selected row with a dark olive fill, stronger label, and narrow lime leading marker. Show one active section at a time.
4. Put **Campaign readiness** and the live import status at the top of the content column. Place a sparse constellation of fine muted green connecting lines and small lime nodes at the right of the heading area. Keep the graphic decorative, local, and clear of text, controls, and data panels.
5. In **Overview**, place **Total records**, **Eligible records**, **Flagged records**, and **Readiness** in a four-card row. Give Flagged its amber count and icon on a warm dark surface. Give Readiness a white percentage, olive outline, and a lime bar scaled from 0% to 100%. Below the cards, show **Audience reconciliation** with an aligned **Primary disposition** and **Records** table, alternating dark rows, and a distinct header. Keep the existing live reconciliation summary, overlapping issue counts, and disposition guidance available. End the content column with “Contact data is processed in this browser.”

## Section contents and state

| Section | Existing content to place here |
| --- | --- |
| Overview | Metrics and audience reconciliation. Open here by default. |
| Validation issues | Record, Email, and Issues table with filters, search, report download, pagination, and row corrections. |
| Duplicate review | Duplicate groups, evidence, and decisions. |
| Rules & suppression | Ruleset selection and status, suppression import, preview, and evidence. |
| Segments | Eligible segment counts, selection controls, and segment CSV export. |
| Comparison | Baseline controls, audience differences, and ambiguity details. |

Reuse the same audience UI for standalone and campaign contexts. Keep import and mapping feedback reachable from any section. Preserve each existing workflow's availability rules and keep action availability and pending, empty, and error states synchronized with the active audience. Section changes are presentation state and must not reset audience data, filter/search state, or pending workflow state. Drive labels, counts, metrics, and chart fills from the current dataset and existing business rules. The mockup's example rows are illustrative.

In **Segments**, show **Bridge**, **Rental**, **Construction**, and **Unsegmented** in that order. Scale each bar by its share of all eligible records, with zero-length bars when the eligible count is zero.

## Responsive layout

- Let the action bar and campaign context wrap as space narrows. Keep all controls reachable and preserve their order.
- When the sidebar constrains the content, reflow section navigation into a full-width menu or stacked list above the active panel. Preserve all six labels, the active state, and keyboard access. Scale or hide the constellation if it interferes with legibility.
- Reflow the summary cards from four columns to two, then to one as needed.
- Allow long email addresses and issue labels to wrap. If the table still needs more width, confine horizontal scrolling to the table region and make that region keyboard-scrollable. Keep the page free of horizontal overflow.

## States and accessibility

| State | What the dashboard shows |
| --- | --- |
| Initial | A short instruction to import a CSV or load the demo. Export is disabled. |
| Error | An actionable message next to the import controls. Previous results clear and export is disabled. |
| Empty dataset | Zero counts, `0%` readiness, and a message that the CSV contains no contact records. |
| Processed | Import status, metrics, issue details, segment counts, and export availability. If there are no flagged records, show “No validation issues found.” If there are no eligible records, explain why export is unavailable. |

Use semantic headings, buttons, and table headers. Give the section navigation and active section accessible names and expose the selected state. If using tab semantics, implement the full keyboard interaction for a vertical tab list and its associated panels. Give the file picker a visible label or accessible name and announce import status and errors to assistive technology. Keep the text value available for every indicator. Hide the constellation from assistive technology.

## Constellation implementation checks

- Compare the processed campaign view with the approved PNG. Check the shared sidebar and action bar fill, active row, five quiet dividers, constellation placement, metric colors, and reconciliation table.
- Import `examples/campaignguard-synthetic-1000.csv`. Confirm 1,000 total, 800 eligible, 200 flagged, 80% readiness, and an eligible CSV with 800 data rows under the default policy.
- Visit all six sections in both audience modes. Check that filters, search, paging, corrections, duplicate decisions, rules, suppression, segment exports, and comparison remain reachable and behave as before. Verify campaign context and return paths.
- Exercise initial, failed import, recovery, empty, and zero-eligible states. Check keyboard navigation and focus, panel exposure, wrapping controls, and a narrow viewport with long table content.
- Run `npm test` and `npm run build`. Record the results and capture a synthetic-data screenshot of the implemented design.

## M3 design check

- Compare the historical M3 dashboard with the M3 reference using the demo data. Verify action order, card hierarchy, table layout, segment counts, and chart scales.
- Check the initial, error, empty, and successful states, including zero eligible records and zero flagged records.
- Check at a narrow mobile viewport and with a long synthetic email. Verify no page overflow, usable controls, readable issue labels, and keyboard access with visible focus.

## Portfolio demo controls

- In **Validation issues**, place a labeled native **Issue** select above the table. Show a result count such as “50 of 200 flagged records.” Place **Download validation report** beside the filter or on the next line when space is tight.
- Keep the issue panel and its criteria controls available when a filter or search returns zero matches. Replace the rows with “No flagged records match your filters or search.” Announce the updated match count through a polite status region.
- Below the existing counts in **Eligible segments**, add a **Campaign selection** area with labeled native selects for **Loan interest** and **Source**, a visible count, and **Export segment CSV**. Default the selects to **Select an interest** and **All sources**. Keep the existing full eligible export in the dashboard header.
- Use the existing panel palette, native keyboard behavior, and focus styles. Let controls wrap above the table scroll area. Use distinct, descriptive download labels and leave a visible explanation when a chosen campaign has zero matches.

## Validation search and pagination

- Place the labeled **Search flagged records** field beside the issue filter, with “Email, first name, or record number” as its input hint. Keep the search, filter, and report controls above the table scroll region and allow them to wrap on narrow screens.
- Below the table scroll region, place **Previous** and **Next** controls with a status such as “Page 2 of 8 · Showing 26–50 of 200 matches.” Use native buttons with clear disabled and keyboard focus states. Announce page changes through a polite status region.
- Keep the overall match count in the toolbar so users can distinguish the report scope from the visible page. Describe the report scope in the README demo steps.
