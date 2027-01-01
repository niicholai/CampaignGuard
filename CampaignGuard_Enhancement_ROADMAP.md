# CampaignGuard — Product and Development Roadmap

- **Document status** — Proposed consolidated roadmap
- **Document version** — 1.0
- **Date** — 2026-12-31
- **Product** — CampaignGuard
- **Repository** — https://github.com/niicholai/CampaignGuard
- **Public demo** — https://niicholai.github.io/CampaignGuard/

## 1. Purpose and product vision

Evolve CampaignGuard from a lightweight browser-based audience validation tool into a privacy-focused marketing operations, campaign quality assurance, and business intelligence platform.

CampaignGuard should help a marketing team answer five questions:

1. Who is eligible to receive this campaign, and why?
2. What needs fixing before a campaign can be approved?
3. Which exact campaign version was reviewed, and what changes require a fresh review?
4. What happened after the campaign, according to imported email and CRM data?
5. Where can the team improve its recurring processes, templates, and controls?

The target workflow is:

**Import → reconcile → resolve → preflight → approve → import results → measure → improve.**

CampaignGuard does not need to send email, replace a CRM, or become a full marketing automation platform to deliver this value.

### 1.1 Target users

| User | Core need |
|---|---|
| Marketing operations coordinator | Validate audiences, correct data, prepare campaigns and produce reports. |
| Campaign owner | Organize campaign details, content, audiences and approval status. |
| Reviewer or manager | Understand blockers, verify changes and record a review decision. |
| Business intelligence or operations analyst | Measure campaign outcomes, data quality and recurring process failures. |
| CRM administrator | Reconcile exports, understand schema differences, and investigate matching failures. |

### 1.2 Product principles

- **Explainability:** Every eligibility decision, finding, metric and approval must be traceable to inputs and rules.
- **Determinism:** Eligibility, validation, counts, reconciliation, attribution rules and approval decisions must not depend on an AI model.
- **Privacy by design:** Process sensitive contact data locally by default; disclose and control any persistence or external transfer.
- **Fail closed where appropriate:** Unknown consent, suppression conflicts, unresolved blockers and unavailable critical checks must not silently become eligible or approved.
- **Human control:** Users decide corrections, duplicate resolutions, exceptions and approvals. AI may suggest or summarize, never execute those decisions.
- **Operational simplicity:** Prefer the current stack, static hosting and synthetic fixtures until a real requirement justifies infrastructure.
- **Reproducibility:** Preserve source references, ruleset versions, import versions, metric definitions and review history.
- **Accessibility:** Make findings, charts and workflows usable through keyboard navigation, meaningful labels, accessible status text and adequate contrast.
- **Honest claims:** Passing a QA checklist does not certify legal compliance, deliverability, identity or the causal impact of marketing.

### 1.3 Explicit non-goals

Until a later, separately approved scope decision:

- Sending, scheduling or delivering marketing emails.
- Replacing Salesforce, an email service provider, or a production loan origination system.
- Using actual borrower details, production contact records, or private employer systems in the public demo.
- Building enterprise multi-user approval, authentication, permissions, server infrastructure or a central database solely for the portfolio.
- Making underwriting, credit eligibility, lending, pricing, or legal compliance decisions.
- Claiming that campaign engagement caused a loan application or funding.
- Automatic AI-generated changes to recipient data, approvals or external systems.
- Commercial SaaS billing, tenancy, integrations marketplace or full marketing automation.

## 2. Current baseline and preservation

The current project reportedly contains:

- Browser-local CSV import and validation.
- Missing or invalid email, duplicate email, missing first name and unconfirmed marketing consent detection.
- Campaign readiness counts and product-interest segmentation.
- Search by contact details or exact source record number, issue filtering, pagination and matching-record counts.
- Validation-report export across all matching pages.
- Full eligible-audience export and targeted audience export by loan interest and acquisition source.
- CSV spreadsheet formula safeguards.
- Synthetic demo and 1,000-record fixture: 800 eligible, 200 flagged, 80% readiness; reported duplicate filter of 50 records and Bridge export of 360.
- README and progress log, automated tests and GitHub Pages deployment.
- Last reported release: commit `9cd33ca`, 45 passing tests and successful build/deployment.

These details are based on the project owner's prior summary, not a fresh repository audit. Codex must inspect the actual current repository, test suite and deployment configuration before treating them as current facts.

### 2.1 Phase 0 — Preserve and establish baseline

**Objective:** Protect the working demo and establish reliable regression evidence before feature development.

- Inspect the repository, README, progress log, package scripts, dependencies, existing architecture, fixtures, tests, CI and GitHub Pages workflow.
- Record the current commit, existing features, known issues, baseline test count and build result.
- Identify and respect any existing `AGENTS.md`, coding conventions and milestone workflow.
- Propose a release tag for the known-good version; use existing version conventions if present. Do not assume the current release is formally v1.0.
- Create or propose a development branch distinct from the branch that serves the public demo. Verify the deployment trigger before changing anything.
- Preserve existing fixtures, regression coverage, public URLs and documented demonstration behavior.
- Establish explicit acceptance gates, milestone-sized changes, and independent review before merge or deployment.
- Document any baseline discrepancy; do not silently rewrite historical results.

**Acceptance criteria**

- Existing test suite and production build pass, or baseline failure is documented and addressed separately.
- Reported demo behavior is verified with the current fixtures or the mismatch is documented.
- Development changes cannot accidentally replace the stable public demo.
- No repository changes, tags, pushes or deployments are made without the project owner's authorization.

