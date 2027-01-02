# CampaignGuard retention decision

**Status:** Accepted for the portfolio release (M20). This record documents the
retention decision and verification; it does not add application persistence.

## Decision

Keep campaign workspaces, audiences, presets, policy settings, comparison
baselines, corrections, duplicate decisions, and review history in page memory
for the portfolio release. Keep the existing user-initiated CSV downloads
available. Defer workspace file export/import and browser storage until there is
a demonstrated need to reopen a workspace after reload.

The app ships no local-storage, session-storage, IndexedDB, cookie, backend, or
network persistence for workspace or contact data. Reloading or closing the page
clears all app-managed state.

## Data ownership and scope

| Data | Where it lives | Review history treatment |
| --- | --- | --- |
| Standalone validator import analysis, filters, search, page, segment selection, mapping preset, suppression list, rules, comparison baseline, corrections, and duplicate decisions | Page memory in the standalone context | No review history is created or changed by standalone activity. |
| Campaign metadata and workspace lists | Page memory in the workspace | Versioned metadata fields are name, objective, loan product, audience type, planned send date, and campaign tracking ID. Owner label, notes, and archive status are outside version history. |
| Campaign audience context: accepted import, mapping preset, suppression list, rules, comparison baseline, corrections, duplicate decisions, filters/search/page, segment selection | Page memory keyed by stable campaign ID | Aggregate evidence only enters history; raw recipient rows, raw CSV, suppression entries, correction values, and source mappings stay out of snapshots. |
| Campaign preflight: content subject/preview/body, allowed-host and required-UTM policy inputs, per-campaign suppression-list requirement, content check results, and audience/suppression gate results | Page memory keyed by stable campaign ID; gate results are derived from the campaign's current evaluated audience context | Not included in review snapshots; content, policy, requirement setting, and findings/gate state clear on reload. |
| Campaign HTML preview: pasted HTML source for the optional inert preview (`htmlPreview`) | Page memory keyed by stable campaign ID | Preview-only; excluded from preflight, review snapshots, approvals, and review-summary downloads, and never shared between campaigns; clears on reload with the campaign context. The guided sample starts with an empty preview and stays on its plain-text workflow. |
| Campaign version approvals: simulated approval records with reviewer label, timestamp, check outcomes, aggregate audience counts, and ruleset/suppression references | Page memory keyed by stable campaign ID; bound to immutable review version IDs | Contains no recipient rows, raw CSV, suppression entries, or correction values; approvals clear on reload together with workspace, audiences, and version history. |
| Guided sample campaign (`campaign-sample`): synthetic metadata, audience context, content draft/preflight, review history, approvals, and monotonic sample version/approval identity counters | Page memory keyed by the fixed sample campaign ID and session counters | Cleared by **Reset demo** without changing user-created campaigns (even with the same name) or the standalone validator; sample identity counters advance across reset within the page session and clear on reload. Repeated **Load sample campaign** reopens the existing sample without duplicates. |
| Review history and last accepted audience evidence | Page memory keyed by campaign ID | Immutable versions store copied review fields, import reference, effective audience revision, aggregate accepted/eligible/excluded counts, evaluated suppression version/state, evaluated ruleset version, and capture time. |
| Generated CSV downloads | User's browser download location, outside the app | Reload leaves saved files untouched. CampaignGuard does not manage or automatically re-import them. |

## Lifecycle behavior

- **Navigation:** Switching between the standalone validator and the campaign
  workspace, between campaigns, or into **Manage audience** keeps each context's
  accepted results, policies, presets, filters, review history, and pasted HTML
  preview source in page memory. Each view restores only its own context.
  Unfinished file reads, mapping/suppression previews, errors, and unsaved editor
  input are discarded on context switch. The HTML preview renders only from its
  campaign's stored source with allowlisted inert DOM nodes and makes no external
  resource requests.
- **Replaced import:** A successfully accepted replacement becomes the current
  audience context and records a new review version with its import reference,
  effective audience revision, and evaluated counts. The prior version remains
  as aggregate evidence but cannot reproduce the replaced recipient list.
- **Cancelled or rejected replacement:** Live results clear and downloads remain
  disabled, while the last accepted audience evidence stays separate in page
  memory. History is unchanged. A later meaningful metadata edit still
  references the last accepted audience evidence. Configuration changes made
  while live analysis is absent are labeled pending reevaluation until a
  successful import evaluates them under the new policy.
