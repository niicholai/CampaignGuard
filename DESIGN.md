# CampaignGuard design specification

Use the [approved desktop mockup](design/dashboard-reference.png) as the visual reference for M3. It shows the dashboard after loading a synthetic dataset. Follow [PRD.md](PRD.md) for behavior and calculate all counts, issue labels, and bar lengths from the active dataset.

## Palette and typography

Define the palette as CSS custom properties. Use solid fills, restrained borders, and a consistent corner radius.

| CSS token | Color | Apply to |
| --- | --- | --- |
| `--color-canvas` | `#212A31` | Page background |
| `--color-panel` | `#2E3944` | Summary cards, issue table, and segment panel |
| `--color-action` | `#124E66` | Primary export button and chart fills |
| `--color-accent` | `#748D92` | Dividers, chart tracks, and secondary control outlines |
| `--color-text` | `#D3D9D4` | Primary text and control labels |

Use a locally available system sans-serif stack, with semibold headings and large, tabular summary numbers. Use the text color for body copy and issue labels. Keep normal text at a contrast ratio of at least 4.5:1. Use a clearly visible keyboard focus indicator and check contrast for controls, focus indicators, and chart fills against their adjacent colors. Adjust shades where needed while keeping the five base tokens.

## Desktop layout

1. Place the CampaignGuard wordmark in a slim masthead with a divider below it.
2. Put **Campaign readiness** and the current import status on the left of the header. Place **Load demo**, **Import CSV**, and **Export eligible CSV** on the right. Use outlined buttons for the first two and teal for export. Expose a clear disabled state when there are no eligible records.
3. Display four summary cards in this order: **Total records**, **Eligible records**, **Flagged records**, and **Readiness**. The readiness card shows the rounded percentage and a simple bar scaled from 0% to 100%.
4. Beneath the cards, give roughly two-thirds of the width to **Validation issues** and one-third to **Eligible segments**. In the issue table, use **Record**, **Email**, and **Issues** columns. Keep one row per affected record and let its issue labels wrap. Use text labels for every issue so color is optional for interpretation.
5. Show **Bridge**, **Rental**, **Construction**, and **Unsegmented** in that order, with a visible count for each. Scale each segment bar by its share of all eligible records, with zero-length bars when the eligible count is zero. End with the footer copy “Contact data is processed in this browser.”

## Responsive layout

- Let the actions wrap below the heading as space narrows. Keep all three controls reachable and preserve their order.
- Reflow the summary cards from four columns to two, then to one if the cards become cramped. Stack the segments below the issue table at narrow widths.
- Allow long email addresses and issue labels to wrap. If the table still needs more width, confine horizontal scrolling to the table region and make that region keyboard-scrollable. Keep the page free of horizontal overflow.

## States and accessibility

| State | What the dashboard shows |
| --- | --- |
| Initial | A short instruction to import a CSV or load the demo. Export is disabled. |
| Error | An actionable message next to the import controls. Previous results clear and export is disabled. |
| Empty dataset | Zero counts, `0%` readiness, and a message that the CSV contains no contact records. |
| Processed | Import status, metrics, issue details, segment counts, and export availability. If there are no flagged records, show “No validation issues found.” If there are no eligible records, explain why export is unavailable. |

Use semantic headings, buttons, and table headers. Give the file picker a visible label or accessible name and announce import status and errors to assistive technology. Keep the text value available for every indicator.

## M3 design check

- Compare the desktop dashboard with the reference using the demo data. Verify action order, card hierarchy, table layout, segment counts, and chart scales.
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