## 3. Release plan

Release labels below are proposed logical milestones. Codex should map them to the repository's existing versioning convention after inspection. Each release must be useful independently, and feature work should be broken into reviewable milestones.

| Phase | Suggested release | Focus | Dependencies |
|---|---|---|---|
| 0 | Baseline | Preserve stable demo, audit, regression baseline | Current repository |
| 1 | v1.1 | Data foundation and audience quality | Phase 0 |
| 2 | v1.2 | Campaign workspaces and versioning | Phase 1 contracts |
| 3 | v1.3 | Preflight, issue resolution and version-specific approvals | Phases 1–2 |
| 4 | v1.4 | Campaign performance and lending funnel BI | Stable campaign IDs and import contracts |
| 5 | v1.5 | Operational BI and campaign comparison | Review history and results |
| 6 | v1.6 | Optional AI-assisted review and analysis | Structured findings and metrics |
| 7 | v2.0 candidate | Read-only CRM sandbox integration | Stable schemas, privacy and security review |

Phase numbers are sequencing guidance, not commitments to calendar dates or exact semver increments. Prioritize a complete demo workflow over breadth. Do not delay a valuable release to add optional stretch features.

## 4. Phase 1 — Data foundation and audience quality

**Goal:** Move from simply flagging contacts to explaining every eligibility decision and enabling controlled remediation.

### 4.1 CSV import, schema and field mapping (P0)

- Add a preview and column-mapping screen; map arbitrary external headers to canonical fields.
- Support required/optional fields, clear missing-field feedback, explicit unmapped fields and ambiguous/duplicate-header handling.
- Introduce stable contact identifiers where provided, without inventing real CRM identities for missing IDs.
- Keep original source row number, source value, normalized value, import ID and schema version.
- Provide reusable mapping presets, including a synthetic CRM-style preset, with explicit compatibility checks before reuse.
- Support existing CSV schema and demo behavior as a backwards-compatible path.
- Handle quoted values, commas, embedded line breaks, Unicode, BOM, blank rows, invalid encodings and malformed data with clear feedback. Do not silently discard malformed rows.
- Provide synthetic sample datasets and a downloadable template.

**Candidate canonical fields:** `contact_id`, `email`, `first_name`, `last_name` (optional), `product_interest`, `audience_type`, `acquisition_source`, `marketing_consent` and optional consent evidence metadata. Actual required fields must be documented per ruleset.

**Acceptance criteria**

- A CSV with alternate header names can be mapped and processed without manually editing the file.
- Mapping errors are visible and prevent validation from being represented as successful.
- Original source references remain traceable after normalization, filtering and export.
- Existing fixtures produce their expected results under the existing policy.
- Reusing a mapping against a modified schema prompts review rather than silently mapping the wrong fields.

### 4.2 Audience reconciliation and issue classification (P0)

Each record must have exactly one primary disposition; it may have multiple secondary flags. Maintain a distinct issue distribution and disposition distribution so overlapping issues cannot inflate exclusion counts.

Candidate dispositions:

- Eligible.
- Suppressed.
- Duplicate.
- Invalid or missing required contact data.
- Consent not confirmed / conflicting.
- Outside selected segment.
- Needs review (ambiguous records).
- Unprocessable import row, if retained in the reconciliation.

Define a documented, deterministic precedence policy. A suggested starting policy is suppression first, then unresolved ambiguity/consent, invalid required data, duplicate, outside segment, eligible. Exact precedence and duplicate handling must be validated against existing behavior and approved before change. Secondary flags remain visible regardless of primary disposition.

Example (illustrative, not a target or the existing fixture):

| Primary disposition | Rows |
|---|---:|
| Imported | 1,000 |
| Suppressed | 35 |
| Duplicate | 20 |
| Invalid or missing email | 15 |
| Outside selected segment | 10 |
| Eligible | 920 |

In this example, other disposition buckets contain zero rows. The invariant is that all imported data rows are accounted for once; define separately how headers, blank rows and unprocessable physical rows are handled.

- Show product, audience and source breakdowns.
- Preserve filtered issue reports and full/targeted eligible exports.
- Support import comparisons for repeated audiences: added, removed, newly suppressed, changed and unmatched/ambiguous.
- Do not present a formatting-valid email as verified deliverable.
- Label readiness as eligibility under a particular configured ruleset, not universal send readiness.

**Acceptance criteria**

- Imported data row totals equal the sum of exclusive dispositions.
- A record with multiple flags can be found under all relevant issue filters but is excluded only once in disposition totals.
- Exports are generated from the same eligibility engine that powers counts.
- A suppressed or unresolved consent-conflict record never appears in an eligible export.
- Comparison identifies changes through documented stable IDs or a clearly labeled fallback, not invented identity matches.

### 4.3 Suppression lists (P0)

- Import a separate CSV of suppressed addresses or contact IDs.
- Support explicitly documented reasons such as unsubscribe, prior hard bounce, internal exclusion, do-not-contact, test/employee account.
- Include suppression list version, source metadata, import preview, matched/unmatched counts and explicit matching rules.
- Normalize for comparison consistently without relying on unsupported provider-specific address equivalence.
- Use conservative conflict handling; suppression takes priority over positive eligibility flags.
- Show suppression evidence and reason in reports without exposing raw data unnecessarily.
- Distinguish a missing suppression list from an empty imported list; enforce the configured preflight policy.

**Acceptance criteria**