- **Archive/restore:** Archiving removes the campaign from active editing and
  makes its audience context inaccessible until restore. Restore reopens the
  same stable campaign ID, audience context, and review history. Archive status
  itself does not create a review version.
- **Duplicate:** Duplicating starts a new campaign ID and a new history with
  copied descriptive metadata, a blank tracking ID, and no audience.
- **Comparison baseline:** **Clear baseline** removes only that context's
  in-memory baseline. Captured baselines, like other session state, clear on
  reload.
- **Page reload:** Clears workspace metadata, active and archived campaigns,
  every campaign and standalone audience context, saved session mapping presets,
  suppression lists, corrections, duplicate decisions, comparison baselines,
  campaign content drafts and preflight findings, pasted campaign HTML preview
  sources, simulated version approvals, and all review history. It does not
  delete files the user already downloaded.

## Downloads versus app session data

Existing downloads are ordinary user-saved files:

- **Export eligible CSV** contains eligible recipient rows in the four-column
  export schema.
- **Export segment CSV** contains the selected segment's eligible recipient
  rows.
- **Download validation report** contains flagged rows with record number,
  email, and issues.
- **Download template** contains a synthetic header/example starter template.
- **Download review summary** contains an allowlisted JSON report for a recorded
  simulated approval: approval/campaign/version IDs, reviewer label marked
  unverified, approval timestamp, simulated labels, aggregate audience counts,
  ruleset and suppression references, and check IDs/scope/statuses. It excludes
  recipient rows, source filenames, suppression entries, correction values,
  email copy, destination URLs, content bodies, and free-text check evidence;
  the filename uses stable IDs.

Eligible and segment exports and validation reports can contain contact or review
data. The starter template contains synthetic data. The browser saves these files
separately from the app session, so reload leaves them untouched. CampaignGuard
does not track or delete them. Users can select a compatible saved CSV through
the normal import flow.

## Sensitive details outside snapshots

Review snapshots omit recipient rows, raw CSV, suppression entries, and
correction values, but session state and user-downloaded files can still contain
sensitive details. Imported filenames, free-text campaign metadata (such as
name, objective, tracking ID, owner label, and notes), exported CSVs, and the
in-memory contexts may contain personal or confidential information. Filenames
and campaign metadata should be treated as sensitive even when a version record
shows only aggregate counts.

## Trade-off comparison

| Approach | What survives reload | Benefits | Costs and risks | Recommendation |
| --- | --- | --- | --- | --- |
| Session-only page memory (current) | Nothing app-managed; user-downloaded CSVs remain outside the app | Minimal data footprint, no stored credentials or contact store, no migration or deletion surface, no network transfer | Workspace and history cannot be reopened after reload; users must repeat imports or rely on their own downloaded CSVs | **Recommended default for the portfolio release** |
| Explicitly downloaded versioned workspace file | Only what the user exports and later imports | User-controlled file location, portable between sessions, no implicit browser storage | File contains metadata/aggregate evidence and may contain sensitive names or free text; requires schema version checks, explicit import confirmation, validation, error recovery, and deletion guidance | Implement only after approved field allowlist and schema/import design |
| Opt-in browser storage | Selected data persists in the browser until cleared | Convenient reopening of workspaces on one browser profile | Adds retention, deletion, migration, schema, shared-device, and quota concerns; browser clearing is not guaranteed secure erasure | Implement only after approved retention policy, opt-in controls, and deletion/recovery design |

## Required before any future persistence

Any proposal for a workspace export/import file or browser storage must define:

1. An explicit field allowlist for every stored or exchanged field, including
   whether raw recipient data, suppression entries, or correction values would
   ever be included. Raw-recipient retention requires a separate decision.
2. A versioned schema contract and compatibility rules for older or newer
   workspace files.
3. Explicit user actions for saving/importing or opting in, plus visible
   deletion/reset controls for app-managed data.
4. A migration and error path for unsupported schemas, malformed files,
   partial/conflicting data, and failed writes.
5. Documentation of retention limits and user responsibilities, without claims
   of secure erasure, identity verification, or tamper-resistant history.

No Phase 3 approval, send, or results persistence is introduced by this
decision.