- A recipient present in the suppression list cannot enter any full or segmented eligible export.
- Suppression matching is reproducible for the documented normalization policy.
- An address or contact ID with conflicting data is surfaced for review.
- Reimporting suppression data updates eligibility, findings and any affected approval version.

### 4.4 Controlled data remediation (P1)

- Normalize safe whitespace/case where appropriate, preserving original values.
- Allow manual correction of missing or malformed information with an explicit proposed change.
- Group potential duplicates for side-by-side review, including original record numbers and relevant conflicting fields.
- Permit retaining, excluding or resolving a duplicate under the documented policy; do not merge different contact IDs merely because email addresses match.
- Do not allow corrections or duplicate selection to bypass suppression or turn unknown consent into confirmed consent without supported evidence and appropriate authorization.
- Revalidate immediately after changes; show before/after counts and resolved/new/unchanged findings.
- Provide a change log and undo/reset for locally edited values where feasible.
- Export eligible records and cleanup reports with clear original-versus-updated references.

**Acceptance criteria**

- A reviewer can repair an invalid field and see the updated disposition.
- Duplicate resolution is explicit and does not silently create a new record combining conflicting data.
- Original data remains traceable after corrections.
- Consent or suppression safeguards remain enforced after corrections.
- Before/after readiness metrics use the same input population and ruleset, or clearly disclose changed inputs/policies.

### 4.5 Configurable validation rules (P1)

- Separate rule definition from execution and presentation.
- Give every rule a stable ID, description, severity, applicability and version.
- Support configuration for legitimate campaign-specific requirements (e.g., require first name, product or acquisition source).
- Define mandatory risk controls that cannot be bypassed by a casual UI switch; use explicit authorized policy decisions for exceptions, if any.
- Preserve the effective ruleset per audience and campaign review.
- Distinguish passed, failed, not checked and not applicable outcomes.

**Acceptance criteria**

- The same input and ruleset produce identical results.
- Changing a rule produces a new effective ruleset version and triggers revalidation.
- Unavailable critical checks cannot appear as passed.
- Existing validation behavior has regression coverage.

## 5. Phase 2 — Campaign workspace and versioning

**Goal:** Organize audience quality, QA, approval and results around a stable campaign identity.

### 5.1 Campaign management (P0)

- Create, open, duplicate, archive/delete and optionally export/import a local campaign workspace.
- Store campaign name, stable campaign ID, owner label, objective, loan product, audience type, planned send date, campaign tracking ID and optional notes.
- Sample products: DSCR rental, fix-and-flip/bridge, ground-up construction. Sample audiences: investors and mortgage brokers. These are synthetic demonstration categories, not claims about any employer's internal terminology.
- Show audience import, eligible counts, outstanding blockers, approval state and results availability in a campaign overview.
- Present clear navigation between overview, audience, preflight/review, performance and operational BI as those modules become available.
- Preserve the existing single-use validation workflow for users who only need a CSV cleanup utility; avoid forcing unnecessary campaign setup.

### 5.2 Campaign version model (P0)

- Store an immutable review snapshot or an equivalent reproducible local representation of campaign content, candidate audience/import version, suppression version and ruleset.
- Give each reviewable version a stable version ID and timestamp.
- Show differences between versions: metadata relevant to review, content, audience changes and ruleset changes.
- Treat meaningful changes as creating a new reviewable version; define which purely cosmetic metadata edits do not invalidate an approval.
- Keep approval history associated with its reviewed version.
- Separate review status from results availability: an import of results is not proof that an email was sent, and an approval is not a send event.

Suggested review states: **Draft → Needs review → Approved**; a change to approved evidence produces **Needs review** for the new version. Results availability is an independent state such as Not imported / Imported / Partial / Invalid.

**Acceptance criteria**

- A reviewer can open a campaign and identify the reviewed version, audience count, blockers and results status.
- Editing review-relevant content or audience produces a new version and preserves prior evidence.
- The system never labels an unapproved modified version as approved.
- Workspace export/import retains supported version history and validates schema compatibility.

### 5.3 Persistence and retention decision (P0 design, implementation as needed)

- Default transient contact processing remains available.
- Evaluate explicit opt-in local workspace persistence (e.g., IndexedDB), using only the minimum data required for the defined functionality.
- Prefer aggregate/sanitized history for the public demo; disclose whether version snapshots or reports hold raw contact records.
- Provide a clear storage and retention explanation, reset/delete workspace, clear all local data and export/import controls.
- Do not claim browser storage is encrypted, authenticated, tamper-resistant or enterprise audit evidence.
- If an immutable local snapshot would require retaining sensitive recipient data, explain the trade-off and obtain a design decision before implementing it.
- Do not introduce a backend or authentication until collaboration/central storage is a validated requirement.

**Acceptance criteria**

- Users can distinguish transient data from intentionally persisted data.
- Delete/reset removes the applicable workspace records and associated locally retained data as specified.
- Reload behavior, isolation between demo and real import workflows, and recovery from incomplete/malformed stored data are tested.

## 6. Phase 3 — Campaign preflight and version-specific review

**Goal:** Make campaign readiness a reproducible workflow, separate from the contact-only eligibility score.

### 6.1 Content QA and preview (P0)

Accept subject line, preview text and email content (plain text or safely imported HTML). Define link extraction behavior and optional synthetic recipient preview profiles.

| Check | Example finding | Default treatment (configurable per supported policy) |
|---|---|---|
| Audience eligible | No eligible contacts or unresolved critical audience failure | Block |
| Merge fields | Missing first name without defined fallback | Block until corrected or authorized fallback |
| Required content | Missing subject or required preview/footer element | Block or warn under documented rule |
| Link destinations | Malformed URL, staging host or unapproved domain | Block or warn under configured policy |
| UTM tracking | Primary CTA missing a required tag or mismatched campaign ID | Block or warn under reporting policy |
| Suppression | Required suppression data missing or conflict unresolved | Block |
| Audience drift | Audience changed since reviewed version | Require new review |
| Product/copy mismatch | Rental CTA in fix-and-flip campaign or potentially unapproved claim | Human review |
| Unsubscribe/footer | Required placeholder or configured footer absent | Block under configured checklist; not a compliance certification |
| Test artifacts | Placeholder copy or known test markers remain | Warn or block under documented policy |

- Findings include rule ID, severity, evidence, affected location/row count, actionable remediation and check status.
- Use rule-based checks where feasible; do not infer whether loan claims are legally acceptable.
- Provide content previews using synthetic recipient profiles: complete data, missing first name, long name and appropriate edge cases.
- Sanitize any HTML preview and prevent execution of scripts, external trackers or unsafe embedded content. Prefer inert rendering and avoid automatic network requests.
- URL syntax/domain checks are not live link availability verification. Label unsupported or skipped checks as not checked; if optional live checking is later proposed, evaluate browser CORS, privacy and SSRF risks first.
- After edits, rerun and distinguish resolved, new and unchanged findings.

**Acceptance criteria**

- A deliberately broken synthetic campaign fails the intended rule; a reproducible correction resolves that rule.
- Missing data, skipped checks and invalid inputs are not represented as passed.
- Preview cannot execute imported scripts or trigger unauthorized external requests.
- Merge fallbacks, tracking mismatches and audience drift have deterministic regression tests.
- A user can understand what to fix without consulting a separate spreadsheet.

### 6.2 Versioned approval and review history (P0)

- Record simulated/local reviewer identity, timestamp, campaign ID/version, audience summary, effective ruleset and check results.
- Prevent approval with unresolved blocking checks, including critical checks that could not run.
- For warnings eligible for acceptance under the documented policy, require a rationale and retain it in the approval record.
- Invalidate current approval when review-relevant content, audience, suppression data or ruleset changes; retain older approval records.
- Display a timeline: import → findings → corrections → rerun → review → approval → results import.
- Export a privacy-aware review summary with counts, findings, warning disposition, version IDs and limitations; exclude raw recipient rows by default.
- Clearly label demo/local identities and history as simulated and not tamper-resistant.

**Acceptance criteria**

- Approve version 2, modify a destination URL, and verify version 3 needs a new review while version 2's approval remains visible.
- An unavailable or failed mandatory check prevents approval.
- Accepted warnings require a rationale and remain traceable.
- No state transition implies an email was sent or legally approved.
- Review report agrees with the reviewed version, not the current edited workspace.

### 6.3 Portfolio release gate (after Phase 3)

Deliver one complete no-login walkthrough: **load synthetic campaign → reconcile → flag → fix → rerun → approve → change → demonstrate stale approval**.

Retain a simple validation-only demo and current public link. Publish only after the project owner reviews the release.

## 7. Phase 4 — Campaign performance and lending funnel BI

**Goal:** Connect synthetic email results and CRM outcomes through traceable import and matching rules, without claiming causation.

### 7.1 Result imports and data lineage (P0)

- Import email recipient/event data separately from CRM applications and optional funded-loan outcomes.
- Maintain import ID, source file metadata, import time, source record identifier and schema version.
- Validate campaign identity, contact IDs, event types, event IDs, timestamps/time zone, outcome data and required keys.
- Deduplicate events by stable source event ID or a documented fallback; flag collisions rather than silently guessing.
- Match outcomes using explicit identifiers (e.g., contact ID plus campaign tracking ID, or documented contact/campaign/time rule).
- Surface unmatched, ambiguous, invalid and overlapping matches; show coverage and denominator assumptions.
- Retain observation window, cohort cutoff, data-as-of date and whether the outcome window is open or complete.
- Enable filtering by campaign, date, loan product, audience type and acquisition source as supported by data.
- Keep imported results separate from reviewed audience approval state.

**Acceptance criteria**

- Each metric can be traced back to source import, matching rule and relevant source identifiers.
- Reimporting the same events under the documented strategy does not double-count results.
- Missing outcome data is shown as unavailable, not zero.
- Ambiguous or unmatched records appear in an explicit exception view.
- Comparisons use the same metric definitions and observation windows or disclose differences.

### 7.2 Metric contracts (P0)

Record definitions in a data dictionary and make them visible in UI/report drill-downs. Treat event counts, distinct people, distinct applications and distinct loans as separate grains.

| Metric | Proposed definition |
|---|---|
| Eligible audience | Distinct eligible campaign recipients under reviewed audience policy; report row count separately where needed. |
| Delivered recipients | Distinct campaign recipients with a delivery event in the imported data. |
| Unique tracked clickers | Distinct delivered recipients with at least one tracked click in scope. |
| Tracked click rate | Unique tracked clickers / delivered recipients. |
| Matched applications | Distinct submitted application IDs matched under the displayed rule and window. |
| Matched application submitters | Distinct delivered recipients with at least one qualifying matched submitted application. |
| Application submitter rate | Matched application submitters / delivered recipients. |
| Matched funded loans | Distinct funded loan IDs tied to qualifying matched applications, when data is available. |
| Matched funded borrowers (optional) | Distinct recipients with a qualifying funded loan, if identifiers and evidence support it. |
| Funded borrower rate (optional) | Matched funded borrowers / delivered recipients, with matching/window caveats. |
| Match coverage | Explicitly defined matched/eligible source-record population, shown with numerator and denominator. |
| Readiness | Eligible rows / imported relevant rows, under the selected validation policy. |

- Zero denominator: show N/A, not misleading 0%.
- Distinguish known zero outcomes from missing files, partial data and open observation windows.
- Example match rule (synthetic, configurable by design): contact clicked a campaign before submitting an application within 30 days, with explicitly recorded timestamps and IDs. This is a matching convention, not a causal model.
- If an application qualifies for multiple campaigns, expose overlap; never sum campaign totals as unique outcomes across campaigns unless an explicitly documented deduplication method is used.
- Treat click tracking as observed evidence, not a complete measure of all customer engagement; consider automated/bot activity limitations when interpreting results.
- ROI/profit metrics are deferred until reliable cost and financial outcome data, definitions and permissions are available; do not equate loan value with revenue or profit.

**Acceptance criteria**

- Two clicks by one delivered recipient count as one unique tracked clicker.
- Two distinct applications submitted by one matched recipient count as two applications but one submitter.
- A missing funding export displays unavailable, whereas a complete export showing no qualifying records displays zero.
- Zero denominators return N/A without crashing.
- Overlap, late events, time-window boundary conditions, duplicate events and conflicting IDs are tested.

### 7.3 Performance dashboard and funnel (P0)

- Display imported audience, delivered recipients, unique tracked clickers, matched application submitters, matched applications and optional funded outcomes.
- Display counts and rates with explicit denominators; do not imply a nested funnel where a stage does not require membership in the previous stage.
- If a funnel requires click-before-application matching, label that explicitly; otherwise show delivery, engagement and outcomes as related but non-nested measures.
- Drill from aggregate metrics to definition, numerator, denominator, import sources, matching evidence and exceptions.
- Include synthetic email event and CRM outcome fixtures with deliberate duplicates and ambiguous/unmatched examples.
- Provide aggregate report export without raw contact data by default.

**Acceptance criteria**

- A reviewer can trace displayed metrics and reproduce the counts.
- Empty, partial, ambiguous and unavailable data conditions render clearly.
- A synthetic campaign tells a coherent story from audience QA to imported results.
- Existing validation and approval flows remain unaffected by results-import failures.

## 8. Phase 5 — Campaign comparison and operational BI

**Goal:** Move from reporting on single campaigns to actionable cross-campaign and process insight.

### 8.1 Campaign comparison (P0)

- Compare campaigns with consistent definitions, matching rules, cohorts and observation windows.
- Show counts alongside rates, audience sizes, product/audience differences, data completeness and match coverage.
- Provide side-by-side metrics and comparison/difference views with accessible labels and a drill-down to supporting records/aggregates.
- Disclose open vs. complete cohorts and incomparable definitions; do not rank them as directly comparable by default.
- Treat comparisons as investigative prompts, not causal attribution or proof that one offer or subject line is superior.
- Optionally support saved reporting views or filters after the base comparison workflow is stable.

Demo scenario: A bridge/fix-and-flip campaign earns more tracked clicks, but a DSCR rental campaign has more matched application submitters. Verify whether cohort maturity, audience mix or match coverage contributes to the difference.

**Acceptance criteria**

- Users can compare two synthetic campaigns with equivalent observation windows.
- Small sample counts and different denominators are visible.
- A metric definition or observation window mismatch is clearly identified.
- The comparison can drill down to its underlying numerator/denominator and matching exceptions.

### 8.2 Operational BI and process improvement (P0)

- Track recurring preflight findings by stable rule ID, campaign, template, product and campaign type.
- Count distinct campaigns affected as well as finding occurrences/check runs; avoid inflating scope through repeated reruns of the same issue.
- Track primary audience exclusion reasons and overlap in secondary flags separately.
- Track approval turnaround using a documented start/end event pair and elapsed-time definition; distinguish approvals from incomplete/canceled reviews.
- Track review invalidations, rework cycles and recurring template defects.
- Compare before/after data quality and process changes using consistent rules and cohort definitions.
- Allow drill-down to the campaigns supporting each metric.
- Present hypotheses and recommended investigations based on observable evidence, not causal certainty.

Demo scenario: Six of ten campaigns have missing tracking parameters and five share one template. Investigate and correct the template rather than repeatedly correcting individual campaigns; monitor subsequent review findings.

**Acceptance criteria**

- Rechecking the same failing campaign ten times does not count as ten distinct affected campaigns.
- Template, rule and campaign metrics are traceable to historical review evidence.
- Approval duration excludes or labels incomplete workflows rather than inventing end timestamps.
- A user can identify one recurring process problem and inspect the supporting campaigns.
- Before/after comparisons disclose differing rulesets, and only use compatible populations for claimed improvement.

### 8.3 Reporting experience (P1)

- Dashboard cards with accessible counts, rates and definitions.
- Filters by date, campaign, product, audience, acquisition source and template where available.
- Saved views, aggregate CSV export and a readable campaign summary.
- Separate operational data quality metrics from marketing performance.
- Data dictionary, import quality indicators and data freshness information.
- Charts have text/table equivalents and are not dependent on color alone.

## 9. Phase 6 — Optional AI-assisted review and analysis

**Goal:** Apply AI to explanation and communication, without delegating deterministic decisions or exposing sensitive recipient data by default.

### 9.1 AI review notes (P0)

- Generate an editable handoff draft from structured campaign metadata, findings, aggregate counts, version differences and metric definitions.
- Summarize what changed, blockers, warnings, resolved issues, readiness and missing data.
- Link claims to specific finding IDs, count references, import IDs or metric definitions.
- Do not invent explanations, fabricate performance, infer legal compliance or claim campaign causation.
- AI cannot approve a campaign, edit an audience, change validation rules or trigger external actions.
- Show preview and request user confirmation before any external model call; disclose provider and data sent.
- Keep the demo usable without an API key through a deterministic summary or clearly labeled sample AI note.

### 9.2 AI analyst and mapping suggestions (P1)

- Suggest likely mappings from column headers and safe schema metadata; require confirmation and deterministic validation.
- Draft management summaries and identify patterns in aggregate BI results.
- Suggest potential remediation or recurring process investigations with evidence links and uncertainty.
- Treat imported data and text as untrusted input; it must not act as instructions to an AI or tools.
- Use an optional provider abstraction if needed. Choose providers based on actual project requirements, cost and privacy policy; no hardcoded dependency on one model.

### 9.3 AI safeguards (P0)

- Default AI payload excludes recipient rows, borrower details, raw email addresses, IDs that identify real people and other sensitive data. Sending any additional data is a separate explicit product decision.
- Do not persist or publish API keys; do not bundle private keys in frontend code. For static hosting, design a safe optional user-provided credential workflow or defer live calls until architecture supports them.
- Explain that external provider calls are not browser-local processing.
- Keep calculations, approval transitions, eligibility and rule execution unchanged if AI is disabled, unavailable or incorrect.
- Handle timeouts, invalid responses, hallucinated citations and provider errors gracefully. AI drafts require human verification.

**Acceptance criteria**

- With AI disabled, all eligibility outcomes, QA results, approval states and metrics are identical.
- A sample/deterministic summary clearly distinguishes itself from live AI output.
- External requests are opt-in and payloads are tested for sensitive data exclusion.
- AI cannot change approval, data or eligibility through its response.
- Missing source data is acknowledged, and generated claims can be checked against structured evidence.

## 10. Phase 7 — Salesforce/CRM sandbox integration

**Goal:** Extend compatibility into a genuine read-only learning integration only after the CSV workflow demonstrates a business requirement.

1. Inspect representative, authorized CRM export structures; keep examples synthetic.
2. Support Salesforce-oriented import/mapping presets and document how to use exports.
3. Use an authorized Salesforce Developer Edition or sandbox with synthetic records and least-privilege access.
4. Design read-only import/synchronization with clearly documented source object and field mappings, identifiers, timestamps, pagination and error handling.
5. Evaluate OAuth/token handling, scopes, CORS, rate limits, secrets, storage and data retention before implementing a connection.
6. Make the integration optional; CSV import and the public demo must continue working without credentials.
7. Treat production access, external sync/write-back, modifications, email platform connections and multi-user permissions as separately scoped future work with approval, audit and security requirements.

**Acceptance criteria**

- No production CRM credentials, actual customer data or privileged tokens appear in code, logs, fixtures or demo.
- Authorized sandbox reads are explicitly initiated and limited to the intended scope.
- Read-only import reconciles with the equivalent synthetic CSV fixture as appropriate.
- Token expiry, pagination, unavailable API and partial results fail visibly and do not fabricate data.
- No CRM write-back or email sending occurs in this release.

## 11. Cross-cutting architecture and data contracts

### 11.1 Domain model (conceptual, not a prescribed technology stack)

Confirm existing architecture before implementing. Use stable IDs and explicit grain.

| Entity | Grain / purpose |
|---|---|
| Campaign | One campaign identity and metadata. |
| Campaign version | One reviewable snapshot of content, audience, suppression and ruleset references. |
| Import | One source file or import batch, with type, schema, source metadata, timestamp and status. |
| Source record | One source data row/event, with row/reference ID and raw/normalized fields as allowed. |
| Contact / recipient | Identity within defined source rules; separate from source row and delivery event. |
| Suppression import / record | One versioned list and matching exclusion records. |
| Disposition | One mutually exclusive primary eligibility decision per imported data row/version. |
| Finding | One rule result/issue with severity, evidence, scope and version. |
| Ruleset | Versioned effective rule policy. |
| Audience selection | Segment definition plus eligible population/export context. |
| Remediation record | Human-authorized change to data or duplicate decision, with source references. |
| Review / approval | Specific version, reviewer label, time, findings and accepted warning rationale. |
| Email event | One event with stable source identifier, campaign/recipient references, type and timestamp. |
| Application | One submitted application ID and source/outcome metadata. |
| Funded outcome | One distinct loan/outcome ID tied to application where supported. |
| Outcome match | Evidence-backed association under an explicit matching rule and window. |
| Template | Reusable campaign configuration/content reference if implemented. |
| Metric definition | Versioned calculation, grain, filters, denominator, data requirements and limitations. |

### 11.2 Architecture constraints

- Retain the existing language/framework/build stack unless inspection identifies a justified need to change it.
- Separate parsing/normalization, domain rules, application state, persistence, reporting/metric calculations, AI integration and UI.
- Avoid duplicating eligibility logic between counters, filters, segmentation and export.
- Use explicit input/output data contracts at import, validation, approval and analytics boundaries.
- Version data schemas and persisted workspace format; document migrations or incompatibilities and test older supported files.
- Preserve original imports or sufficient traceable evidence under the approved retention policy; do not promise permanent history when users intentionally delete data.
- Prevent changes in one campaign workspace from leaking into another.
- Keep public demo fixtures synthetic, isolated, reproducible, and clearly labeled.

### 11.3 Data handling and security

- Preserve existing CSV formula protection for all untrusted cell exports; test dangerous prefixes, leading whitespace/control characters, quoting and legitimate values according to the documented export policy.
- Treat all imported CSV, HTML, URLs, names, descriptions and model responses as untrusted.
- Validate input sizes, headers, types, timestamps, parsing errors and file assumptions; do not trust file extensions alone.
- Render text safely; sanitize HTML previews; avoid unexpected remote resources and executable imports.
- Prefer no network requests for contact validation. Any external traffic requires a clear feature reason and consent where appropriate.
- Avoid storing secrets and real recipient data in GitHub, telemetry, fixtures, screenshots or default reports.
- Provide explicit local data deletion controls and document privacy trade-offs.
- Review dependencies, supply-chain risks and CI behavior; avoid new dependencies without justification.
- Document limitations of local approvals, local history and browser storage.

### 11.4 Performance and accessibility

- Benchmark the existing 1,000-record fixture and synthetic 10,000- and 100,000-record datasets.
- Record hardware/browser assumptions, import/validation/export times and UI responsiveness; establish pass thresholds after baseline measurement, not arbitrary untested guarantees.
- Preserve current pagination and filtering usability for large flagged lists.
- Consider incremental processing or Web Workers only if profiling demonstrates a need; verify cancellation/error recovery if introduced.
- Support keyboard navigation, semantic labels, focus management, status announcements, contrast, readable tables and non-color indicators.
- Validate responsive layout at representative desktop and smaller viewport sizes; avoid unnecessary interface complexity.

## 12. Test strategy and acceptance gates

### 12.1 Core regression and verification matrix

| Area | Required scenarios |
|---|---|
| CSV parsing | Quoted values, embedded delimiters/newlines, malformed headers, missing data, Unicode, source row references. |
| Mapping | Alternate headers, missing required fields, preset mismatch, backwards compatibility. |
| Eligibility | Duplicate emails with case/whitespace, unknown consent, suppression conflicts, multiple exclusion reasons, one primary disposition per row. |
| Reports | Full eligible export, filtered issue report across all pages, segment counts, source named like a UI option, CSV formula protection. |
| Remediation | Original preservation, manual correction, duplicate resolution, revalidation, no consent/suppression bypass. |
| Workspace | Version history, reload/restore, schema compatibility, delete/reset, campaign isolation. |
| Preflight | Merge fallbacks, unapproved domains, missing tracking tags, unavailable check, dangerous imported HTML, synthetic preview. |
| Approval | Blocker prevents approval, accepted-warning rationale, modified content/audience/ruleset invalidate current approval, history preserved. |
| Results | Duplicate events, distinct recipients vs. applications, time window boundaries, missing funding data, unmatched and ambiguous IDs. |
| BI | Zero denominator, different cohort windows, counts beside rates, overlap between campaigns, repeated reruns do not inflate distinct campaigns. |
| AI | Disabled parity, deterministic fallback, minimal payload, malformed response, no mutations or approval side effects. |
| CRM | Sandbox read-only behavior, expired credentials, pagination, partial failure, no production data. |
| UI | Browser smoke checks, keyboard/accessibility coverage, responsive layout, error and empty states. |

### 12.2 Definition of done for each milestone

- Scope and acceptance criteria approved before implementation.
- Unit tests for domain rules and edge cases; integration tests for data flows; browser/end-to-end checks for critical workflows where feasible.
- Regression suite and production build pass, with actual results recorded.
- Security/privacy implications reviewed; sensitive data and unsafe exports handled.
- Manual checks demonstrate the new functionality with synthetic data.
- README, roadmap/progress log, user documentation and changelog updated as applicable.
- Independent review conducted; substantive findings fixed and retested.
- Release evidence includes implementation commit, test results, known limitations and demonstration steps.
- No deployment until release gate and project owner approval.
- If blocked, report the blocker and trade-off rather than silently reducing scope or marking untested work complete.

## 13. Demo, documentation and release strategy

### 13.1 Public demonstration

- Keep the original validation demonstration available.
- Add explicit **Load sample campaign** and **Reset demo** controls.
- Provide a broken synthetic campaign and a clean version; allow an interactive fix and demonstrate approval invalidation after a meaningful change.
- Include separately downloadable synthetic audience, suppression, event and CRM outcome fixtures.
- Demonstrate unmatched outcomes, multiple clicks, one contact with two applications, overlapping matches, and a missing funding file.
- Show a campaign comparison and recurring operational issue that can be traced to supporting data.
- Keep demo access account-free and credential-free, with no actual emails sent.
- Clearly mark simulated identities, histories, marketing categories and outcomes; do not portray the demo as an employer's real system.

### 13.2 Documentation deliverables

- README: product purpose, app capabilities, screenshots, quick start, demo workflow, limitations.
- Data dictionary: field definitions, types, required/optional status, entities, keys, metric formulas, grain, exclusion precedence and attribution limitations.
- CSV schemas/templates, synthetic fixtures and versioning guidance.
- Architecture/ADR records: import contracts, persistence, privacy, rules engine, approvals, metric matching and AI boundaries.
- Roadmap and milestone progress log with acceptance evidence.
- Changelog and release tags consistent with existing project conventions.
- Production-readiness considerations: real Salesforce schema, approved marketing policies, role permissions, identity, secure persistence, consent evidence, retention, integration security, delivery/report definitions, monitoring and legal review.
- Contribution/setup instructions as the project grows.

### 13.3 Recommended demo narrative

**Reconcile → flag → fix → approve → measure → improve.**

1. Load a synthetic 1,000-row audience and suppression list; show reconciled counts and explain exclusions.
2. Map alternate CSV headers, resolve data issues, and export a targeted eligible segment.
3. Load a synthetic email with a missing merge fallback or tracking tag; reproduce and fix the finding.
4. Approve the reviewed version, edit the destination URL, then demonstrate that the new version needs review.
5. Import synthetic email events and CRM outcomes; show traceable campaign metrics, match exceptions and a missing-data state.
6. Compare campaigns and identify a recurring template problem using operational BI.
7. Optionally generate an editable AI review note based on aggregates, showing that the workflow also works with AI disabled.

The first portfolio release may stop after step 4. Steps 5–7 are later release gates, not required upfront.

## 14. Deferred opportunities and decision gates

| Opportunity | Gate before implementation |
|---|---|
| Authentication, permissions and collaborative approval | Validated multi-user need, identity and access architecture. |
| Central database and server | Validated shared persistence/scale need, retention and security design. |
| Production Salesforce integration | Authorized access, approved schemas and security/privacy review. |
| CRM write-back | Explicit human approval, permission model, audit and rollback strategy. |
| Sending/scheduling emails | Separate product scope and approved delivery, consent and risk controls; currently non-goal. |
| Real-time external link checking | Browser/network feasibility, privacy and security review. |
| Advanced attribution/ROI | Reliable cost, outcome, cohort and attribution data with agreed definitions. |
| Advanced analytics (A/B testing, forecasting) | Reliable study design, comparable cohorts, adequate data and defined business questions. |
| Live multi-provider AI | Credential architecture, approved data boundaries, cost policy, evaluation and fallback. |

## 15. Instructions for Codex and implementation agents

This document is a product roadmap and acceptance framework, not authorization to implement every phase at once.

### First assignment: repository audit and implementation plan

1. Read the current repository, applicable instructions, README, progress documentation, package scripts, tests and deployment workflow.
2. Establish the actual current release, confirm the baseline and identify existing architecture constraints.
3. Compare current functionality against this roadmap; mark items Existing / Partial / New / Deferred / Unknown with evidence.
4. Identify decisions, dependencies, risks, migration requirements and contradictions between existing behavior and proposed policy.
5. Propose an incremental Phase 0 and Phase 1 plan, including milestone boundaries, acceptance tests and public-demo protection.
6. Report estimated complexity and optional alternatives without inventing deadlines. Ask only for material decisions that cannot be resolved from project evidence.
7. Await project-owner approval before implementation, irreversible changes or release actions.

### Milestone execution protocol

For each approved milestone:

- Write a short implementation plan and test cases before implementation.
- Separate acceptance criteria from implementation details.
- Make small, reviewable changes; preserve working functionality and avoid speculative infrastructure.
- Run targeted tests, complete regression suite, production build and relevant browser checks.
- Document actual evidence and limitations, update progress/changelog, and request independent review.
- Fix material review findings, rerun affected tests and submit for owner sign-off.
- Follow the [milestone branch and pull request workflow](ROADMAP.md#milestone-branches-and-pull-requests) for reviewed feature-branch pushes, dependent milestones, and merge approval.
- Do not merge unfinished work, alter the stable public deployment, or treat a proposed roadmap item as implemented without evidence.

### Owner decisions to surface early

- Exact supported release/version naming and branch/release strategy.
- Primary disposition precedence and duplicate resolution policy, including unknown consent and conflicting IDs.
- Storage mode and which campaign snapshots may retain raw records, if any.
- Canonical schema and metric/data contract migration strategy.
- Required vs. configurable validation rules, warning policy and approval invalidation boundaries.
- Which initial campaign checks and BI metrics are necessary to deliver a compelling but bounded walkthrough.
- Any live external integration, credentials or personal-data handling change.

## 16. Success criteria

CampaignGuard succeeds as a portfolio product when a reviewer can independently:

- Understand eligible and excluded audiences, verify reconciled totals and reproduce a documented eligibility decision.
- Correct a data or content problem, rerun checks and see an actionable change.
- Approve a specific version and verify that a modified version requires fresh review.
- Understand what imported campaign outcomes mean, how they are matched, and what is unknown.
- Identify a recurring operational problem and inspect the evidence supporting a process improvement.
- Use the demonstration without an account, API key, external system access or actual personal data.
- Review source code, documented trade-offs, acceptance criteria and verified test evidence.

The guiding outcome is **demonstrable operational value and trustworthy business intelligence**, not feature count.

---

## Appendix A — Consolidation provenance and scope assumptions

This roadmap combines the project owner's reported existing implementation, the original assistant's recommendations (mapping, remediation, suppression, configurable rules, readiness comparisons, preflight, optional AI, Salesforce learning integration and technical hardening), and Perplexity's supplied feature roadmap (campaign workspaces, reconciliation, drift, versioned review, lending funnel, traceable metrics, campaign comparison, operational BI and demo requirements).

The proposed phases, version labels, conceptual entities, precedence example, local persistence approach, release gates and implementation protocol are editorial design decisions for review with the project owner and Codex. They are not a verified current implementation, production policy, architecture mandate or promise of commercial readiness.
