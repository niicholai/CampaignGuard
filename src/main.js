import './style.css'
import demoCsv from './demo.csv?raw'
import { parseCsvStructure, missingRequiredHeaders } from './csv.js'
import { analyzeCsv, analyzeMappedCsv, analyzeParsedStructure } from './pipeline.js'
import { serializeEligibleCsv, serializeValidationReport } from './export.js'
import {
  ALL_ISSUES,
  ISSUE_FILTER_OPTIONS,
  filterFlaggedRecords,
} from './filters.js'
import { PAGE_SIZE, paginateRecords } from './pagination.js'
import {
  ALL_SOURCES,
  filterCampaignContacts,
  getCampaignSources,
} from './campaign.js'
import { MAPPING_FIELDS, suggestMapping, validateMapping } from './mapping.js'
import { decodeUtf8Bytes } from './encoding.js'
import { createImportMetadata } from './import-metadata.js'
import { BUNDLED_MAPPING_PRESET, checkPresetCompatibility } from './presets.js'
import { AUDIENCE_TEMPLATE_CSV } from './template.js'
import {
  DISPOSITION_LABELS,
  PRIMARY_DISPOSITION_ORDER,
  reconcileRecords,
} from './reconciliation.js'
import {
  analyzeSuppressionMatches,
  applySuppressionToAnalysis,
  getSuppressionReasons,
  parseSuppressionList,
} from './suppression.js'
import { compareAudiences } from './comparison.js'
import {
  CORRECTION_FIELD_LABELS,
  revalidateAudienceCorrections,
  validateCorrection,
} from './corrections.js'
import {
  createDuplicateDecision,
  reviewDuplicateDecisions,
} from './duplicate-review.js'
import {
  RULE_STATUS_LABELS,
  evaluateRuleStatuses,
  getRulesetVersion,
} from './rules.js'
import {
  archiveCampaign,
  createCampaign,
  createWorkspace,
  duplicateCampaign,
  getActiveCampaigns,
  getArchivedCampaigns,
  getCampaign,
  loadSampleCampaign,
  resetSampleCampaign,
  restoreCampaign,
  SAMPLE_CAMPAIGN_ID,
  updateCampaign,
  WORKSPACE_FIELDS,
} from './workspace.js'
import {
  analyzeSampleAudience,
  captureSampleIdentityCounters,
  createSampleCampaignInput,
  createSampleContentDraft,
  createSampleHistorySeeds,
  createSampleIdentityCounters,
  SAMPLE_BLOCKER_FIX,
  SAMPLE_BLOCKER_TOKEN,
} from './sample-campaign.js'
import {
  STANDALONE_CONTEXT_KEY,
  createAudienceContextState,
  createContextStore,
  ensureContext,
  getContext,
  setContext,
} from './contexts.js'
import {
  appendReviewSnapshot,
  createAcceptedAudienceEvidence,
  createReviewHistory,
  diffReviewSnapshots,
  formatSuppressionSnapshot as formatSnapshotSuppression,
  getCurrentReviewVersion,
  getPendingPolicyChanges,
  getPriorReviewVersions,
} from './review-snapshots.js'
import {
  PREFLIGHT_CHECK_STATUSES,
  cloneContentDraft,
  createContentDraft,
  evaluateContentPreflight,
  isPreflightResultStale,
} from './content-preflight.js'
import {
  SYNTHETIC_PREVIEW_RECIPIENT,
  previewHtmlDocument,
  renderHtmlPreview,
} from './html-preview.js'
import { evaluatePreflightGates } from './preflight-gates.js'
import {
  SIMULATED_APPROVAL_LABEL,
  createApprovalHistory,
  evaluateApprovalReadiness,
  getApprovalForVersion,
  recordVersionApproval,
} from './approvals.js'
import {
  getReviewSummaryFilename,
  serializeReviewSummaryReport,
} from './review-export.js'

const SEGMENT_LABELS = [
  ['bridge', 'Bridge'],
  ['rental', 'Rental'],
  ['construction', 'Construction'],
  ['unsegmented', 'Unsegmented'],
]

const statusEl = document.querySelector('#import-status')
const metadataEl = document.querySelector('#import-metadata')
const errorEl = document.querySelector('#import-error')
const mappingPanel = document.querySelector('#mapping-panel')
const mappingFileName = document.querySelector('#mapping-file-name')
const mappingErrors = document.querySelector('#mapping-errors')
const mappingPresetSelect = document.querySelector('#mapping-preset')
const saveMappingPresetButton = document.querySelector('#save-mapping-preset')
const mappingPresetStatus = document.querySelector('#mapping-preset-status')
const mappingPreviewHead = document.querySelector('#mapping-preview-head')
const mappingPreviewBody = document.querySelector('#mapping-preview-body')
const applyMappingButton = document.querySelector('#apply-mapping')
const cancelMappingButton = document.querySelector('#cancel-mapping')
const mappingSelects = {
  email: document.querySelector('#map-email'),
  first_name: document.querySelector('#map-first-name'),
  marketing_consent: document.querySelector('#map-marketing-consent'),
  loan_interest: document.querySelector('#map-loan-interest'),
  source: document.querySelector('#map-source'),
  contact_id: document.querySelector('#map-contact-id'),
}
const initialStateEl = document.querySelector('#initial-state')
const dashboardEl = document.querySelector('#dashboard-content')
const loadDemoButton = document.querySelector('#load-demo')
const importButton = document.querySelector('#import-csv')
const templateButton = document.querySelector('#download-template')
const importSuppressionButton = document.querySelector('#import-suppression')
const suppressionFileInput = document.querySelector('#suppression-file')
const suppressionStatus = document.querySelector('#suppression-status')
const suppressionReasons = document.querySelector('#suppression-reasons')
const suppressionEvidence = document.querySelector('#suppression-evidence')
const suppressionEvidenceSummary = document.querySelector(
  '#suppression-evidence-summary',
)
const suppressionEvidenceBody = document.querySelector(
  '#suppression-evidence-body',
)
const suppressionPreviewEl = document.querySelector('#suppression-preview')
const suppressionPreviewFile = document.querySelector('#suppression-preview-file')
const suppressionPreviewHead = document.querySelector('#suppression-preview-head')
const suppressionPreviewBody = document.querySelector('#suppression-preview-body')
const applySuppressionButton = document.querySelector('#apply-suppression')
const cancelSuppressionButton = document.querySelector('#cancel-suppression')
const suppressionError = document.querySelector('#suppression-error')
const suppressionErrorActions = document.querySelector(
  '#suppression-error-actions',
)
const dismissSuppressionErrorButton = document.querySelector(
  '#dismiss-suppression-error',
)
const setBaselineButton = document.querySelector('#set-baseline')
const clearBaselineButton = document.querySelector('#clear-baseline')
const comparisonStatus = document.querySelector('#comparison-status')
const comparisonBaselineInfo = document.querySelector(
  '#comparison-baseline-info',
)
const comparisonCurrentInfo = document.querySelector(
  '#comparison-current-info',
)
const comparisonResults = document.querySelector('#comparison-results')
const comparisonSummary = document.querySelector('#comparison-summary')
const comparisonLists = {
  added: document.querySelector('#comparison-added'),
  removed: document.querySelector('#comparison-removed'),
  changed: document.querySelector('#comparison-changed'),
  unchanged: document.querySelector('#comparison-unchanged'),
  ambiguous: document.querySelector('#comparison-ambiguous'),
}
const undoCorrectionButton = document.querySelector('#undo-correction')
const resetCorrectionsButton = document.querySelector('#reset-corrections')
const correctionSummary = document.querySelector('#correction-summary')
const correctionLogEl = document.querySelector('#correction-log')
const duplicateReviewSummary = document.querySelector(
  '#duplicate-review-summary',
)
const duplicateReviewNotice = document.querySelector(
  '#duplicate-review-notice',
)
const duplicateReviewEmpty = document.querySelector('#duplicate-review-empty')
const duplicateGroupsEl = document.querySelector('#duplicate-groups')
const requireSourceCheckbox = document.querySelector('#require-source')
const rulesVersion = document.querySelector('#rules-version')
const rulesExplanation = document.querySelector('#rules-explanation')
const rulesStatusList = document.querySelector('#rules-status-list')
const rulesNoAudience = document.querySelector('#rules-no-audience')
const comparisonPolicyNote = document.querySelector('#comparison-policy-note')
const standaloneView = document.querySelector('#standalone-view')
const workspaceView = document.querySelector('#workspace-view')
const showValidatorButton = document.querySelector('#show-validator')
const showWorkspaceButton = document.querySelector('#show-workspace')
const sectionNavButtons = Array.from(
  document.querySelectorAll('.section-nav-button'),
)
const audienceSections = Array.from(
  document.querySelectorAll('.audience-section'),
)
const createCampaignButton = document.querySelector('#create-campaign')
const loadSampleCampaignButton = document.querySelector(
  '#load-sample-campaign',
)
const resetDemoButton = document.querySelector('#reset-demo')
const workspaceStatus = document.querySelector('#workspace-status')
const campaignList = document.querySelector('#campaign-list')
const campaignListEmpty = document.querySelector('#campaign-list-empty')
const archivedCampaignList = document.querySelector('#archived-campaign-list')
const archivedListEmpty = document.querySelector('#archived-list-empty')
const campaignEditorEmpty = document.querySelector('#campaign-editor-empty')
const campaignForm = document.querySelector('#campaign-form')
const campaignEditorId = document.querySelector('#campaign-editor-id')
const campaignErrors = document.querySelector('#campaign-errors')
const saveCampaignButton = document.querySelector('#save-campaign')
const duplicateCampaignButton = document.querySelector('#duplicate-campaign')
const archiveCampaignButton = document.querySelector('#archive-campaign')
const campaignInputs = {
  name: document.querySelector('#campaign-name'),
  ownerLabel: document.querySelector('#campaign-owner'),
  objective: document.querySelector('#campaign-objective'),
  loanProduct: document.querySelector('#campaign-loan-product'),
  audienceType: document.querySelector('#campaign-audience-type'),
  plannedSendDate: document.querySelector('#campaign-planned-date'),
  trackingId: document.querySelector('#campaign-tracking-id'),
  notes: document.querySelector('#campaign-notes'),
}
const campaignAudienceInfo = document.querySelector('#campaign-audience-info')
const reviewHistoryEmpty = document.querySelector('#review-history-empty')
const reviewHistoryContent = document.querySelector('#review-history-content')
const reviewHistoryCurrent = document.querySelector('#review-history-current')
const reviewPendingPolicy = document.querySelector('#review-pending-policy')
const reviewHistoryList = document.querySelector('#review-history-list')
const reviewPriorVersionSelect = document.querySelector('#review-prior-version')
const reviewDiffSummary = document.querySelector('#review-diff-summary')
const reviewDiffList = document.querySelector('#review-diff-list')
const manageCampaignAudienceButton = document.querySelector(
  '#manage-campaign-audience',
)
const contentPreflightEmpty = document.querySelector('#content-preflight-empty')
const contentPreflightForm = document.querySelector('#content-preflight-form')
const contentInputs = {
  subject: document.querySelector('#content-subject'),
  previewText: document.querySelector('#content-preview-text'),
  body: document.querySelector('#content-body'),
  allowedHostsInput: document.querySelector('#content-allowed-hosts'),
  requiredUtmTagsInput: document.querySelector('#content-required-utm'),
}
const contentPreflightTracking = document.querySelector(
  '#content-preflight-tracking',
)
const rerunContentPreflightButton = document.querySelector(
  '#rerun-content-preflight',
)
const contentPreflightStatus = document.querySelector(
  '#content-preflight-status',
)
const contentPreflightStale = document.querySelector('#content-preflight-stale')
const contentPreflightResults = document.querySelector(
  '#content-preflight-results',
)
const contentPreflightChecks = document.querySelector(
  '#content-preflight-checks',
)
const contentPreflightNoFindings = document.querySelector(
  '#content-preflight-no-findings',
)
const contentPreflightFindings = document.querySelector(
  '#content-preflight-findings',
)
const htmlPreviewSection = document.querySelector('#html-preview-section')
const htmlPreviewInput = document.querySelector('#html-preview-input')
const htmlPreviewStatus = document.querySelector('#html-preview-status')
const htmlPreviewOutput = document.querySelector('#html-preview-output')
const requireSuppressionListCheckbox = document.querySelector(
  '#preflight-require-suppression',
)
const preflightGatesStatus = document.querySelector('#preflight-gates-status')
const preflightHistoricalEvidence = document.querySelector(
  '#preflight-historical-evidence',
)
const preflightGateChecks = document.querySelector('#preflight-gate-checks')
const preflightGateNoFindings = document.querySelector(
  '#preflight-gate-no-findings',
)
const preflightGateFindings = document.querySelector(
  '#preflight-gate-findings',
)
const approvalEmpty = document.querySelector('#approval-empty')
const approvalContent = document.querySelector('#approval-content')
const approvalCurrentVersion = document.querySelector(
  '#approval-current-version',
)
const approvalStatus = document.querySelector('#approval-status')
const approvalReviewerLabelInput = document.querySelector(
  '#approval-reviewer-label',
)
const approveVersionButton = document.querySelector('#approve-version')
const approvalUnavailable = document.querySelector('#approval-unavailable')
const approvalUnavailableReasons = document.querySelector(
  '#approval-unavailable-reasons',
)
const approvalHistoryEmpty = document.querySelector('#approval-history-empty')
const approvalHistoryList = document.querySelector('#approval-history-list')
const contextBanner = document.querySelector('#context-banner')
const contextCampaignName = document.querySelector('#context-campaign-name')
const returnToCampaignButton = document.querySelector('#return-to-campaign')
const fileInput = document.querySelector('#csv-file')
const exportButton = document.querySelector('#export-csv')
const reportButton = document.querySelector('#download-report')
const loanInterestSelect = document.querySelector('#loan-interest')
const sourceFilterSelect = document.querySelector('#source-filter')
const segmentExportButton = document.querySelector('#export-segment')
const campaignMatchCount = document.querySelector('#campaign-match-count')
const campaignZeroMatch = document.querySelector('#campaign-zero-match')
const emptyDatasetMessage = document.querySelector('#empty-dataset-message')
const noIssuesMessage = document.querySelector('#no-issues-message')
const noMatchMessage = document.querySelector('#no-match-message')
const issuesTableWrap = document.querySelector('#issues-table-wrap')
const issuesBody = document.querySelector('#issues-body')
const issueFilterSelect = document.querySelector('#issue-filter')
const issueSearchInput = document.querySelector('#issue-search')
const issueMatchCount = document.querySelector('#issue-match-count')
const issuesPagination = document.querySelector('#issues-pagination')
const prevPageButton = document.querySelector('#prev-page')
const nextPageButton = document.querySelector('#next-page')
const pageStatus = document.querySelector('#page-status')
const reconciliationSummary = document.querySelector('#reconciliation-summary')
const dispositionList = document.querySelector('#disposition-list')
const issueCountList = document.querySelector('#issue-count-list')
const segmentsList = document.querySelector('#segments-list')
const exportUnavailableMessage = document.querySelector(
  '#export-unavailable-message',
)

let currentAnalysis = null
let currentBaseAnalysis = null
let currentCampaignRecords = []
let currentMatchingRecords = []
let importToken = 0
let pendingMapping = null
let sessionMappingPreset = null
let selectedIssueFilter = ALL_ISSUES
let searchQuery = ''
let currentPage = 1
let activeSuppressionList = null
let activeSuppressionSummary = null
let suppressionVersion = 0
let suppressionPreview = null
let suppressionReadPending = false
let suppressionReadingFileName = null
let suppressionErrorLocked = false
let suppressionToken = 0
let suppressionLocked = false
let audienceReadPending = false
let comparisonBaseline = null
let corrections = {}
let correctionLog = []
let duplicateDecisions = {}
let currentDuplicateGroups = []
let duplicateDecisionNotice = ''
let requireAcquisitionSource = false
let audienceRevision = 0
let reviewHistory = createReviewHistory()
let lastAcceptedAudience = null
let contentDraft = createContentDraft()
let contentPreflight = null
let htmlPreview = ''
let requireSuppressionList = false
let approvalHistory = createApprovalHistory()
let approvalReviewerLabel = ''
let sampleIdentityCounters = createSampleIdentityCounters()
const selectedPriorVersionByCampaign = new Map()
let workspace = createWorkspace()
let activeCampaignId = null
let isCreatingCampaign = false
let activeAudienceSection = 'overview'
const DASHBOARD_SECTION_KEYS = new Set([
  'overview',
  'issues',
  'duplicates',
  'segments',
])
const contextStore = createContextStore()
let activeContextKey = STANDALONE_CONTEXT_KEY

function setStatus(message) {
  statusEl.textContent = message
}

function clearActiveDataset() {
  currentAnalysis = null
  currentBaseAnalysis = null
  activeSuppressionSummary = null
  corrections = {}
  correctionLog = []
  duplicateDecisions = {}
  currentDuplicateGroups = []
  duplicateDecisionNotice = ''
  currentMatchingRecords = []
  currentCampaignRecords = []
  dashboardEl.hidden = true
  exportButton.disabled = true
  issueFilterSelect.disabled = true
  issueSearchInput.disabled = true
  reportButton.disabled = true
  prevPageButton.disabled = true
  nextPageButton.disabled = true
  issuesPagination.hidden = true
  loanInterestSelect.disabled = true
  sourceFilterSelect.disabled = true
  segmentExportButton.disabled = true
  campaignZeroMatch.hidden = true
  metadataEl.textContent = ''
  metadataEl.hidden = true
  renderSuppressionPanel()
  renderComparisonPanel()
  renderCorrectionsPanel()
  renderDuplicateReviewPanel()
  renderRulesPanel()
  syncAudienceFeedbackVisibility()
}

function closeMappingPanel() {
  pendingMapping = null
  mappingPanel.hidden = true
  mappingErrors.textContent = ''
  mappingErrors.hidden = true
  mappingPresetStatus.textContent = ''
  mappingPreviewHead.replaceChildren()
  mappingPreviewBody.replaceChildren()
  applyMappingButton.disabled = true
}

function showError(message) {
  errorEl.textContent = message
  errorEl.hidden = false
  setStatus('Import failed.')
  clearActiveDataset()
  closeMappingPanel()
  syncAudienceFeedbackVisibility()
  refreshPreflightUI()
}

function clearError() {
  errorEl.textContent = ''
  errorEl.hidden = true
}

for (const filterValue of ISSUE_FILTER_OPTIONS) {
  if (filterValue === ALL_ISSUES) continue
  const option = document.createElement('option')
  option.value = filterValue
  option.textContent = filterValue
  issueFilterSelect.append(option)
}

function resetIssueFilter() {
  selectedIssueFilter = ALL_ISSUES
  issueFilterSelect.value = ALL_ISSUES
  searchQuery = ''
  issueSearchInput.value = ''
  currentPage = 1
}

function getMappingFromSelects() {
  const mapping = {}
  for (const field of MAPPING_FIELDS) {
    mapping[field] = mappingSelects[field].value
  }
  return mapping
}

function renderMappingFeedback() {
  if (!pendingMapping) return
  const validation = validateMapping(
    getMappingFromSelects(),
    pendingMapping.structure.headers,
  )
  if (validation.ok) {
    mappingErrors.textContent = ''
    mappingErrors.hidden = true
  } else {
    mappingErrors.textContent = validation.errors
      .map((error) => error.message)
      .join(' ')
    mappingErrors.hidden = false
  }
  applyMappingButton.disabled = !validation.ok
}

function populateMappingSelect(select, headers, suggested) {
  select.replaceChildren(createOption('', 'Select a column'))
  for (const header of headers) {
    select.append(createOption(header, header))
  }
  select.value = headers.includes(suggested) ? suggested : ''
}

function renderMappingPreview(structure) {
  mappingPreviewHead.replaceChildren()
  const recordHead = document.createElement('th')
  recordHead.scope = 'col'
  recordHead.textContent = 'Record'
  mappingPreviewHead.append(recordHead)
  for (const header of structure.headers) {
    const cell = document.createElement('th')
    cell.scope = 'col'
    cell.textContent = header
    mappingPreviewHead.append(cell)
  }

  mappingPreviewBody.replaceChildren()
  for (const record of structure.records.slice(0, 5)) {
    const row = document.createElement('tr')
    const numberCell = document.createElement('td')
    numberCell.className = 'record-number'
    numberCell.textContent = String(record.number)
    row.append(numberCell)
    for (const header of structure.headers) {
      const cell = document.createElement('td')
      cell.textContent = String(record.values[header] ?? '')
      row.append(cell)
    }
    mappingPreviewBody.append(row)
  }
}

function renderPresetOptions() {
  mappingPresetSelect.replaceChildren(
    createOption('', 'Choose a preset'),
    createOption(BUNDLED_MAPPING_PRESET.id, BUNDLED_MAPPING_PRESET.label),
  )
  if (sessionMappingPreset) {
    mappingPresetSelect.append(
      createOption(sessionMappingPreset.id, sessionMappingPreset.label),
    )
  }
}

function getSelectedPreset() {
  if (mappingPresetSelect.value === BUNDLED_MAPPING_PRESET.id) {
    return BUNDLED_MAPPING_PRESET
  }
  if (
    sessionMappingPreset &&
    mappingPresetSelect.value === sessionMappingPreset.id
  ) {
    return sessionMappingPreset
  }
  return null
}

function handlePresetSelection() {
  if (!pendingMapping) return
  const preset = getSelectedPreset()
  if (!preset) {
    mappingPresetStatus.textContent = ''
    return
  }

  const compatibility = checkPresetCompatibility(
    preset,
    pendingMapping.structure.headers,
  )
  if (!compatibility.compatible) {
    mappingPresetStatus.textContent = compatibility.message
    return
  }

  for (const field of MAPPING_FIELDS) {
    const mappedHeader = preset.mapping[field] ?? ''
    mappingSelects[field].value = pendingMapping.structure.headers.includes(
      mappedHeader,
    )
      ? mappedHeader
      : ''
  }
  renderMappingFeedback()
  mappingPresetStatus.textContent = `Applied "${preset.label}" to the selectors. Review the mapping and choose Apply mapping.`
}

function saveSessionMapping() {
  if (!pendingMapping) return
  const mapping = getMappingFromSelects()
  const validation = validateMapping(
    mapping,
    pendingMapping.structure.headers,
  )
  if (!validation.ok) {
    renderMappingFeedback()
    mappingPresetStatus.textContent =
      'Fix the mapping errors before saving this mapping.'
    return
  }

  sessionMappingPreset = {
    id: 'session-mapping',
    label: 'Saved mapping (this session)',
    headers: [...pendingMapping.structure.headers],
    mapping: { ...mapping },
  }
  persistSessionMappingPreset()
  renderPresetOptions()
  mappingPresetSelect.value = sessionMappingPreset.id
  mappingPresetStatus.textContent = 'Mapping saved for this session.'
}

function openMappingReview(structure, statusMessage, fileName) {
  saveActiveContextSnapshot()
  clearError()
  clearActiveDataset()
  initialStateEl.hidden = true
  mappingPanel.hidden = false
  pendingMapping = { structure, statusMessage, fileName }
  mappingFileName.textContent = `Selected file: ${fileName}`
  setStatus(`Mapping required for ${fileName}.`)
  renderPresetOptions()
  mappingPresetSelect.value = ''
  mappingPresetStatus.textContent = ''
  const suggested = suggestMapping(structure.headers)
  for (const field of MAPPING_FIELDS) {
    populateMappingSelect(mappingSelects[field], structure.headers, suggested[field])
  }
  renderMappingPreview(structure)
  renderMappingFeedback()
  refreshPreflightUI()
}

function renderSummary(metrics) {
  document.querySelector('#metric-total').textContent = String(metrics.total)
  document.querySelector('#metric-eligible').textContent = String(
    metrics.eligible,
  )
  document.querySelector('#metric-flagged').textContent = String(
    metrics.flagged,
  )
  document.querySelector('#metric-readiness').textContent =
    `${metrics.readiness}%`

  const readinessTrack = document.querySelector('#readiness-track')
  readinessTrack.setAttribute('aria-valuenow', String(metrics.readiness))
  document.querySelector('#readiness-fill').style.width =
    `${metrics.readiness}%`
}

function createReconciliationItem(label, count) {
  const item = document.createElement('li')
  item.className = 'reconciliation-item'
  const labelEl = document.createElement('span')
  labelEl.textContent = label
  const countEl = document.createElement('span')
  countEl.className = 'reconciliation-count'
  countEl.textContent = String(count)
  item.append(labelEl, countEl)
  return item
}

function createDispositionRow(label, count) {
  const row = document.createElement('tr')
  const labelCell = document.createElement('td')
  labelCell.textContent = label
  const countCell = document.createElement('td')
  countCell.className = 'reconciliation-count'
  countCell.textContent = String(count)
  row.append(labelCell, countCell)
  return row
}

function renderReconciliation(records) {
  const reconciliation = reconcileRecords(records)
  const accepted = reconciliation.acceptedCount
  reconciliationSummary.textContent =
    accepted === 0
      ? '0 accepted records; no rows to reconcile.'
      : `${accepted} accepted ${accepted === 1 ? 'record' : 'records'} accounted for exactly once across primary dispositions.`

  dispositionList.replaceChildren()
  for (const id of PRIMARY_DISPOSITION_ORDER) {
    dispositionList.append(
      createDispositionRow(
        DISPOSITION_LABELS[id],
        reconciliation.totals[id],
      ),
    )
  }

  issueCountList.replaceChildren()
  for (const [label, count] of Object.entries(reconciliation.issueCounts)) {
    issueCountList.append(createReconciliationItem(label, count))
  }
}

function refreshExportControls() {
  const locked = suppressionLocked || audienceReadPending
  exportButton.disabled =
    locked || !currentAnalysis || currentAnalysis.metrics.eligible === 0
  reportButton.disabled =
    locked || issueFilterSelect.disabled || currentMatchingRecords.length === 0
  segmentExportButton.disabled =
    locked ||
    loanInterestSelect.disabled ||
    sourceFilterSelect.disabled ||
    currentCampaignRecords.length === 0
}

function refreshSuppressionLock() {
  suppressionLocked =
    suppressionReadPending ||
    Boolean(suppressionPreview) ||
    suppressionErrorLocked
  refreshExportControls()
  renderComparisonPanel()
  refreshCorrectionControls()
  renderDuplicateReviewPanel()
  renderRulesPanel()
}

function clearSuppressionError() {
  suppressionError.textContent = ''
  suppressionError.hidden = true
  suppressionErrorActions.hidden = true
}

function showSuppressionError(message) {
  suppressionError.textContent = message
  suppressionError.hidden = false
  suppressionErrorActions.hidden = false
}

function renderSuppressionPreview() {
  if (!suppressionPreview) {
    suppressionPreviewEl.hidden = true
    suppressionPreviewFile.textContent = ''
    suppressionPreviewHead.replaceChildren()
    suppressionPreviewBody.replaceChildren()
    return
  }

  suppressionPreviewEl.hidden = false
  suppressionPreviewFile.textContent = `Preview: ${suppressionPreview.fileName} (up to 5 source rows)`
  const { list } = suppressionPreview

  suppressionPreviewHead.replaceChildren()
  const recordHead = document.createElement('th')
  recordHead.scope = 'col'
  recordHead.textContent = 'Record'
  suppressionPreviewHead.append(recordHead)
  for (const header of list.headers) {
    const headCell = document.createElement('th')
    headCell.scope = 'col'
    headCell.textContent = header
    suppressionPreviewHead.append(headCell)
  }

  suppressionPreviewBody.replaceChildren()
  for (const row of list.rows.slice(0, 5)) {
    const tr = document.createElement('tr')
    const numberCell = document.createElement('td')
    numberCell.className = 'record-number'
    numberCell.textContent = String(row.number)
    tr.append(numberCell)
    for (const header of list.headers) {
      const cell = document.createElement('td')
      cell.textContent = String(row.values[header] ?? '')
      tr.append(cell)
    }
    suppressionPreviewBody.append(tr)
  }
}

function formatEmailOnlySummary(summary, applied) {
  const matched = summary.matchedUniqueCount
  const unmatched = summary.unmatchedUniqueCount
  const affected = summary.affectedRowCount
  return `${matched} matched unique ${matched === 1 ? 'address' : 'addresses'} · ${unmatched} unmatched ${unmatched === 1 ? 'address' : 'addresses'} · ${affected} ${applied ? 'suppressed' : 'affected'} ${affected === 1 ? 'row' : 'rows'}`
}

function formatSourceRowSummary(summary, applied) {
  const matched = summary.matchedSourceRowCount
  const unmatched = summary.unmatchedSourceRowCount
  const conflict = summary.conflictSourceRowCount
  const affected = summary.affectedRowCount
  return `${matched} matched source ${matched === 1 ? 'row' : 'rows'} · ${unmatched} unmatched source ${unmatched === 1 ? 'row' : 'rows'} · ${conflict} conflict source ${conflict === 1 ? 'row' : 'rows'} · ${affected} ${applied ? 'suppressed' : 'affected'} audience ${affected === 1 ? 'row' : 'rows'}`
}

function summarizeEmailOnlyPreview(list, matchAnalysis, applied) {
  const matchedAddresses = new Set()
  for (const row of matchAnalysis.rows) {
    if (row.normalizedEmail !== '' && row.emailMatches.length > 0) {
      matchedAddresses.add(row.normalizedEmail)
    }
  }
  const matched = list.normalizedEmails.filter((email) =>
    matchedAddresses.has(email),
  ).length
  const unmatched = list.normalizedEmails.length - matched
  const affected = matchAnalysis.affectedRowCount
  return `${matched} matched unique ${matched === 1 ? 'address' : 'addresses'} · ${unmatched} unmatched ${unmatched === 1 ? 'address' : 'addresses'} · ${affected} ${applied ? 'suppressed' : 'affected'} ${affected === 1 ? 'row' : 'rows'}`
}

function renderSuppressionEvidence() {
  const list = suppressionPreview
    ? suppressionPreview.list
    : activeSuppressionList
  if (!list || !currentBaseAnalysis || list.rows.length === 0) {
    suppressionEvidence.hidden = true
    suppressionEvidenceSummary.textContent = ''
    suppressionEvidenceBody.replaceChildren()
    return
  }

  const applied = !suppressionPreview && Boolean(activeSuppressionList)
  const matchAnalysis = analyzeSuppressionMatches(
    list,
    currentBaseAnalysis.records,
  )
  suppressionEvidence.hidden = false
  suppressionEvidenceSummary.textContent = list.hasContactId
    ? formatSourceRowSummary(matchAnalysis, applied)
    : summarizeEmailOnlyPreview(list, matchAnalysis, applied)

  suppressionEvidenceBody.replaceChildren()
  for (const match of matchAnalysis.rows) {
    const tr = document.createElement('tr')
    const cells = [
      String(match.number),
      match.status === 'conflict'
        ? match.ambiguousId
          ? 'Conflict (ambiguous ID)'
          : 'Conflict'
        : match.status === 'matched'
          ? 'Matched'
          : 'Unmatched',
      match.emailMatches.length > 0 ? match.emailMatches.join(', ') : '—',
      match.idMatches.length > 0 ? match.idMatches.join(', ') : '—',
      match.matchedRecordNumbers.length > 0
        ? match.matchedRecordNumbers.join(', ')
        : '—',
    ]
    for (const value of cells) {
      const cell = document.createElement('td')
      if (value === String(match.number)) cell.className = 'record-number'
      cell.textContent = value
      tr.append(cell)
    }
    suppressionEvidenceBody.append(tr)
  }
}

function renderSuppressionPanel() {
  if (activeSuppressionList) {
    if (activeSuppressionList.rows.length === 0) {
      suppressionStatus.textContent = `Active list is empty. Suppression list v${activeSuppressionList.version}${activeSuppressionList.fileName ? ` (${activeSuppressionList.fileName})` : ''}.`
      suppressionReasons.textContent = ''
      suppressionReasons.hidden = true
    } else {
      let text
      if (activeSuppressionList.hasContactId) {
        const rowCount = activeSuppressionList.rows.length
        text = `Suppression list v${activeSuppressionList.version}${activeSuppressionList.fileName ? ` · ${activeSuppressionList.fileName}` : ''} · ${rowCount} source ${rowCount === 1 ? 'row' : 'rows'}`
        if (currentBaseAnalysis && activeSuppressionSummary) {
          text += ` · ${formatSourceRowSummary(activeSuppressionSummary, true)}`
        }
      } else {
        const unique = activeSuppressionList.normalizedEmails.length
        text = `Suppression list v${activeSuppressionList.version}${activeSuppressionList.fileName ? ` · ${activeSuppressionList.fileName}` : ''} · ${unique} unique ${unique === 1 ? 'address' : 'addresses'}`
        if (currentBaseAnalysis && activeSuppressionSummary) {
          text += ` · ${formatEmailOnlySummary(activeSuppressionSummary, true)}`
        }
      }
      if (suppressionReadPending) {
        text += ' · Reading replacement suppression list…'
      }
      suppressionStatus.textContent = text
      const reasons = getSuppressionReasons(activeSuppressionList)
      suppressionReasons.textContent = `Reasons: ${reasons.join('; ')}`
      suppressionReasons.hidden = false
    }
  } else {
    suppressionStatus.textContent = suppressionReadPending
      ? `Reading suppression list${suppressionReadingFileName ? ` ${suppressionReadingFileName}` : ''}…`
      : 'No suppression list imported.'
    suppressionReasons.textContent = ''
    suppressionReasons.hidden = true
  }

  renderSuppressionEvidence()
  renderSuppressionPreview()
}

function getSuppressionDecisionVersion() {
  return activeSuppressionList ? `v${activeSuppressionList.version}` : 'none'
}

function getCurrentRulesetVersion() {
  return getRulesetVersion({ requireSource: requireAcquisitionSource })
}

function getSuppressionRuleState() {
  if (!activeSuppressionList) return 'none'
  return activeSuppressionList.rows.length === 0 ? 'empty' : 'active'
}

function recomputeEffectiveAnalysis() {
  if (!currentBaseAnalysis) {
    currentAnalysis = null
    activeSuppressionSummary = null
    currentDuplicateGroups = []
    return
  }
  const revalidated = revalidateAudienceCorrections(
    currentBaseAnalysis,
    corrections,
    activeSuppressionList,
    { requireSource: requireAcquisitionSource },
  )
  const reviewed = reviewDuplicateDecisions(
    revalidated.analysis,
    duplicateDecisions,
    {
      importId: currentBaseAnalysis.importMetadata?.importId ?? '',
      suppressionVersion: getSuppressionDecisionVersion(),
      rulesetVersion: getCurrentRulesetVersion(),
    },
  )
  if (reviewed.invalidated.length > 0) {
    duplicateDecisionNotice =
      'Duplicate review decisions were cleared because the group, suppression list, or ruleset changed. Review the groups again.'
  }
  duplicateDecisions = reviewed.activeDecisions
  currentDuplicateGroups = reviewed.groups
  currentAnalysis = reviewed.analysis
  activeSuppressionSummary = revalidated.summary
}

function renderActiveDashboard() {
  if (!currentAnalysis) {
    renderSuppressionPanel()
    renderComparisonPanel()
    renderCorrectionsPanel()
    renderDuplicateReviewPanel()
    renderRulesPanel()
    refreshExportControls()
    return
  }
  renderSummary(currentAnalysis.metrics)
  renderReconciliation(currentAnalysis.records)
  renderIssues(currentAnalysis.records, currentAnalysis.metrics.total)
  renderSegments(currentAnalysis.segments, currentAnalysis.metrics.eligible)
  populateSourceOptions()
  updateCampaignSelection()
  renderSuppressionPanel()
  renderComparisonPanel()
  renderCorrectionsPanel()
  renderDuplicateReviewPanel()
  renderRulesPanel()
  refreshExportControls()
}

function getSuppressionSnapshotFromList(list) {
  if (!list) return { state: 'none', version: null }
  return {
    state: list.rows.length === 0 ? 'empty' : 'active',
    version: list.version,
  }
}

function getCurrentSuppressionSnapshot() {
  return {
    ...getSuppressionSnapshotFromList(activeSuppressionList),
    fileName: activeSuppressionList?.fileName ?? null,
  }
}

function getContextStateForCampaign(campaignId) {
  if (activeContextKey === campaignId) {
    return capturePersistentContextState()
  }
  return getContext(contextStore, campaignId) ?? createAudienceContextState()
}

function resolveAcceptedAudienceEvidence(state) {
  const stored = state.lastAcceptedAudience
  if (stored?.importMetadata && stored?.metrics) {
    return createAcceptedAudienceEvidence({
      importMetadata: stored.importMetadata,
      revision: stored.revision,
      metrics: stored.metrics,
      suppression: stored.suppression,
      rulesetVersion: stored.rulesetVersion,
    })
  }
  const base = state.currentBaseAnalysis
  if (base?.importMetadata && state.currentAnalysis?.metrics) {
    return createAcceptedAudienceEvidence({
      importMetadata: base.importMetadata,
      revision: state.audienceRevision ?? 0,
      metrics: state.currentAnalysis.metrics,
      suppression: getSuppressionSnapshotFromList(state.activeSuppressionList),
      rulesetVersion: getRulesetVersion({
        requireSource: Boolean(state.requireAcquisitionSource),
      }),
    })
  }
  return null
}

function buildSnapshotInput(campaign, state) {
  const evidence = resolveAcceptedAudienceEvidence(state)
  const contentDraftValue = cloneContentDraft(state.contentDraft)
  return {
    campaignId: campaign.id,
    campaign,
    audience: evidence
      ? {
          attached: true,
          importMetadata: evidence.importMetadata,
          revision: evidence.revision,
          metrics: evidence.metrics,
        }
      : { attached: false },
    suppression: evidence
      ? evidence.suppression
      : getSuppressionSnapshotFromList(state.activeSuppressionList),
    rulesetVersion: evidence
      ? evidence.rulesetVersion
      : getRulesetVersion({
          requireSource: Boolean(state.requireAcquisitionSource),
        }),
    content: {
      subject: contentDraftValue.subject,
      previewText: contentDraftValue.previewText,
      body: contentDraftValue.body,
      allowedHosts: contentDraftValue.allowedHostsInput,
      requiredUtmTags: contentDraftValue.requiredUtmTagsInput,
      requireSuppressionList: Boolean(state.requireSuppressionList),
    },
  }
}

function recordSnapshotForCampaignState(campaignId) {
  if (!campaignId || campaignId === STANDALONE_CONTEXT_KEY) {
    return { appended: false }
  }
  const campaign = getCampaign(workspace, campaignId)
  if (!campaign || campaign.archived) return { appended: false }
  const state = getContextStateForCampaign(campaignId)
  const history = state.reviewHistory ?? createReviewHistory()
  const result = appendReviewSnapshot(
    history,
    buildSnapshotInput(campaign, state),
  )
  if (!result.appended) return result

  setContext(contextStore, campaignId, {
    ...state,
    reviewHistory: result.history,
  })
  if (activeContextKey === campaignId) {
    reviewHistory = result.history
  }
  selectedPriorVersionByCampaign.delete(campaignId)
  return result
}

function recordActiveAudienceChange({ bumpAudience = true } = {}) {
  if (bumpAudience && currentBaseAnalysis && currentAnalysis) {
    audienceRevision += 1
  }
  const evidence = createAcceptedAudienceEvidence({
    importMetadata: currentBaseAnalysis?.importMetadata,
    revision: audienceRevision,
    metrics: currentAnalysis?.metrics,
    suppression: getSuppressionSnapshotFromList(activeSuppressionList),
    rulesetVersion: getCurrentRulesetVersion(),
  })
  if (evidence) {
    lastAcceptedAudience = evidence
  }
  if (activeContextKey === STANDALONE_CONTEXT_KEY) {
    return { appended: false }
  }
  return recordSnapshotForCampaignState(activeContextKey)
}

function formatSuppressionSnapshot(snapshot) {
  if (!snapshot || snapshot.state === 'none') return 'no suppression list'
  if (snapshot.state === 'empty') {
    return `suppression list v${snapshot.version} (empty)`
  }
  return `suppression list v${snapshot.version}`
}

function formatImportReference(metadata) {
  const origin =
    metadata.source === 'demo'
      ? 'demo dataset'
      : metadata.source === 'sample'
        ? 'sample dataset'
        : metadata.fileName ?? 'file'
  return `${metadata.importId} · ${origin} · schema ${metadata.schemaVersion}`
}

function comparisonRecordLabel(record) {
  const email = record.values?.email || '—'
  const firstName = record.values?.first_name
    ? ` / ${record.values.first_name}`
    : ''
  return `${email}${firstName}`
}

function renderComparisonList(listElement, items) {
  listElement.replaceChildren()
  if (items.length === 0) {
    const empty = document.createElement('li')
    empty.className = 'muted-message'
    empty.textContent = 'None'
    listElement.append(empty)
    return
  }
  for (const textValue of items) {
    const item = document.createElement('li')
    item.className = 'comparison-item'
    item.textContent = textValue
    listElement.append(item)
  }
}

function renderComparisonPanel() {
  const baseline = comparisonBaseline
  setBaselineButton.disabled =
    !currentAnalysis || audienceReadPending || suppressionLocked
  clearBaselineButton.disabled = !baseline

  if (!baseline) {
    comparisonStatus.textContent = audienceReadPending
      ? 'Import pending — comparison hidden.'
      : 'No comparison baseline set.'
    comparisonBaselineInfo.hidden = true
    comparisonBaselineInfo.textContent = ''
    comparisonCurrentInfo.hidden = true
    comparisonCurrentInfo.textContent = ''
    comparisonPolicyNote.hidden = true
    comparisonPolicyNote.textContent = ''
    comparisonResults.hidden = true
    return
  }

  const baselineRulesetVersion = baseline.rulesetVersion ?? 'ruleset-v1'
  const currentRulesetVersion = getCurrentRulesetVersion()

  comparisonBaselineInfo.hidden = false
  comparisonBaselineInfo.textContent = `Baseline: ${formatImportReference(baseline.importRef)} · ${baseline.records.length} ${baseline.records.length === 1 ? 'record' : 'records'} · ${formatSuppressionSnapshot(baseline.suppression)} · ${baselineRulesetVersion}`

  comparisonCurrentInfo.hidden = !currentBaseAnalysis
  if (currentBaseAnalysis) {
    comparisonCurrentInfo.textContent = `Current: ${formatImportReference(currentBaseAnalysis.importMetadata)} · ${currentBaseAnalysis.metrics.total} ${currentBaseAnalysis.metrics.total === 1 ? 'record' : 'records'} · ${formatSuppressionSnapshot(getCurrentSuppressionSnapshot())} · ${currentRulesetVersion}`
  } else {
    comparisonCurrentInfo.textContent = ''
  }

  if (baselineRulesetVersion !== currentRulesetVersion) {
    comparisonPolicyNote.hidden = false
    comparisonPolicyNote.textContent = `Policy difference: baseline ${baselineRulesetVersion}, current ${currentRulesetVersion}.`
  } else {
    comparisonPolicyNote.hidden = true
    comparisonPolicyNote.textContent = ''
  }

  if (audienceReadPending) {
    comparisonStatus.textContent =
      'Import pending — comparison results hidden; baseline preserved.'
    comparisonResults.hidden = true
    return
  }
  if (!currentAnalysis || !currentBaseAnalysis) {
    comparisonStatus.textContent = 'Baseline captured. Import an audience to compare.'
    comparisonResults.hidden = true
    return
  }
  if (suppressionLocked) {
    comparisonStatus.textContent =
      'Suppression list pending — comparison results hidden; baseline preserved.'
    comparisonResults.hidden = true
    return
  }
  if (
    baseline.importRef.importId === currentBaseAnalysis.importMetadata?.importId
  ) {
    comparisonStatus.textContent =
      'Baseline captured for the current import. Import a different audience to compare.'
    comparisonResults.hidden = true
    return
  }

  const result = compareAudiences(baseline.records, currentAnalysis.records)
  comparisonStatus.textContent = `Compared ${result.counts.baselineTotal} baseline records with ${result.counts.currentTotal} current records.`
  comparisonSummary.textContent = `Added ${result.counts.added} · Removed ${result.counts.removed} · Changed ${result.counts.changed} (Newly suppressed ${result.counts.newlySuppressed}) · Unchanged ${result.counts.unchanged} · Ambiguous ${result.counts.ambiguous}`
  comparisonResults.hidden = false

  renderComparisonList(
    comparisonLists.added,
    result.added.map(
      (record) =>
        `Current record ${record.number}: ${comparisonRecordLabel(record)}`,
    ),
  )
  renderComparisonList(
    comparisonLists.removed,
    result.removed.map(
      (record) =>
        `Baseline record ${record.number}: ${comparisonRecordLabel(record)}`,
    ),
  )
  renderComparisonList(
    comparisonLists.changed,
    result.pairs
      .filter((pair) => pair.changed)
      .map((pair) => {
        const method =
          pair.method === 'contact_id'
            ? 'matched by contact ID'
            : 'matched by email fallback'
        const differences = pair.differences
          .map(
            (difference) =>
              `${difference.field}: "${difference.before}" → "${difference.after}"`,
          )
          .join('; ')
        return `Baseline record ${pair.baseline.number} ↔ Current record ${pair.current.number} · ${method} · ${differences}${pair.newlySuppressed ? ' · Newly suppressed' : ''}`
      }),
  )
  renderComparisonList(
    comparisonLists.unchanged,
    result.pairs
      .filter((pair) => !pair.changed)
      .map((pair) => {
        const method =
          pair.method === 'contact_id'
            ? 'matched by contact ID'
            : 'matched by email fallback'
        return `Baseline record ${pair.baseline.number} ↔ Current record ${pair.current.number} · ${method} · ${comparisonRecordLabel(pair.current)}`
      }),
  )
  renderComparisonList(
    comparisonLists.ambiguous,
    result.ambiguous.map((entry) => {
      const side = entry.side === 'baseline' ? 'Baseline' : 'Current'
      return `${side} record ${entry.record.number}: ${comparisonRecordLabel(entry.record)} · ${entry.reason}`
    }),
  )
}

function captureComparisonBaseline() {
  if (!currentAnalysis || !currentBaseAnalysis) return
  comparisonBaseline = {
    importRef: { ...currentBaseAnalysis.importMetadata },
    suppression: getCurrentSuppressionSnapshot(),
    rulesetVersion: getCurrentRulesetVersion(),
    records: currentAnalysis.records.map((record) => ({
      number: record.number,
      values: { ...record.values },
      issues: [...(record.issues ?? [])],
      eligible: record.eligible,
    })),
  }
  renderComparisonPanel()
}

function isCorrectionLocked() {
  return audienceReadPending || suppressionLocked || !currentAnalysis
}

function refreshCorrectionControls() {
  const locked = isCorrectionLocked()
  for (const control of document.querySelectorAll(
    '.correction-field input, .correction-apply',
  )) {
    control.disabled = locked
  }
  undoCorrectionButton.disabled = locked || correctionLog.length === 0
  resetCorrectionsButton.disabled = locked || correctionLog.length === 0
}

function displayCorrectionValue(value) {
  const stringValue = value === undefined || value === null ? '' : String(value)
  return stringValue === '' ? '(blank)' : stringValue
}

function renderCorrectionsPanel() {
  refreshCorrectionControls()
  correctionLogEl.replaceChildren()
  if (correctionLog.length === 0) {
    correctionLogEl.hidden = true
  } else {
    correctionLogEl.hidden = false
    for (const entry of correctionLog) {
      const item = document.createElement('li')
      item.className = 'correction-log-item'
      item.textContent = `Source record ${entry.recordNumber} · ${CORRECTION_FIELD_LABELS[entry.field] ?? entry.field}: "${entry.before}" → "${entry.after}"`
      correctionLogEl.append(item)
    }
  }

  if (!currentBaseAnalysis || !currentAnalysis) {
    correctionSummary.textContent = ''
    return
  }

  const originalEffective = activeSuppressionList
    ? applySuppressionToAnalysis(currentBaseAnalysis, activeSuppressionList)
        .analysis
    : currentBaseAnalysis
  const originalMetrics = originalEffective.metrics
  const currentMetrics = currentAnalysis.metrics
  const applied = correctionLog.length
  correctionSummary.textContent = `Original: ${originalMetrics.eligible} eligible (${originalMetrics.readiness}% readiness) · Current: ${currentMetrics.eligible} eligible (${currentMetrics.readiness}% readiness)${applied > 0 ? ` · ${applied} correction${applied === 1 ? '' : 's'} applied` : ''}`
}

function undoLastCorrection() {
  if (isCorrectionLocked() || correctionLog.length === 0 || !currentBaseAnalysis) {
    return
  }
  const entry = correctionLog.pop()
  const baseRecord = currentBaseAnalysis.records.find(
    (record) => record.number === entry.recordNumber,
  )
  const originalValue = baseRecord
    ? String(baseRecord.values?.[entry.field] ?? '')
    : ''
  const key = String(entry.recordNumber)
  const overlay = { ...(corrections[key] ?? {}) }
  if (entry.before === originalValue) {
    delete overlay[entry.field]
  } else {
    overlay[entry.field] = entry.before
  }
  if (Object.keys(overlay).length === 0) {
    delete corrections[key]
  } else {
    corrections[key] = overlay
  }
  recomputeEffectiveAnalysis()
  recordActiveAudienceChange()
  renderActiveDashboard()
}

function resetAllCorrections() {
  if (isCorrectionLocked() || !currentBaseAnalysis) return
  if (
    correctionLog.length === 0 &&
    Object.keys(corrections).length === 0
  ) {
    return
  }
  corrections = {}
  correctionLog = []
  recomputeEffectiveAnalysis()
  recordActiveAudienceChange()
  renderActiveDashboard()
}

function createCorrectionCell(record) {
  const cell = document.createElement('td')
  cell.className = 'correction-cell'
  const editor = document.createElement('div')
  editor.className = 'correction-editor'

  const context = document.createElement('p')
  context.className = 'correction-context'
  context.textContent = `Import ${currentBaseAnalysis?.importMetadata?.importId ?? '—'} · Source record ${record.number}`
  editor.append(context)

  const originalValues = record.originalCanonicalValues ?? record.values
  const currentValues = record.values
  const dirtyFields = new Set()

  const makeField = (field, labelText) => {
    const label = document.createElement('label')
    label.className = 'correction-field'
    label.htmlFor = `correction-${field.replace('_', '-')}-${record.number}`
    label.append(document.createTextNode(labelText))
    const input = document.createElement('input')
    input.type = 'text'
    input.id = label.htmlFor
    input.autocomplete = 'off'
    input.spellcheck = false
    input.value = currentValues[field] ?? ''
    input.disabled = isCorrectionLocked()
    input.addEventListener('input', () => dirtyFields.add(field))
    input.addEventListener('change', () => dirtyFields.add(field))
    label.append(input)
    editor.append(label)
    return input
  }

  const emailInput = makeField('email', 'Email')
  const firstNameInput = makeField('first_name', 'First name')

  const originalLine = document.createElement('p')
  originalLine.className = 'correction-originals'
  originalLine.textContent = `Original: email "${displayCorrectionValue(originalValues.email)}" · first name "${displayCorrectionValue(originalValues.first_name)}"`
  editor.append(originalLine)

  const currentLine = document.createElement('p')
  currentLine.className = 'correction-originals'
  currentLine.textContent = `Current: email "${displayCorrectionValue(currentValues.email)}" · first name "${displayCorrectionValue(currentValues.first_name)}"`
  editor.append(currentLine)

  const errorEl = document.createElement('p')
  errorEl.className = 'correction-error'
  errorEl.setAttribute('role', 'alert')
  errorEl.hidden = true
  editor.append(errorEl)

  const applyButton = document.createElement('button')
  applyButton.type = 'button'
  applyButton.className = 'button secondary correction-apply'
  applyButton.textContent = 'Apply correction'
  applyButton.disabled = isCorrectionLocked()
  applyButton.addEventListener('click', () => {
    if (isCorrectionLocked()) return
    const currentRecord = currentAnalysis?.records.find(
      (item) => item.number === record.number,
    )
    if (!currentRecord) return
    const proposed = {}
    if (dirtyFields.has('email')) proposed.email = emailInput.value
    if (dirtyFields.has('first_name')) {
      proposed.first_name = firstNameInput.value
    }
    const validation = validateCorrection(
      currentRecord.values,
      proposed,
    )
    if (!validation.ok) {
      errorEl.textContent = validation.errors
        .map((error) => error.message)
        .join(' ')
      errorEl.hidden = false
      return
    }
    const importId = currentBaseAnalysis?.importMetadata?.importId ?? ''
    for (const change of validation.changes) {
      const key = String(record.number)
      corrections[key] = {
        ...(corrections[key] ?? {}),
        [change.field]: change.after,
      }
      correctionLog.push({
        importId,
        recordNumber: record.number,
        field: change.field,
        before: change.before,
        after: change.after,
      })
    }
    recomputeEffectiveAnalysis()
    recordActiveAudienceChange()
    renderActiveDashboard()
  })
  editor.append(applyButton)

  cell.append(editor)
  return cell
}

function isDuplicateReviewLocked() {
  return audienceReadPending || suppressionLocked || !currentAnalysis
}

function isSameDuplicateDecision(left, right) {
  if (!left || !right) return false
  return (
    left.action === right.action &&
    (left.retainedRecordNumber ?? null) ===
      (right.retainedRecordNumber ?? null) &&
    left.fingerprint === right.fingerprint &&
    left.importId === right.importId &&
    left.suppressionVersion === right.suppressionVersion &&
    left.rulesetVersion === right.rulesetVersion
  )
}

function renderDuplicateReviewPanel() {
  const locked = isDuplicateReviewLocked()
  const groups = currentDuplicateGroups ?? []
  const reviewedCount = Object.keys(duplicateDecisions ?? {}).length
  duplicateReviewSummary.textContent = `${groups.length} duplicate ${groups.length === 1 ? 'group' : 'groups'} · ${reviewedCount} reviewed`

  if (duplicateDecisionNotice) {
    duplicateReviewNotice.textContent = duplicateDecisionNotice
    duplicateReviewNotice.hidden = false
  } else {
    duplicateReviewNotice.textContent = ''
    duplicateReviewNotice.hidden = true
  }

  duplicateGroupsEl.replaceChildren()
  if (groups.length === 0) {
    duplicateReviewEmpty.hidden = false
    return
  }
  duplicateReviewEmpty.hidden = true

  groups.forEach((group, groupIndex) => {
    const decision = duplicateDecisions[group.normalizedEmail]
    const article = document.createElement('article')
    article.className = 'duplicate-group'
    article.dataset.normalizedEmail = group.normalizedEmail

    const heading = document.createElement('h3')
    heading.className = 'duplicate-group-heading'
    heading.textContent = `Duplicate email: ${group.normalizedEmail}`

    const status = document.createElement('p')
    status.className = 'duplicate-group-status'
    status.textContent = decision
      ? decision.action === 'retain'
        ? `Decision: retain source record ${decision.retainedRecordNumber}.`
        : 'Decision: exclude group from campaign exports.'
      : 'Unreviewed — all group members remain ineligible.'

    const members = document.createElement('div')
    members.className = 'duplicate-members'
    const actions = document.createElement('div')
    actions.className = 'duplicate-group-actions'
    const retainButton = document.createElement('button')
    retainButton.type = 'button'
    retainButton.className = 'button secondary duplicate-action duplicate-retain'
    retainButton.textContent = 'Retain selected record'
    const excludeButton = document.createElement('button')
    excludeButton.type = 'button'
    excludeButton.className = 'button secondary duplicate-action duplicate-exclude'
    excludeButton.textContent = 'Exclude group'
    const undoButton = decision ? document.createElement('button') : null
    if (undoButton) {
      undoButton.type = 'button'
      undoButton.className = 'button secondary duplicate-action duplicate-undo'
      undoButton.textContent = 'Undo decision'
      undoButton.disabled = locked
    }
    const groupError = document.createElement('p')
    groupError.className = 'duplicate-group-error'
    groupError.setAttribute('role', 'alert')
    groupError.hidden = true

    let selectedNumber =
      decision?.action === 'retain' ? decision.retainedRecordNumber : null
    const candidateByNumber = new Map(
      group.candidates.map((candidate) => [candidate.number, candidate]),
    )
    retainButton.disabled =
      locked ||
      selectedNumber === null ||
      !candidateByNumber.get(selectedNumber)?.allowed
    excludeButton.disabled = locked

    const radioName = `duplicate-group-${groupIndex}`
    for (const record of group.members) {
      const candidate = candidateByNumber.get(record.number)
      const card = document.createElement('div')
      card.className = 'duplicate-candidate'

      const head = document.createElement('div')
      head.className = 'duplicate-candidate-head'
      const radio = document.createElement('input')
      radio.type = 'radio'
      radio.name = radioName
      radio.value = String(record.number)
      radio.id = `duplicate-candidate-${groupIndex}-${record.number}`
      radio.dataset.recordNumber = String(record.number)
      radio.dataset.retainAllowed = candidate?.allowed ? 'true' : 'false'
      radio.disabled = locked || !candidate?.allowed
      radio.checked = selectedNumber === record.number
      radio.addEventListener('change', () => {
        if (!radio.checked) return
        selectedNumber = Number(radio.value)
        retainButton.disabled =
          locked || !candidateByNumber.get(selectedNumber)?.allowed
        groupError.hidden = true
      })
      const label = document.createElement('label')
      label.htmlFor = radio.id
      label.textContent = `Source record ${record.number}`
      head.append(radio, label)
      card.append(head)

      const nameLine = document.createElement('p')
      nameLine.textContent = `Name: ${displayCorrectionValue(record.values.first_name)}`
      const emailLine = document.createElement('p')
      emailLine.textContent = `Email: ${displayCorrectionValue(record.values.email)}`
      const idLine = document.createElement('p')
      idLine.textContent = `Contact ID: ${record.values.contact_id ? record.values.contact_id : '(missing)'}`
      const issuesLine = document.createElement('p')
      issuesLine.textContent = `Issues: ${(record.issues ?? []).join(' | ') || 'None'}`
      card.append(nameLine, emailLine, idLine, issuesLine)

      const originalValues = record.originalCanonicalValues ?? record.values
      if (
        originalValues.email !== record.values.email ||
        originalValues.first_name !== record.values.first_name
      ) {
        const originalLine = document.createElement('p')
        originalLine.textContent = `Original: email "${displayCorrectionValue(originalValues.email)}" · first name "${displayCorrectionValue(originalValues.first_name)}"`
        card.append(originalLine)
      }

      if (decision) {
        const outcome = document.createElement('p')
        outcome.textContent =
          decision.action === 'retain' &&
          decision.retainedRecordNumber === record.number
            ? 'Review outcome: retained.'
            : 'Review outcome: excluded by duplicate review.'
        card.append(outcome)
      }

      if (candidate && !candidate.allowed) {
        const reason = document.createElement('p')
        reason.className = 'duplicate-retain-reason'
        reason.textContent = `Retain unavailable: ${candidate.reasons.join(' ')}`
        card.append(reason)
      }

      members.append(card)
    }

    retainButton.addEventListener('click', () => {
      if (isDuplicateReviewLocked()) return
      if (selectedNumber === null) {
        groupError.textContent = 'Select an allowed record to retain.'
        groupError.hidden = false
        return
      }
      const created = createDuplicateDecision(group, {
        importId: currentBaseAnalysis?.importMetadata?.importId ?? '',
        suppressionVersion: getSuppressionDecisionVersion(),
        rulesetVersion: getCurrentRulesetVersion(),
        action: 'retain',
        retainedRecordNumber: selectedNumber,
      })
      if (!created.ok) {
        groupError.textContent = created.error.message
        groupError.hidden = false
        return
      }
      const previous = duplicateDecisions[group.normalizedEmail]
      if (!isSameDuplicateDecision(previous, created.decision)) {
        duplicateDecisions = {
          ...duplicateDecisions,
          [group.normalizedEmail]: created.decision,
        }
        duplicateDecisionNotice = ''
        recomputeEffectiveAnalysis()
        recordActiveAudienceChange()
        renderActiveDashboard()
      }
    })

    excludeButton.addEventListener('click', () => {
      if (isDuplicateReviewLocked()) return
      const created = createDuplicateDecision(group, {
        importId: currentBaseAnalysis?.importMetadata?.importId ?? '',
        suppressionVersion: getSuppressionDecisionVersion(),
        rulesetVersion: getCurrentRulesetVersion(),
        action: 'exclude',
      })
      if (!created.ok) {
        groupError.textContent = created.error.message
        groupError.hidden = false
        return
      }
      const previous = duplicateDecisions[group.normalizedEmail]
      if (!isSameDuplicateDecision(previous, created.decision)) {
        duplicateDecisions = {
          ...duplicateDecisions,
          [group.normalizedEmail]: created.decision,
        }
        duplicateDecisionNotice = ''
        recomputeEffectiveAnalysis()
        recordActiveAudienceChange()
        renderActiveDashboard()
      }
    })

    if (undoButton) {
      undoButton.addEventListener('click', () => {
        if (isDuplicateReviewLocked()) return
        const next = { ...duplicateDecisions }
        delete next[group.normalizedEmail]
        duplicateDecisions = next
        duplicateDecisionNotice = ''
        recomputeEffectiveAnalysis()
        recordActiveAudienceChange()
        renderActiveDashboard()
      })
    }

    actions.append(retainButton, excludeButton)
    if (undoButton) actions.append(undoButton)
    article.append(heading, status, members, actions, groupError)
    duplicateGroupsEl.append(article)
  })
}

function renderRulesPanel() {
  requireSourceCheckbox.checked = requireAcquisitionSource
  requireSourceCheckbox.disabled =
    audienceReadPending || suppressionLocked || Boolean(pendingMapping)
  const version = getCurrentRulesetVersion()
  rulesVersion.textContent = `Effective ruleset: ${version}`
  rulesExplanation.textContent = requireAcquisitionSource
    ? 'Require acquisition source is on: blank, whitespace-only, or missing source values produce Missing acquisition source and exclude the row. Mandatory checks remain enforced.'
    : 'Require acquisition source is off: source is optional. Enabling it excludes rows with blank, whitespace-only, or missing source values while mandatory checks remain enforced.'

  rulesStatusList.replaceChildren()
  if (!currentAnalysis) {
    rulesStatusList.hidden = true
    rulesNoAudience.hidden = false
    return
  }

  rulesStatusList.hidden = false
  rulesNoAudience.hidden = true
  const evaluation = evaluateRuleStatuses(currentAnalysis.records, {
    requireSource: requireAcquisitionSource,
    suppressionState: getSuppressionRuleState(),
  })

  for (const rule of evaluation.rules) {
    const item = document.createElement('li')
    item.className = 'rules-list-item'
    item.dataset.ruleId = rule.id
    item.dataset.ruleStatus = rule.status
    item.title = rule.description
    const label = document.createElement('span')
    label.textContent = rule.label
    const status = document.createElement('span')
    status.className = 'rules-status'
    const statusLabel = RULE_STATUS_LABELS[rule.status]
    status.textContent =
      rule.status === 'passed' || rule.status === 'failed'
        ? `${statusLabel} (${rule.passedCount} passed · ${rule.failedCount} failed)`
        : statusLabel
    item.append(label, status)
    rulesStatusList.append(item)
  }
}

function renderIssues(records, total) {
  issuesBody.replaceChildren()
  const flagged = records.filter((record) => !record.eligible)
  const matching = filterFlaggedRecords(
    records,
    selectedIssueFilter,
    searchQuery,
  )
  currentMatchingRecords = matching
  reportButton.disabled =
    suppressionLocked ||
    audienceReadPending ||
    issueFilterSelect.disabled ||
    matching.length === 0
  issueMatchCount.textContent = `${matching.length} of ${flagged.length} flagged records`
  noIssuesMessage.hidden = true
  noMatchMessage.hidden = true
  issuesPagination.hidden = true
  prevPageButton.disabled = true
  nextPageButton.disabled = true
  pageStatus.textContent = ''

  if (total === 0) {
    issuesTableWrap.hidden = true
    return
  }

  if (flagged.length === 0) {
    noIssuesMessage.hidden = false
    issuesTableWrap.hidden = true
    return
  }

  if (matching.length === 0) {
    noMatchMessage.hidden = false
    issuesTableWrap.hidden = true
    return
  }

  const pageData = paginateRecords(matching, currentPage, PAGE_SIZE)
  currentPage = pageData.page
  issuesTableWrap.hidden = false

  for (const record of pageData.items) {
    const row = document.createElement('tr')

    const recordCell = document.createElement('td')
    recordCell.className = 'record-number'
    recordCell.textContent = String(record.number)
    row.append(recordCell)

    const emailCell = document.createElement('td')
    emailCell.className = 'email-cell'
    emailCell.textContent = record.values.email || '—'
    row.append(emailCell)

    const issuesCell = document.createElement('td')
    const issueList = document.createElement('div')
    issueList.className = 'issue-list'
    for (const issue of record.issues) {
      const chip = document.createElement('span')
      chip.className = 'issue-chip'
      chip.textContent = issue
      issueList.append(chip)
    }
    issuesCell.append(issueList)
    row.append(issuesCell)

    row.append(createCorrectionCell(record))

    issuesBody.append(row)
  }

  if (pageData.totalPages > 1) {
    const controlsLocked =
      issueFilterSelect.disabled || issueSearchInput.disabled
    issuesPagination.hidden = false
    pageStatus.textContent = `Page ${pageData.page} of ${pageData.totalPages} · Showing ${pageData.startIndex + 1}–${pageData.endIndex} of ${pageData.totalItems} matches.`
    prevPageButton.disabled = controlsLocked || !pageData.hasPrevious
    nextPageButton.disabled = controlsLocked || !pageData.hasNext
  }
}

function renderSegments(segments, eligible) {
  segmentsList.replaceChildren()

  for (const [key, label] of SEGMENT_LABELS) {
    const count = segments[key]
    const share = eligible === 0 ? 0 : (count / eligible) * 100

    const item = document.createElement('li')
    item.className = 'segment-item'

    const header = document.createElement('div')
    header.className = 'segment-header'

    const name = document.createElement('span')
    name.textContent = label

    const countEl = document.createElement('span')
    countEl.className = 'segment-count'
    countEl.textContent = String(count)

    header.append(name, countEl)

    const track = document.createElement('div')
    track.className = 'bar-track'
    track.setAttribute('role', 'img')
    track.setAttribute(
      'aria-label',
      `${label}: ${count} of ${eligible} eligible records`,
    )

    const fill = document.createElement('div')
    fill.className = 'bar-fill'
    fill.style.width = `${share}%`
    track.append(fill)

    item.append(header, track)
    segmentsList.append(item)
  }

  exportUnavailableMessage.hidden = eligible > 0
}

function createOption(value, label) {
  const option = document.createElement('option')
  option.value = value
  option.textContent = label
  return option
}

function populateSourceOptions() {
  const previous = sourceFilterSelect.value
  const options = currentAnalysis
    ? getCampaignSources(currentAnalysis.records)
    : []
  sourceFilterSelect.replaceChildren(
    createOption(ALL_SOURCES, 'All sources'),
  )
  for (const option of options) {
    sourceFilterSelect.append(createOption(option.value, option.label))
  }
  const keepPrevious = options.some((option) => option.value === previous)
  sourceFilterSelect.value = keepPrevious ? previous : ALL_SOURCES
}

function updateCampaignSelection() {
  if (!currentAnalysis) {
    currentCampaignRecords = []
    campaignMatchCount.textContent = ''
    campaignZeroMatch.hidden = true
    segmentExportButton.disabled = true
    return
  }

  const loanInterest = loanInterestSelect.value
  if (!loanInterest) {
    currentCampaignRecords = []
    campaignMatchCount.textContent =
      'Select a loan interest to view matching eligible contacts.'
    campaignZeroMatch.hidden = true
    segmentExportButton.disabled = true
    return
  }

  const matches = filterCampaignContacts(
    currentAnalysis.records,
    loanInterest,
    sourceFilterSelect.value,
  )
  currentCampaignRecords = matches
  campaignMatchCount.textContent =
    matches.length === 1
      ? '1 matching eligible contact'
      : `${matches.length} matching eligible contacts`
  campaignZeroMatch.hidden = matches.length !== 0
  segmentExportButton.disabled =
    suppressionLocked ||
    audienceReadPending ||
    loanInterestSelect.disabled ||
    sourceFilterSelect.disabled ||
    matches.length === 0
}

function formatImportMetadata(metadata) {
  const parts = [metadata.importId, `schema ${metadata.schemaVersion}`]
  if (metadata.source === 'demo') {
    parts.push('demo dataset')
  } else if (metadata.source === 'sample') {
    parts.push('sample dataset')
  } else if (metadata.fileName) {
    parts.push(metadata.fileName)
  }
  if (metadata.mappingApplied) parts.push('mapped')
  return parts.join(' · ')
}

function showAnalysis(result, statusMessage, metadataInput = {}) {
  audienceReadPending = false
  const metadata = createImportMetadata({
    ...metadataInput,
    recordCount: result.metrics.total,
  })
  currentBaseAnalysis = { ...result, importMetadata: metadata }
  corrections = {}
  correctionLog = []
  duplicateDecisions = {}
  currentDuplicateGroups = []
  duplicateDecisionNotice = ''
  recomputeEffectiveAnalysis()
  recordActiveAudienceChange()
  clearError()
  closeMappingPanel()
  setStatus(statusMessage)
  dashboardEl.hidden = false
  metadataEl.textContent = formatImportMetadata(metadata)
  metadataEl.hidden = false

  resetIssueFilter()
  issueFilterSelect.disabled = false
  issueSearchInput.disabled = false
  loanInterestSelect.value = ''
  sourceFilterSelect.value = ALL_SOURCES
  populateSourceOptions()
  loanInterestSelect.disabled = false
  sourceFilterSelect.disabled = false
  renderActiveDashboard()
  syncAudienceFeedbackVisibility()
  refreshPreflightUI()
}

function processText(text, statusMessage) {
  const result = analyzeCsv(text)
  if (!result.ok) {
    showError(`Import failed: ${result.error.message} Fix the CSV and try again.`)
    return
  }
  showAnalysis(result, statusMessage, {
    source: 'demo',
    fileName: null,
    headers: result.headers,
  })
}

function processFileText(text, fileName) {
  const structure = parseCsvStructure(text)
  if (!structure.ok) {
    showError(
      `Import failed: ${structure.error.message} Fix the CSV and try again.`,
    )
    return
  }
  if (missingRequiredHeaders(structure.headers).length === 0) {
    const result = analyzeParsedStructure(structure)
    showAnalysis(result, `Imported ${fileName}.`, {
      source: 'file',
      fileName,
      headers: structure.headers,
    })
    return
  }
  openMappingReview(structure, `Imported ${fileName}.`, fileName)
}

async function handleFile(file) {
  const token = (importToken += 1)
  audienceReadPending = true
  renderComparisonPanel()
  refreshCorrectionControls()
  renderDuplicateReviewPanel()
  renderRulesPanel()
  closeMappingPanel()
  exportButton.disabled = true
  issueFilterSelect.disabled = true
  issueSearchInput.disabled = true
  reportButton.disabled = true
  prevPageButton.disabled = true
  nextPageButton.disabled = true
  loanInterestSelect.disabled = true
  sourceFilterSelect.disabled = true
  segmentExportButton.disabled = true
  if (currentAnalysis) {
    renderIssues(currentAnalysis.records, currentAnalysis.metrics.total)
  } else {
    dashboardEl.hidden = true
    syncAudienceFeedbackVisibility()
  }
  setStatus(`Reading ${file.name}…`)
  refreshPreflightUI()
  try {
    const buffer = await file.arrayBuffer()
    if (token !== importToken) return
    audienceReadPending = false
    const decoded = decodeUtf8Bytes(buffer)
    if (!decoded.ok) {
      showError(`Import failed: ${decoded.error.message}`)
      return
    }
    processFileText(decoded.text, file.name)
  } catch {
    if (token !== importToken) return
    audienceReadPending = false
    showError(
      'Could not read the selected file. Choose the file again and check that it is available.',
    )
  }
}

function handleSuppressionFailure(message) {
  suppressionReadPending = false
  suppressionReadingFileName = null
  suppressionPreview = null
  renderSuppressionPreview()
  suppressionErrorLocked = true
  showSuppressionError(message)
  refreshSuppressionLock()
  renderSuppressionPanel()
  refreshPreflightUI()
}

function processSuppressionText(text, fileName) {
  const parsed = parseSuppressionList(text)
  if (!parsed.ok) {
    handleSuppressionFailure(`Suppression list rejected: ${parsed.error.message}`)
    return
  }
  suppressionReadPending = false
  suppressionReadingFileName = null
  suppressionPreview = { list: parsed, fileName }
  suppressionErrorLocked = false
  clearSuppressionError()
  refreshSuppressionLock()
  renderSuppressionPanel()
  refreshPreflightUI()
}

async function handleSuppressionFile(file) {
  const token = (suppressionToken += 1)
  suppressionReadPending = true
  suppressionReadingFileName = file.name
  suppressionPreview = null
  suppressionErrorLocked = false
  clearSuppressionError()
  renderSuppressionPreview()
  refreshSuppressionLock()
  renderSuppressionPanel()
  refreshPreflightUI()
  try {
    const buffer = await file.arrayBuffer()
    if (token !== suppressionToken) return
    const decoded = decodeUtf8Bytes(buffer)
    if (!decoded.ok) {
      handleSuppressionFailure(
        `Suppression list rejected: ${decoded.error.message}`,
      )
      return
    }
    processSuppressionText(decoded.text, file.name)
  } catch {
    if (token !== suppressionToken) return
    handleSuppressionFailure(
      'Could not read the selected suppression list file. Choose the file again and check that it is available.',
    )
  }
}

loadDemoButton.addEventListener('click', () => {
  importToken += 1
  audienceReadPending = false
  closeMappingPanel()
  processText(demoCsv, 'Demo dataset loaded.')
})

importSuppressionButton.addEventListener('click', () => {
  suppressionFileInput.click()
})

suppressionFileInput.addEventListener('change', () => {
  const file = suppressionFileInput.files && suppressionFileInput.files[0]
  suppressionFileInput.value = ''
  if (file) handleSuppressionFile(file)
})

applySuppressionButton.addEventListener('click', () => {
  if (!suppressionPreview) return
  suppressionVersion += 1
  activeSuppressionList = {
    ...suppressionPreview.list,
    version: suppressionVersion,
    fileName: suppressionPreview.fileName,
  }
  suppressionPreview = null
  suppressionReadPending = false
  suppressionReadingFileName = null
  suppressionErrorLocked = false
  clearSuppressionError()
  refreshSuppressionLock()
  recomputeEffectiveAnalysis()
  recordActiveAudienceChange()
  renderActiveDashboard()
  refreshPreflightUI()
})

cancelSuppressionButton.addEventListener('click', () => {
  suppressionPreview = null
  suppressionReadPending = false
  suppressionReadingFileName = null
  suppressionErrorLocked = false
  clearSuppressionError()
  refreshSuppressionLock()
  renderSuppressionPanel()
  refreshPreflightUI()
})

dismissSuppressionErrorButton.addEventListener('click', () => {
  suppressionErrorLocked = false
  clearSuppressionError()
  refreshSuppressionLock()
  renderSuppressionPanel()
  refreshPreflightUI()
})

templateButton.addEventListener('click', () => {
  downloadCsv(AUDIENCE_TEMPLATE_CSV, 'campaignguard-audience-template.csv')
})

mappingPresetSelect.addEventListener('change', handlePresetSelection)
saveMappingPresetButton.addEventListener('click', saveSessionMapping)

for (const field of MAPPING_FIELDS) {
  mappingSelects[field].addEventListener('change', renderMappingFeedback)
}

applyMappingButton.addEventListener('click', () => {
  if (!pendingMapping) return
  const mapping = getMappingFromSelects()
  const validation = validateMapping(mapping, pendingMapping.structure.headers)
  if (!validation.ok) {
    renderMappingFeedback()
    return
  }
  const result = analyzeMappedCsv(pendingMapping.structure, mapping)
  if (!result.ok) {
    mappingErrors.textContent = result.error.message
    mappingErrors.hidden = false
    return
  }
  const { statusMessage, fileName, structure } = pendingMapping
  showAnalysis(result, statusMessage, {
    source: 'file',
    fileName,
    headers: structure.headers,
    mappingApplied: true,
    mapping,
  })
})

cancelMappingButton.addEventListener('click', () => {
  closeMappingPanel()
  clearError()
  clearActiveDataset()
  setStatus('Import cancelled.')
  syncAudienceFeedbackVisibility()
  refreshPreflightUI()
})

issueFilterSelect.addEventListener('change', () => {
  selectedIssueFilter = issueFilterSelect.value
  currentPage = 1
  if (!currentAnalysis) return
  renderIssues(currentAnalysis.records, currentAnalysis.metrics.total)
})

issueSearchInput.addEventListener('input', () => {
  searchQuery = issueSearchInput.value
  currentPage = 1
  if (!currentAnalysis) return
  renderIssues(currentAnalysis.records, currentAnalysis.metrics.total)
})

prevPageButton.addEventListener('click', () => {
  if (prevPageButton.disabled || !currentAnalysis) return
  currentPage -= 1
  renderIssues(currentAnalysis.records, currentAnalysis.metrics.total)
})

nextPageButton.addEventListener('click', () => {
  if (nextPageButton.disabled || !currentAnalysis) return
  currentPage += 1
  renderIssues(currentAnalysis.records, currentAnalysis.metrics.total)
})

loanInterestSelect.addEventListener('change', () => {
  updateCampaignSelection()
})

sourceFilterSelect.addEventListener('change', () => {
  updateCampaignSelection()
})

importButton.addEventListener('click', () => {
  fileInput.click()
})

fileInput.addEventListener('change', () => {
  const file = fileInput.files && fileInput.files[0]
  fileInput.value = ''
  if (file) handleFile(file)
})

function downloadTextFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function downloadCsv(csv, filename) {
  downloadTextFile(csv, filename, 'text/csv;charset=utf-8')
}

function downloadReviewSummary(approval) {
  const content = serializeReviewSummaryReport(approval)
  const filename = getReviewSummaryFilename(approval)
  if (!content || !filename) return
  downloadTextFile(content, filename, 'application/json;charset=utf-8')
}

exportButton.addEventListener('click', () => {
  if (!currentAnalysis || currentAnalysis.metrics.eligible === 0) return
  const csv = serializeEligibleCsv(currentAnalysis.records)
  downloadCsv(csv, 'campaignguard-eligible.csv')
})

reportButton.addEventListener('click', () => {
  if (reportButton.disabled || currentMatchingRecords.length === 0) return
  const csv = serializeValidationReport(currentMatchingRecords)
  downloadCsv(csv, 'campaignguard-validation-report.csv')
})

segmentExportButton.addEventListener('click', () => {
  if (segmentExportButton.disabled || currentCampaignRecords.length === 0) {
    return
  }
  const csv = serializeEligibleCsv(currentCampaignRecords)
  downloadCsv(csv, 'campaignguard-segment.csv')
})

function showView(view) {
  const workspaceActive = view === 'workspace'
  standaloneView.hidden = workspaceActive
  workspaceView.hidden = !workspaceActive
  if (workspaceActive) {
    showValidatorButton.removeAttribute('aria-current')
    showWorkspaceButton.setAttribute('aria-current', 'page')
  } else {
    showWorkspaceButton.removeAttribute('aria-current')
    showValidatorButton.setAttribute('aria-current', 'page')
    showAudienceSection(activeAudienceSection)
  }
  updateContextBanner()
}

function showAudienceSection(sectionKey) {
  const target = audienceSections.find(
    (section) => section.dataset.section === sectionKey,
  )
  if (!target) return
  activeAudienceSection = sectionKey
  for (const button of sectionNavButtons) {
    if (button.dataset.section === sectionKey) {
      button.setAttribute('aria-current', 'true')
    } else {
      button.removeAttribute('aria-current')
    }
  }
  for (const section of audienceSections) {
    section.hidden = section.dataset.section !== sectionKey
  }
  syncAudienceFeedbackVisibility()
}

function syncAudienceFeedbackVisibility() {
  const hasAudience = Boolean(currentAnalysis)
  const shouldShowInitial =
    !hasAudience &&
    !pendingMapping &&
    DASHBOARD_SECTION_KEYS.has(activeAudienceSection)
  initialStateEl.hidden = !shouldShowInitial
  const shouldShowEmptyDataset =
    hasAudience && currentAnalysis.metrics?.total === 0
  emptyDatasetMessage.hidden = !shouldShowEmptyDataset
}

function cloneCorrectionState(corrections = {}) {
  const copy = {}
  for (const [key, overlay] of Object.entries(corrections ?? {})) {
    copy[key] = { ...overlay }
  }
  return copy
}

function cloneDecisionState(decisions = {}) {
  const copy = {}
  for (const [key, decision] of Object.entries(decisions ?? {})) {
    copy[key] = {
      ...decision,
      ...(decision.memberNumbers
        ? { memberNumbers: [...decision.memberNumbers] }
        : {}),
    }
  }
  return copy
}

function cloneMappingPreset(preset) {
  if (!preset) return null
  return {
    ...preset,
    headers: [...(preset.headers ?? [])],
    mapping: { ...(preset.mapping ?? {}) },
  }
}

function cloneApprovalHistory(history) {
  return {
    nextApprovalNumber: Number(history?.nextApprovalNumber ?? 1),
    approvals: [...(history?.approvals ?? [])],
  }
}

function deriveStatusMessage() {
  if (!currentAnalysis || !currentBaseAnalysis?.importMetadata) {
    return 'No dataset loaded.'
  }
  const metadata = currentBaseAnalysis.importMetadata
  if (metadata.source === 'demo') return 'Demo dataset loaded.'
  if (metadata.source === 'sample') return 'Sample audience loaded.'
  return `Imported ${metadata.fileName}.`
}

function capturePersistentContextState() {
  return {
    currentBaseAnalysis,
    currentAnalysis,
    activeSuppressionSummary,
    statusMessage: deriveStatusMessage(),
    activeSuppressionList,
    suppressionVersion,
    audienceRevision,
    reviewHistory,
    lastAcceptedAudience,
    requireAcquisitionSource,
    sessionMappingPreset: cloneMappingPreset(sessionMappingPreset),
    comparisonBaseline,
    corrections: cloneCorrectionState(corrections),
    correctionLog: correctionLog.map((entry) => ({ ...entry })),
    duplicateDecisions: cloneDecisionState(duplicateDecisions),
    duplicateDecisionNotice,
    selectedIssueFilter,
    searchQuery,
    currentPage,
    campaignLoanInterest: loanInterestSelect.value,
    campaignSource: sourceFilterSelect.value,
    contentDraft: cloneContentDraft(contentDraft),
    contentPreflight,
    htmlPreview,
    requireSuppressionList,
    approvalHistory: cloneApprovalHistory(approvalHistory),
    approvalReviewerLabel,
  }
}

function saveActiveContextSnapshot() {
  setContext(contextStore, activeContextKey, capturePersistentContextState())
}

function persistSessionMappingPreset() {
  const stored =
    getContext(contextStore, activeContextKey) ?? createAudienceContextState()
  const base = pendingMapping
    ? stored
    : capturePersistentContextState()
  setContext(contextStore, activeContextKey, {
    ...base,
    sessionMappingPreset: cloneMappingPreset(sessionMappingPreset),
  })
}

function applyPersistentContextState(state) {
  const defaults = createAudienceContextState()
  const value = { ...defaults, ...(state ?? {}) }
  currentBaseAnalysis = value.currentBaseAnalysis
  currentAnalysis = value.currentAnalysis
  activeSuppressionSummary = value.activeSuppressionSummary
  activeSuppressionList = value.activeSuppressionList
  suppressionVersion = value.suppressionVersion
  audienceRevision = Number(value.audienceRevision ?? 0)
  reviewHistory = value.reviewHistory ?? createReviewHistory()
  lastAcceptedAudience = value.lastAcceptedAudience ?? null
  requireAcquisitionSource = Boolean(value.requireAcquisitionSource)
  sessionMappingPreset = cloneMappingPreset(value.sessionMappingPreset)
  comparisonBaseline = value.comparisonBaseline
  corrections = cloneCorrectionState(value.corrections)
  correctionLog = (value.correctionLog ?? []).map((entry) => ({ ...entry }))
  duplicateDecisions = cloneDecisionState(value.duplicateDecisions)
  duplicateDecisionNotice = value.duplicateDecisionNotice ?? ''
  selectedIssueFilter = value.selectedIssueFilter
  searchQuery = value.searchQuery
  currentPage = value.currentPage
  contentDraft = cloneContentDraft(value.contentDraft)
  contentPreflight = value.contentPreflight ?? null
  htmlPreview = String(value.htmlPreview ?? '')
  requireSuppressionList = Boolean(value.requireSuppressionList)
  approvalHistory = cloneApprovalHistory(value.approvalHistory)
  approvalReviewerLabel = String(value.approvalReviewerLabel ?? '')
  return value
}

function discardUnsavedWorkspaceEditor() {
  if (isCreatingCampaign) {
    isCreatingCampaign = false
    activeCampaignId = null
    clearCampaignForm()
    return
  }
  if (activeCampaignId) {
    const campaign = getCampaign(workspace, activeCampaignId)
    if (campaign && !campaign.archived) {
      fillCampaignForm(campaign)
    } else {
      activeCampaignId = null
      clearCampaignForm()
    }
  }
}

function restoreContextUI(state) {
  clearError()
  const hasAudience = Boolean(currentAnalysis)
  dashboardEl.hidden = !hasAudience
  syncAudienceFeedbackVisibility()

  issueFilterSelect.value = selectedIssueFilter
  issueSearchInput.value = searchQuery
  loanInterestSelect.value = state.campaignLoanInterest ?? ''
  populateSourceOptions()
  sourceFilterSelect.value = state.campaignSource ?? ALL_SOURCES

  issueFilterSelect.disabled = !hasAudience
  issueSearchInput.disabled = !hasAudience
  loanInterestSelect.disabled = !hasAudience
  sourceFilterSelect.disabled = !hasAudience
  prevPageButton.disabled = true
  nextPageButton.disabled = true
  issuesPagination.hidden = true

  if (hasAudience) {
    metadataEl.textContent = formatImportMetadata(
      currentBaseAnalysis.importMetadata,
    )
    metadataEl.hidden = false
    setStatus(state.statusMessage ?? deriveStatusMessage())
  } else {
    metadataEl.textContent = ''
    metadataEl.hidden = true
    setStatus('No dataset loaded.')
    currentMatchingRecords = []
    currentCampaignRecords = []
  }

  renderActiveDashboard()
  refreshExportControls()
  updateContextBanner()
}

function switchContext(targetKey) {
  if (targetKey === activeContextKey) return
  if (!pendingMapping) {
    setContext(contextStore, activeContextKey, capturePersistentContextState())
  }

  importToken += 1
  suppressionToken += 1
  audienceReadPending = false
  suppressionReadPending = false
  suppressionReadingFileName = null
  suppressionPreview = null
  suppressionErrorLocked = false
  suppressionLocked = false
  pendingMapping = null
  clearError()
  closeMappingPanel()
  clearSuppressionError()
  renderSuppressionPreview()
  discardUnsavedWorkspaceEditor()

  const nextState = ensureContext(contextStore, targetKey)
  activeContextKey = targetKey
  applyPersistentContextState(nextState)
  recomputeEffectiveAnalysis()
  restoreContextUI(nextState)
  renderWorkspace()
}

function updateContextBanner() {
  const campaign =
    activeContextKey !== STANDALONE_CONTEXT_KEY
      ? getCampaign(workspace, activeContextKey)
      : null
  if (campaign && !campaign.archived) {
    contextBanner.hidden = false
    contextCampaignName.textContent = `Campaign context: ${campaign.name}`
  } else {
    contextBanner.hidden = true
    contextCampaignName.textContent = ''
  }
}

function clearCampaignForm() {
  for (const field of WORKSPACE_FIELDS) {
    campaignInputs[field].value = ''
  }
  campaignEditorId.textContent = ''
  campaignErrors.textContent = ''
  campaignErrors.hidden = true
}

function fillCampaignForm(campaign) {
  for (const field of WORKSPACE_FIELDS) {
    campaignInputs[field].value = campaign[field] ?? ''
  }
  campaignEditorId.textContent = `Internal ID: ${campaign.id}`
  campaignErrors.textContent = ''
  campaignErrors.hidden = true
}

function readCampaignForm() {
  const input = {}
  for (const field of WORKSPACE_FIELDS) {
    input[field] = campaignInputs[field].value
  }
  return input
}

function showCampaignErrors(errors) {
  campaignErrors.textContent = errors.map((error) => error.message).join(' ')
  campaignErrors.hidden = errors.length === 0
}

function formatSnapshotAudience(snapshot) {
  if (!snapshot.audience.importReference) return 'No audience attached'
  return `${formatImportReference(snapshot.audience.importReference)} · ${snapshot.audience.eligible} eligible / ${snapshot.audience.excluded} excluded · revision ${snapshot.audience.revision}`
}

function renderReviewHistory(campaign, history, contextState = null) {
  const versions = history?.versions ?? []
  if (!campaign) {
    reviewHistoryEmpty.textContent = isCreatingCampaign
      ? 'Save the campaign to start its review version history.'
      : 'Select a saved campaign to view its review version history.'
    reviewHistoryEmpty.hidden = false
    reviewHistoryContent.hidden = true
    reviewPendingPolicy.textContent = ''
    reviewPendingPolicy.hidden = true
    return
  }
  if (versions.length === 0) {
    reviewHistoryEmpty.textContent = 'No review versions recorded yet.'
    reviewHistoryEmpty.hidden = false
    reviewHistoryContent.hidden = true
    reviewPendingPolicy.textContent = ''
    reviewPendingPolicy.hidden = true
    return
  }

  reviewHistoryEmpty.hidden = true
  reviewHistoryContent.hidden = false
  const current = versions[versions.length - 1]
  reviewHistoryCurrent.textContent = `Current version: ${current.versionId} · Captured ${current.capturedAt}`

  const pendingChanges = contextState
    ? getPendingPolicyChanges({
        lastAcceptedAudience: contextState.lastAcceptedAudience ?? null,
        liveAnalysisAvailable: Boolean(
          contextState.currentBaseAnalysis && contextState.currentAnalysis,
        ),
        suppression: getSuppressionSnapshotFromList(
          contextState.activeSuppressionList,
        ),
        rulesetVersion: getRulesetVersion({
          requireSource: Boolean(contextState.requireAcquisitionSource),
        }),
      })
    : []
  if (pendingChanges.length > 0) {
    reviewPendingPolicy.textContent = `Pending reevaluation: ${pendingChanges
      .map((change) => `${change.label}: ${change.before} → ${change.after}`)
      .join('; ')}. The last accepted audience evidence remains evaluated under its recorded settings. Import an audience to evaluate the new settings.`
    reviewPendingPolicy.hidden = false
  } else {
    reviewPendingPolicy.textContent = ''
    reviewPendingPolicy.hidden = true
  }

  reviewHistoryList.replaceChildren()
  const approvalHistoryValue = contextState?.approvalHistory ?? null
  for (const snapshot of versions) {
    const item = document.createElement('li')
    item.className = 'review-history-item'
    item.dataset.versionId = snapshot.versionId
    const currentLabel =
      snapshot.versionId === current.versionId ? ' (current)' : ''
    const approval = approvalHistoryValue
      ? getApprovalForVersion(approvalHistoryValue, snapshot.versionId)
      : null
    const approvalLabel = approval
      ? ` · ${SIMULATED_APPROVAL_LABEL} by ${approval.reviewerLabel} at ${approval.approvedAt}`
      : approvalHistoryValue
        ? ' · Not approved'
        : ''
    item.textContent = `${snapshot.versionId}${currentLabel} · Captured ${snapshot.capturedAt} · ${snapshot.fields.name || '(not set)'} · ${formatSnapshotAudience(snapshot)} · ${formatSnapshotSuppression(snapshot.suppression)} · ${snapshot.rulesetVersion}${approvalLabel}`
    reviewHistoryList.append(item)
  }

  const priorVersions = getPriorReviewVersions(history)
  reviewPriorVersionSelect.replaceChildren()
  if (priorVersions.length === 0) {
    reviewPriorVersionSelect.append(createOption('', 'No prior version'))
    reviewPriorVersionSelect.disabled = true
    reviewDiffSummary.textContent =
      'The initial version has no prior version to compare.'
    reviewDiffList.replaceChildren()
    return
  }

  for (const prior of priorVersions) {
    reviewPriorVersionSelect.append(
      createOption(prior.versionId, `${prior.versionId} · ${prior.capturedAt}`),
    )
  }
  const savedPrior = selectedPriorVersionByCampaign.get(campaign.id)
  const selectedPrior = priorVersions.some(
    (prior) => prior.versionId === savedPrior,
  )
    ? savedPrior
    : priorVersions[priorVersions.length - 1].versionId
  reviewPriorVersionSelect.value = selectedPrior
  reviewPriorVersionSelect.disabled = false

  const prior = priorVersions.find(
    (version) => version.versionId === selectedPrior,
  )
  const differences = diffReviewSnapshots(prior, current)
  reviewDiffSummary.textContent =
    differences.length === 0
      ? `No differences between ${prior.versionId} and ${current.versionId}.`
      : `${differences.length} difference${differences.length === 1 ? '' : 's'} from ${prior.versionId} to ${current.versionId}.`
  reviewDiffList.replaceChildren()
  for (const difference of differences) {
    const item = document.createElement('li')
    item.className = 'review-diff-item'
    item.dataset.diffKey = difference.key
    const label = document.createElement('span')
    label.className = 'review-diff-label'
    label.textContent = difference.label
    const change = document.createElement('span')
    change.className = 'review-diff-change'
    change.textContent = `${difference.before} → ${difference.after}`
    item.append(label, change)
    reviewDiffList.append(item)
  }
}

function renderWorkspace() {
  const activeCampaigns = getActiveCampaigns(workspace)
  const archivedCampaigns = getArchivedCampaigns(workspace)

  campaignList.replaceChildren()
  campaignListEmpty.hidden = activeCampaigns.length > 0
  for (const campaign of activeCampaigns) {
    const item = document.createElement('li')
    item.className = 'campaign-item'
    item.dataset.campaignId = campaign.id

    const title = document.createElement('p')
    title.className = 'campaign-item-title'
    title.textContent = campaign.name

    const meta = document.createElement('p')
    meta.className = 'campaign-item-meta'
    meta.textContent = `Internal ID: ${campaign.id} · Tracking ID: ${campaign.trackingId || '(not set)'} · Planned date: ${campaign.plannedSendDate || '(not set)'}`

    const actions = document.createElement('div')
    actions.className = 'campaign-item-actions'
    const makeButton = (label, onClick) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'button secondary'
      button.textContent = label
      button.addEventListener('click', onClick)
      return button
    }
    actions.append(
      makeButton('Open', () => openCampaign(campaign.id)),
      makeButton('Duplicate', () => duplicateCampaignById(campaign.id)),
      makeButton('Archive', () => archiveCampaignById(campaign.id)),
    )
    item.append(title, meta, actions)
    campaignList.append(item)
  }

  archivedCampaignList.replaceChildren()
  archivedListEmpty.hidden = archivedCampaigns.length > 0
  for (const campaign of archivedCampaigns) {
    const item = document.createElement('li')
    item.className = 'campaign-item'
    item.dataset.campaignId = campaign.id

    const title = document.createElement('p')
    title.className = 'campaign-item-title'
    title.textContent = campaign.name

    const meta = document.createElement('p')
    meta.className = 'campaign-item-meta'
    meta.textContent = `Archived · Internal ID: ${campaign.id} · Tracking ID: ${campaign.trackingId || '(not set)'}`

    const actions = document.createElement('div')
    actions.className = 'campaign-item-actions'
    const restoreButton = document.createElement('button')
    restoreButton.type = 'button'
    restoreButton.className = 'button secondary'
    restoreButton.textContent = 'Restore'
    restoreButton.addEventListener('click', () => restoreCampaignById(campaign.id))
    actions.append(restoreButton)
    item.append(title, meta, actions)
    archivedCampaignList.append(item)
  }

  let activeCampaign = activeCampaignId
    ? getCampaign(workspace, activeCampaignId)
    : null
  if (activeCampaign && activeCampaign.archived) {
    activeCampaignId = null
    activeCampaign = null
    isCreatingCampaign = false
  }

  const campaignContextState = activeCampaignId
    ? activeCampaignId === activeContextKey
      ? capturePersistentContextState()
      : getContext(contextStore, activeCampaignId)
    : null
  const campaignAudience = campaignContextState?.currentAnalysis
  const campaignBase = campaignContextState?.currentBaseAnalysis
  if (activeCampaign && campaignAudience && campaignBase?.importMetadata) {
    campaignAudienceInfo.textContent = `Accepted import: ${formatImportReference(campaignBase.importMetadata)} · ${campaignAudience.metrics.total} ${campaignAudience.metrics.total === 1 ? 'record' : 'records'} · ${campaignAudience.metrics.eligible} eligible · ${campaignAudience.metrics.readiness}% readiness`
  } else {
    campaignAudienceInfo.textContent = 'No audience attached yet.'
  }
  renderReviewHistory(
    !isCreatingCampaign && activeCampaign ? activeCampaign : null,
    campaignContextState?.reviewHistory ?? null,
    campaignContextState,
  )
  renderContentPreflight()
  renderHtmlPreviewPanel()
  renderApprovalPanel()
  manageCampaignAudienceButton.disabled = isCreatingCampaign || !activeCampaign

  if (isCreatingCampaign) {
    campaignForm.hidden = false
    campaignEditorEmpty.hidden = true
    duplicateCampaignButton.disabled = true
    archiveCampaignButton.disabled = true
  } else if (activeCampaign) {
    campaignForm.hidden = false
    campaignEditorEmpty.hidden = true
    duplicateCampaignButton.disabled = false
    archiveCampaignButton.disabled = false
  } else {
    campaignForm.hidden = true
    campaignEditorEmpty.hidden = false
    duplicateCampaignButton.disabled = true
    archiveCampaignButton.disabled = true
  }
}

function openCampaign(id) {
  const campaign = getCampaign(workspace, id)
  if (!campaign || campaign.archived) return
  isCreatingCampaign = false
  activeCampaignId = id
  fillCampaignForm(campaign)
  renderWorkspace()
  workspaceStatus.textContent = `Opened ${id}.`
}

function saveCampaignContentState(campaignId, updates) {
  const state = getContextStateForCampaign(campaignId)
  setContext(contextStore, campaignId, { ...state, ...updates })
  if (activeContextKey === campaignId) {
    if ('contentDraft' in updates) {
      contentDraft = cloneContentDraft(updates.contentDraft)
    }
    if ('contentPreflight' in updates) {
      contentPreflight = updates.contentPreflight
    }
    if ('htmlPreview' in updates) {
      htmlPreview = String(updates.htmlPreview ?? '')
    }
    if ('requireSuppressionList' in updates) {
      requireSuppressionList = Boolean(updates.requireSuppressionList)
    }
    if ('approvalHistory' in updates) {
      approvalHistory = cloneApprovalHistory(updates.approvalHistory)
    }
    if ('approvalReviewerLabel' in updates) {
      approvalReviewerLabel = String(updates.approvalReviewerLabel ?? '')
    }
  }
}

function updateCampaignContentDraft(campaignId, field, value) {
  const state = getContextStateForCampaign(campaignId)
  const nextDraft = {
    ...cloneContentDraft(state.contentDraft),
    [field]: value,
  }
  saveCampaignContentState(campaignId, { contentDraft: nextDraft })
}

function updateCampaignHtmlPreview(campaignId, value) {
  saveCampaignContentState(campaignId, {
    htmlPreview: String(value ?? ''),
  })
}

function renderHtmlPreviewPanel({ syncInput = true } = {}) {
  const campaign = activeCampaignId
    ? getCampaign(workspace, activeCampaignId)
    : null
  const available = Boolean(
    campaign && !campaign.archived && !isCreatingCampaign,
  )
  htmlPreviewSection.hidden = !available
  if (!available) {
    htmlPreviewInput.value = ''
    htmlPreviewStatus.textContent = ''
    renderHtmlPreview(htmlPreviewOutput, { ok: true, empty: true, nodes: [] })
    return
  }

  const state = getContextStateForCampaign(campaign.id)
  const source = String(state.htmlPreview ?? '')
  if (syncInput) htmlPreviewInput.value = source
  const result = previewHtmlDocument(source)
  renderHtmlPreview(htmlPreviewOutput, result)
  if (!result.ok) {
    htmlPreviewStatus.textContent = result.error
    return
  }
  if (result.empty) {
    htmlPreviewStatus.textContent =
      'No pasted HTML for this campaign. Paste HTML above to render an inert preview with a synthetic recipient; the plain-text draft is unchanged.'
    return
  }
  const parts = [
    `Inert preview rendered for synthetic recipient ${SYNTHETIC_PREVIEW_RECIPIENT.firstName}. The plain-text draft remains the source for preflight, review versions, approvals, and review-summary exports.`,
  ]
  if (result.stats.removedElements > 0) {
    parts.push(
      `${result.stats.removedElements} unsafe or unsupported ${result.stats.removedElements === 1 ? 'element was' : 'elements were'} removed.`,
    )
  }
  if (result.stats.neutralizedLinks > 0) {
    parts.push(
      `${result.stats.neutralizedLinks} ${result.stats.neutralizedLinks === 1 ? 'link is' : 'links are'} shown as non-navigating text.`,
    )
  }
  htmlPreviewStatus.textContent = parts.join(' ')
}

function runContentPreflight() {
  if (isCreatingCampaign || !activeCampaignId) return
  const campaign = getCampaign(workspace, activeCampaignId)
  if (!campaign || campaign.archived) return
  recordSnapshotForCampaignState(campaign.id)
  const state = getContextStateForCampaign(campaign.id)
  const draft = cloneContentDraft(state.contentDraft)
  const currentVersion = getCurrentReviewVersion(state.reviewHistory)
  const result = evaluateContentPreflight({
    content: {
      subject: draft.subject,
      previewText: draft.previewText,
      body: draft.body,
    },
    policy: {
      allowedHosts: draft.allowedHostsInput,
      requiredUtmTags: draft.requiredUtmTagsInput,
    },
    campaignTrackingId: campaign.trackingId,
  })
  saveCampaignContentState(campaign.id, {
    contentPreflight: {
      ...result,
      reviewVersionId: currentVersion?.versionId ?? null,
    },
  })
  refreshPreflightUI()
}

const PREFLIGHT_STATUS_LABELS = {
  [PREFLIGHT_CHECK_STATUSES.PASSED]: 'Passed',
  [PREFLIGHT_CHECK_STATUSES.FAILED]: 'Failed',
  [PREFLIGHT_CHECK_STATUSES.NOT_CHECKED]: 'Not checked',
  not_applicable: 'Not applicable',
}

function getHistoricalPreflightEvidence(state) {
  const versions = state.reviewHistory?.versions ?? []
  const latest = versions[versions.length - 1]
  if (!latest?.audience?.importReference) return null
  return {
    versionId: latest.versionId,
    total: latest.audience.total,
    eligible: latest.audience.eligible,
    excluded: latest.audience.excluded,
    suppression: latest.suppression,
  }
}

function createPreflightCheckElement(check) {
  const item = document.createElement('li')
  item.className = 'preflight-check-item'
  item.dataset.checkId = check.id
  item.dataset.status = check.status
  const label = document.createElement('span')
  label.className = 'preflight-check-label'
  label.textContent = check.label
  const status = document.createElement('span')
  status.className = 'preflight-check-status'
  status.textContent =
    PREFLIGHT_STATUS_LABELS[check.status] ?? check.status
  const message = document.createElement('span')
  message.className = 'preflight-check-message'
  message.textContent = `— ${check.message}`
  item.append(label, status, message)
  return item
}

function createPreflightFindingElement(finding) {
  const item = document.createElement('li')
  item.className = 'preflight-finding'
  item.dataset.ruleId = finding.ruleId
  const title = document.createElement('p')
  title.className = 'preflight-finding-title'
  title.textContent = `${finding.ruleLabel} · ${finding.severityLabel}`
  const meta = document.createElement('p')
  meta.textContent = `${finding.location} · ${finding.evidence}`
  const message = document.createElement('p')
  message.textContent = finding.message
  const fix = document.createElement('p')
  fix.className = 'preflight-finding-fix'
  fix.textContent = `Fix: ${finding.fix}`
  const rule = document.createElement('p')
  rule.className = 'preflight-finding-rule'
  rule.textContent = `Rule: ${finding.ruleId} · Check: ${finding.checkLabel} · ${PREFLIGHT_STATUS_LABELS[finding.status] ?? finding.status}`
  item.append(title, meta, message, fix, rule)
  return item
}

function renderPreflightGates(gateResult) {
  const summary = gateResult.summary
  const checkWord = (count) => (count === 1 ? 'check' : 'checks')
  if (summary.findingCount > 0) {
    preflightGatesStatus.textContent = `Gates blocked: ${summary.findingCount} blocking finding${summary.findingCount === 1 ? '' : 's'} across ${summary.failedChecks} failed ${checkWord(summary.failedChecks)}${summary.notCheckedChecks > 0 ? `; ${summary.notCheckedChecks} ${checkWord(summary.notCheckedChecks)} not checked` : ''}${summary.notApplicableChecks > 0 ? `; ${summary.notApplicableChecks} ${checkWord(summary.notApplicableChecks)} not applicable` : ''}.`
  } else if (summary.notCheckedChecks > 0) {
    preflightGatesStatus.textContent = `No blocking gate findings, but ${summary.notCheckedChecks} ${checkWord(summary.notCheckedChecks)} ${summary.notCheckedChecks === 1 ? 'is' : 'are'} not checked${summary.notApplicableChecks > 0 ? `; ${summary.notApplicableChecks} ${checkWord(summary.notApplicableChecks)} not applicable` : ''}.`
  } else if (summary.notApplicableChecks > 0) {
    preflightGatesStatus.textContent = `All applicable audience and suppression gates passed; ${summary.notApplicableChecks} ${checkWord(summary.notApplicableChecks)} not applicable.`
  } else {
    preflightGatesStatus.textContent =
      'All audience and suppression gates passed.'
  }

  const historical = gateResult.historicalEvidence
  if (historical) {
    preflightHistoricalEvidence.hidden = false
    preflightHistoricalEvidence.textContent = `Historical evidence from review version ${historical.versionId}: ${historical.total} accepted · ${historical.eligible} eligible · ${historical.excluded} excluded · ${formatSuppressionSnapshot(historical.suppression)}. Historical snapshots cannot satisfy current gates.`
  } else {
    preflightHistoricalEvidence.textContent = ''
    preflightHistoricalEvidence.hidden = true
  }

  preflightGateChecks.replaceChildren()
  for (const check of gateResult.checks) {
    preflightGateChecks.append(createPreflightCheckElement(check))
  }
  preflightGateFindings.replaceChildren()
  preflightGateNoFindings.hidden = gateResult.findings.length > 0
  preflightGateNoFindings.textContent =
    gateResult.findings.length === 0
      ? summary.notCheckedChecks > 0
        ? 'No blocking gate findings from the current state. Checks marked Not checked could not run.'
        : 'No blocking gate findings from the current state.'
      : ''
  for (const finding of gateResult.findings) {
    preflightGateFindings.append(createPreflightFindingElement(finding))
  }
}

function getReplacementPendingFlags(campaignId) {
  const active = campaignId === activeContextKey
  return {
    audienceReplacementPending:
      active && (audienceReadPending || Boolean(pendingMapping)),
    suppressionReplacementPending:
      active &&
      (suppressionReadPending ||
        Boolean(suppressionPreview) ||
        suppressionErrorLocked),
  }
}

function getPreflightGateResult(campaignId, state) {
  const pending = getReplacementPendingFlags(campaignId)
  return evaluatePreflightGates({
    currentAnalysis: state.currentAnalysis ?? null,
    activeSuppressionList: state.activeSuppressionList ?? null,
    activeSuppressionSummary: state.activeSuppressionSummary ?? null,
    requireSuppressionList: Boolean(state.requireSuppressionList),
    audienceReplacementPending: pending.audienceReplacementPending,
    suppressionReplacementPending: pending.suppressionReplacementPending,
    historicalEvidence: getHistoricalPreflightEvidence(state),
  })
}

function renderContentPreflight({ syncInputs = true } = {}) {
  const campaign = activeCampaignId
    ? getCampaign(workspace, activeCampaignId)
    : null
  const available = Boolean(
    campaign && !campaign.archived && !isCreatingCampaign,
  )
  contentPreflightEmpty.hidden = available
  contentPreflightForm.hidden = !available
  if (!available) {
    contentPreflightEmpty.textContent = isCreatingCampaign
      ? 'Save the campaign to edit its content and run preflight checks.'
      : 'Select a saved campaign to edit content and run preflight checks.'
    contentPreflightTracking.textContent = ''
    contentPreflightStatus.textContent = ''
    contentPreflightStale.textContent = ''
    contentPreflightStale.hidden = true
    contentPreflightResults.hidden = true
    contentPreflightChecks.replaceChildren()
    contentPreflightFindings.replaceChildren()
    contentPreflightNoFindings.textContent = ''
    contentPreflightNoFindings.hidden = true
    preflightGatesStatus.textContent = ''
    preflightHistoricalEvidence.textContent = ''
    preflightHistoricalEvidence.hidden = true
    preflightGateChecks.replaceChildren()
    preflightGateFindings.replaceChildren()
    preflightGateNoFindings.textContent = ''
    preflightGateNoFindings.hidden = true
    requireSuppressionListCheckbox.checked = false
    rerunContentPreflightButton.textContent = 'Run preflight checks'
    return
  }

  const state = getContextStateForCampaign(campaign.id)
  const draft = cloneContentDraft(state.contentDraft)
  const preflight = state.contentPreflight ?? null
  if (syncInputs) {
    for (const [field, input] of Object.entries(contentInputs)) {
      input.value = draft[field] ?? ''
    }
    requireSuppressionListCheckbox.checked = Boolean(
      state.requireSuppressionList,
    )
  }

  const gateResult = getPreflightGateResult(campaign.id, state)
  renderPreflightGates(gateResult)

  contentPreflightTracking.textContent = campaign.trackingId
    ? `Campaign tracking ID used for utm_campaign matching: ${campaign.trackingId}`
    : 'Campaign tracking ID is not set; the tracking match check will report Not checked.'
  rerunContentPreflightButton.textContent = preflight
    ? 'Rerun preflight checks'
    : 'Run preflight checks'

  if (!preflight) {
    contentPreflightStatus.textContent =
      'Content checks not run yet. Enter content and policy inputs, then choose Run preflight checks.'
    contentPreflightStale.textContent = ''
    contentPreflightStale.hidden = true
    contentPreflightResults.hidden = true
    contentPreflightChecks.replaceChildren()
    contentPreflightFindings.replaceChildren()
    contentPreflightNoFindings.textContent = ''
    contentPreflightNoFindings.hidden = true
    return
  }

  const stale =
    isPreflightResultStale(preflight, {
      content: {
        subject: draft.subject,
        previewText: draft.previewText,
        body: draft.body,
      },
      policy: {
        allowedHosts: draft.allowedHostsInput,
        requiredUtmTags: draft.requiredUtmTagsInput,
      },
      campaignTrackingId: campaign.trackingId,
    }) ||
    preflight.reviewVersionId !==
      (getCurrentReviewVersion(state.reviewHistory)?.versionId ?? null)
  contentPreflightStale.hidden = !stale
  const currentVersionId =
    getCurrentReviewVersion(state.reviewHistory)?.versionId ?? null
  contentPreflightStale.hidden = !stale
  contentPreflightStale.textContent = stale
    ? preflight.reviewVersionId !== currentVersionId
      ? `Content preflight results were run for review version ${preflight.reviewVersionId || '(none)'}, but the current version is ${currentVersionId || '(none)'}. Rerun checks to update findings and approval readiness.`
      : 'Content, policy, or campaign tracking ID changed since the last check. Rerun checks to update findings.'
    : ''

  const summary = preflight.summary
  const checkWord = (count) => (count === 1 ? 'check' : 'checks')
  if (summary.findingCount > 0) {
    contentPreflightStatus.textContent = `Content preflight found ${summary.findingCount} finding${summary.findingCount === 1 ? '' : 's'} across ${summary.failedChecks} failed ${checkWord(summary.failedChecks)}${summary.notCheckedChecks > 0 ? `; ${summary.notCheckedChecks} ${checkWord(summary.notCheckedChecks)} not checked` : ''}.`
  } else if (summary.notCheckedChecks > 0) {
    contentPreflightStatus.textContent = `No content findings from the last run, but ${summary.notCheckedChecks} ${checkWord(summary.notCheckedChecks)} could not run and ${summary.notCheckedChecks === 1 ? 'is' : 'are'} not checked.`
  } else {
    contentPreflightStatus.textContent = `Content preflight passed all ${preflight.checks.length} checks with no findings.`
  }

  contentPreflightResults.hidden = false
  contentPreflightChecks.replaceChildren()
  for (const check of preflight.checks) {
    contentPreflightChecks.append(createPreflightCheckElement(check))
  }

  contentPreflightFindings.replaceChildren()
  contentPreflightNoFindings.hidden = preflight.findings.length > 0
  contentPreflightNoFindings.textContent =
    preflight.findings.length === 0
      ? summary.notCheckedChecks > 0
        ? 'No content findings from the last preflight run. Checks marked Not checked could not run.'
        : 'No content findings from the last preflight run.'
      : ''
  for (const finding of preflight.findings) {
    contentPreflightFindings.append(createPreflightFindingElement(finding))
  }
}

function renderApprovalPanel({ syncInputs = true } = {}) {
  const campaign = activeCampaignId
    ? getCampaign(workspace, activeCampaignId)
    : null
  const available = Boolean(
    campaign && !campaign.archived && !isCreatingCampaign,
  )
  approvalEmpty.hidden = available
  approvalContent.hidden = !available
  if (!available) {
    approvalEmpty.textContent = isCreatingCampaign
      ? 'Save the campaign to create its first review version before approval.'
      : 'Select a saved campaign to review its current version for approval.'
    approvalCurrentVersion.textContent = ''
    approvalStatus.textContent = ''
    approvalStatus.dataset.approved = 'false'
    approvalReviewerLabelInput.value = ''
    approveVersionButton.disabled = true
    approvalUnavailable.hidden = true
    approvalUnavailableReasons.replaceChildren()
    approvalHistoryList.replaceChildren()
    approvalHistoryEmpty.textContent =
      'No simulated approvals recorded for this campaign yet.'
    approvalHistoryEmpty.hidden = false
    return
  }

  const state = getContextStateForCampaign(campaign.id)
  const draft = cloneContentDraft(state.contentDraft)
  const currentVersion = getCurrentReviewVersion(state.reviewHistory)
  const approvalHistoryValue =
    state.approvalHistory ?? createApprovalHistory()
  if (syncInputs) {
    approvalReviewerLabelInput.value = state.approvalReviewerLabel ?? ''
  }
  const reviewerLabel = syncInputs
    ? state.approvalReviewerLabel ?? ''
    : approvalReviewerLabelInput.value
  const pending = getReplacementPendingFlags(campaign.id)
  const existingApproval = currentVersion
    ? getApprovalForVersion(approvalHistoryValue, currentVersion.versionId)
    : null
  const readiness = evaluateApprovalReadiness({
    campaign,
    currentVersion,
    contentDraft: draft,
    requireSuppressionList: Boolean(state.requireSuppressionList),
    contentPreflight: state.contentPreflight ?? null,
    gateResult: getPreflightGateResult(campaign.id, state),
    audienceReplacementPending: pending.audienceReplacementPending,
    suppressionReplacementPending: pending.suppressionReplacementPending,
    reviewerLabel,
    existingApproval,
  })

  approvalCurrentVersion.textContent = currentVersion
    ? `Current review version: ${currentVersion.versionId}`
    : 'No review version recorded yet.'
  if (existingApproval) {
    const currentStateApproved = readiness.prerequisitesSatisfied
    approvalStatus.dataset.approved = currentStateApproved ? 'true' : 'false'
    if (currentStateApproved) {
      approvalStatus.textContent = `Current state matches the simulated approval for version ${existingApproval.versionId} by ${existingApproval.reviewerLabel}. Reviewer label is not verified.`
    } else {
      approvalStatus.textContent = `Current state is not approved. Version ${existingApproval.versionId} retains a historical simulated approval by ${existingApproval.reviewerLabel} at ${existingApproval.approvedAt}, but the current state cannot be approved until the reasons below are resolved.`
    }
  } else if (currentVersion) {
    approvalStatus.dataset.approved = 'false'
    approvalStatus.textContent = `Current version ${currentVersion.versionId} is not approved. Fresh approval is required for this version.`
  } else {
    approvalStatus.dataset.approved = 'false'
    approvalStatus.textContent =
      'Approval requires a saved review version and passing checks.'
  }

  const displayReasons = existingApproval
    ? readiness.prerequisitesSatisfied
      ? readiness.reasons.filter((reason) =>
          reason.includes('already has a simulated approval'),
        )
      : readiness.prerequisiteReasons
    : readiness.reasons
  approveVersionButton.disabled = !readiness.available
  approvalUnavailable.hidden = displayReasons.length === 0
  approvalUnavailableReasons.replaceChildren()
  for (const reason of displayReasons) {
    const item = document.createElement('li')
    item.textContent = reason
    approvalUnavailableReasons.append(item)
  }

  approvalHistoryList.replaceChildren()
  const approvals = approvalHistoryValue.approvals ?? []
  approvalHistoryEmpty.hidden = approvals.length > 0
  approvalHistoryEmpty.textContent =
    'No simulated approvals recorded for this campaign yet.'
  for (const approval of approvals) {
    const item = document.createElement('li')
    item.className = 'approval-history-item'
    item.dataset.approvalId = approval.approvalId
    item.dataset.versionId = approval.versionId
    const title = document.createElement('p')
    title.className = 'approval-history-title'
    title.textContent = `${approval.simulatedLabel ?? SIMULATED_APPROVAL_LABEL} · ${approval.versionId} · Reviewer: ${approval.reviewerLabel}`
    const meta = document.createElement('p')
    meta.className = 'approval-history-meta'
    const counts = approval.audienceCounts ?? {}
    const displayCount = (value) =>
      value === null || value === undefined ? '—' : String(value)
    meta.textContent = `Approved ${approval.approvedAt} · ${displayCount(counts.total)} accepted · ${displayCount(counts.eligible)} eligible · ${displayCount(counts.excluded)} excluded · ${displayCount(counts.readiness)}% readiness · ${approval.rulesetVersion || 'no ruleset'} · ${formatSuppressionSnapshot(approval.suppression)} · Simulated local approval; reviewer label not verified.`
    const downloadButton = document.createElement('button')
    downloadButton.type = 'button'
    downloadButton.className = 'button secondary approval-download-button'
    downloadButton.textContent = 'Download review summary'
    downloadButton.dataset.approvalId = approval.approvalId
    downloadButton.dataset.versionId = approval.versionId
    downloadButton.addEventListener('click', () =>
      downloadReviewSummary(approval),
    )
    const details = document.createElement('details')
    details.className = 'approval-check-details'
    const summary = document.createElement('summary')
    summary.textContent = `Recorded check outcomes (${approval.checkOutcomes.length})`
    const list = document.createElement('ul')
    list.className = 'approval-check-list'
    for (const check of approval.checkOutcomes) {
      const checkItem = document.createElement('li')
      const scopeLabel = check.scope === 'gate' ? 'Gate' : 'Content'
      checkItem.textContent = `${scopeLabel} · ${check.label}: ${PREFLIGHT_STATUS_LABELS[check.status] ?? check.status} — ${check.message}`
      list.append(checkItem)
    }
    details.append(summary, list)
    item.append(title, meta, downloadButton, details)
    approvalHistoryList.append(item)
  }
}

function approveCurrentVersion() {
  if (isCreatingCampaign || !activeCampaignId) return
  const campaign = getCampaign(workspace, activeCampaignId)
  if (!campaign || campaign.archived) return
  const state = getContextStateForCampaign(campaign.id)
  const currentVersion = getCurrentReviewVersion(state.reviewHistory)
  if (!currentVersion) {
    renderApprovalPanel({ syncInputs: false })
    return
  }
  const draft = cloneContentDraft(state.contentDraft)
  const pending = getReplacementPendingFlags(campaign.id)
  const existingApproval = getApprovalForVersion(
    state.approvalHistory,
    currentVersion.versionId,
  )
  const reviewerLabel = approvalReviewerLabelInput.value
  const readiness = evaluateApprovalReadiness({
    campaign,
    currentVersion,
    contentDraft: draft,
    requireSuppressionList: Boolean(state.requireSuppressionList),
    contentPreflight: state.contentPreflight ?? null,
    gateResult: getPreflightGateResult(campaign.id, state),
    audienceReplacementPending: pending.audienceReplacementPending,
    suppressionReplacementPending: pending.suppressionReplacementPending,
    reviewerLabel,
    existingApproval,
  })
  if (!readiness.available) {
    renderApprovalPanel({ syncInputs: false })
    return
  }
  const result = recordVersionApproval(
    state.approvalHistory ?? createApprovalHistory(),
    {
      campaignId: campaign.id,
      versionId: currentVersion.versionId,
      reviewerLabel,
      approvedAt: new Date().toISOString(),
      versionSnapshot: currentVersion,
      checkOutcomes: readiness.checkOutcomes,
    },
  )
  if (!result.ok) {
    renderApprovalPanel({ syncInputs: false })
    return
  }
  saveCampaignContentState(campaign.id, {
    approvalHistory: result.history,
    approvalReviewerLabel: reviewerLabel,
  })
  renderWorkspace()
  workspaceStatus.textContent = `${SIMULATED_APPROVAL_LABEL} recorded for ${campaign.id} version ${currentVersion.versionId}.`
}

function refreshPreflightUI() {
  if (!workspaceView.hidden) {
    renderWorkspace()
  } else {
    renderContentPreflight()
  }
}

function createSampleContextState(campaign, counters = sampleIdentityCounters) {
  const analysis = analyzeSampleAudience()
  const state = createAudienceContextState()
  if (!analysis.ok) return state
  const metadata = createImportMetadata({
    source: 'sample',
    fileName: null,
    headers: analysis.headers,
    recordCount: analysis.metrics.total,
  })
  const baseAnalysis = { ...analysis, importMetadata: metadata }
  state.currentBaseAnalysis = baseAnalysis
  state.currentAnalysis = baseAnalysis
  state.statusMessage = 'Sample audience loaded.'
  state.contentDraft = createSampleContentDraft()
  state.requireSuppressionList = false
  state.lastAcceptedAudience = createAcceptedAudienceEvidence({
    importMetadata: metadata,
    revision: 0,
    metrics: analysis.metrics,
    suppression: { state: 'none', version: null },
    rulesetVersion: getRulesetVersion({ requireSource: false }),
  })
  const historySeeds = createSampleHistorySeeds(counters)
  const snapshotResult = appendReviewSnapshot(
    historySeeds.reviewHistory,
    buildSnapshotInput(campaign, state),
  )
  state.reviewHistory = snapshotResult.history
  const draft = cloneContentDraft(state.contentDraft)
  const preflight = evaluateContentPreflight({
    content: {
      subject: draft.subject,
      previewText: draft.previewText,
      body: draft.body,
    },
    policy: {
      allowedHosts: draft.allowedHostsInput,
      requiredUtmTags: draft.requiredUtmTagsInput,
    },
    campaignTrackingId: campaign.trackingId,
  })
  state.contentPreflight = {
    ...preflight,
    reviewVersionId: snapshotResult.snapshot?.versionId ?? null,
  }
  state.approvalHistory = historySeeds.approvalHistory
  state.approvalReviewerLabel = ''
  return state
}

function handleLoadSampleCampaign() {
  const result = loadSampleCampaign(workspace, createSampleCampaignInput())
  if (!result.ok) {
    workspaceStatus.textContent = result.errors[0].message
    return
  }
  workspace = result.workspace
  let sampleState = getContext(contextStore, SAMPLE_CAMPAIGN_ID)
  if (result.created || !sampleState) {
    sampleState = createSampleContextState(
      result.campaign,
      sampleIdentityCounters,
    )
    sampleIdentityCounters = captureSampleIdentityCounters(
      sampleIdentityCounters,
      sampleState,
    )
    setContext(contextStore, SAMPLE_CAMPAIGN_ID, sampleState)
    selectedPriorVersionByCampaign.delete(SAMPLE_CAMPAIGN_ID)
  } else {
    sampleIdentityCounters = captureSampleIdentityCounters(
      sampleIdentityCounters,
      sampleState,
    )
  }
  activeCampaignId = SAMPLE_CAMPAIGN_ID
  isCreatingCampaign = false
  fillCampaignForm(result.campaign)
  showView('workspace')
  renderWorkspace()
  if (result.created) {
    workspaceStatus.textContent = `Loaded sample campaign ${SAMPLE_CAMPAIGN_ID}. Open Campaign preflight and fix the intentional blocker: replace ${SAMPLE_BLOCKER_TOKEN} with ${SAMPLE_BLOCKER_FIX}, then rerun checks.`
  } else if (result.restoredFromArchive) {
    workspaceStatus.textContent = `Restored and reopened sample campaign ${SAMPLE_CAMPAIGN_ID} without creating a duplicate.`
  } else {
    workspaceStatus.textContent = `Reopened existing sample campaign ${SAMPLE_CAMPAIGN_ID} without creating a duplicate.`
  }
}

function handleResetDemo() {
  if (activeContextKey === SAMPLE_CAMPAIGN_ID) {
    switchContext(STANDALONE_CONTEXT_KEY)
  }
  const sampleState = getContext(contextStore, SAMPLE_CAMPAIGN_ID)
  if (sampleState) {
    sampleIdentityCounters = captureSampleIdentityCounters(
      sampleIdentityCounters,
      sampleState,
    )
  }
  const result = resetSampleCampaign(workspace)
  workspace = result.workspace
  contextStore.contexts.delete(SAMPLE_CAMPAIGN_ID)
  selectedPriorVersionByCampaign.delete(SAMPLE_CAMPAIGN_ID)
  if (activeCampaignId === SAMPLE_CAMPAIGN_ID) {
    activeCampaignId = null
    isCreatingCampaign = false
    clearCampaignForm()
  }
  renderWorkspace()
  workspaceStatus.textContent = result.removed
    ? `Reset demo state for ${SAMPLE_CAMPAIGN_ID}. Other campaigns and the standalone validator were not changed.`
    : 'No sample campaign was loaded. Other campaigns and the standalone validator were not changed.'
}

function duplicateCampaignById(id) {
  const result = duplicateCampaign(workspace, id)
  if (!result.ok) {
    workspaceStatus.textContent = result.errors[0].message
    return
  }
  workspace = result.workspace
  ensureContext(contextStore, result.campaign.id)
  recordSnapshotForCampaignState(result.campaign.id)
  activeCampaignId = result.campaign.id
  isCreatingCampaign = false
  fillCampaignForm(result.campaign)
  renderWorkspace()
  workspaceStatus.textContent = `Duplicated ${id} as ${result.campaign.id}.`
}

function archiveCampaignById(id) {
  const result = archiveCampaign(workspace, id)
  if (!result.ok) {
    workspaceStatus.textContent = result.errors[0].message
    return
  }
  workspace = result.workspace
  if (activeCampaignId === id) {
    activeCampaignId = null
    isCreatingCampaign = false
    clearCampaignForm()
  }
  if (activeContextKey === id) {
    switchContext(STANDALONE_CONTEXT_KEY)
  }
  renderWorkspace()
  workspaceStatus.textContent = `Archived ${id}.`
}

function restoreCampaignById(id) {
  const result = restoreCampaign(workspace, id)
  if (!result.ok) {
    workspaceStatus.textContent = result.errors[0].message
    return
  }
  workspace = result.workspace
  ensureContext(contextStore, id)
  activeCampaignId = id
  isCreatingCampaign = false
  switchContext(id)
  const restoredCampaign = getCampaign(workspace, id)
  if (restoredCampaign) fillCampaignForm(restoredCampaign)
  renderWorkspace()
  workspaceStatus.textContent = `Restored ${id}.`
}

showValidatorButton.addEventListener('click', () => {
  if (activeContextKey !== STANDALONE_CONTEXT_KEY) {
    switchContext(STANDALONE_CONTEXT_KEY)
  }
  showView('validator')
  updateContextBanner()
})

showWorkspaceButton.addEventListener('click', () => {
  showView('workspace')
  renderWorkspace()
})

manageCampaignAudienceButton.addEventListener('click', () => {
  if (!activeCampaignId) return
  const campaign = getCampaign(workspace, activeCampaignId)
  if (!campaign || campaign.archived) return
  discardUnsavedWorkspaceEditor()
  if (activeContextKey !== campaign.id) {
    switchContext(campaign.id)
  }
  showView('validator')
  updateContextBanner()
})

returnToCampaignButton.addEventListener('click', () => {
  if (activeContextKey === STANDALONE_CONTEXT_KEY) return
  const campaign = getCampaign(workspace, activeContextKey)
  if (!campaign || campaign.archived) return
  activeCampaignId = campaign.id
  isCreatingCampaign = false
  fillCampaignForm(campaign)
  showView('workspace')
  renderWorkspace()
  workspaceStatus.textContent = `Returned to ${campaign.id}.`
})

loadSampleCampaignButton.addEventListener('click', handleLoadSampleCampaign)
resetDemoButton.addEventListener('click', handleResetDemo)

createCampaignButton.addEventListener('click', () => {
  isCreatingCampaign = true
  activeCampaignId = null
  clearCampaignForm()
  campaignEditorId.textContent = 'New campaign (internal ID assigned on save)'
  renderWorkspace()
  workspaceStatus.textContent = 'Enter campaign details and choose Save campaign.'
  campaignInputs.name.focus()
})

campaignForm.addEventListener('submit', (event) => {
  event.preventDefault()
  const input = readCampaignForm()
  if (isCreatingCampaign) {
    const result = createCampaign(workspace, input)
    if (!result.ok) {
      showCampaignErrors(result.errors)
      return
    }
    workspace = result.workspace
    ensureContext(contextStore, result.campaign.id)
    recordSnapshotForCampaignState(result.campaign.id)
    activeCampaignId = result.campaign.id
    isCreatingCampaign = false
    fillCampaignForm(result.campaign)
    renderWorkspace()
    workspaceStatus.textContent = `Created ${result.campaign.id}.`
    return
  }
  if (activeCampaignId) {
    const result = updateCampaign(workspace, activeCampaignId, input)
    if (!result.ok) {
      showCampaignErrors(result.errors)
      return
    }
    workspace = result.workspace
    recordSnapshotForCampaignState(activeCampaignId)
    fillCampaignForm(result.campaign)
    updateContextBanner()
    renderWorkspace()
    workspaceStatus.textContent = `Saved ${result.campaign.id}.`
  }
})

duplicateCampaignButton.addEventListener('click', () => {
  if (activeCampaignId) duplicateCampaignById(activeCampaignId)
})

archiveCampaignButton.addEventListener('click', () => {
  if (activeCampaignId) archiveCampaignById(activeCampaignId)
})

reviewPriorVersionSelect.addEventListener('change', () => {
  if (!activeCampaignId) return
  selectedPriorVersionByCampaign.set(
    activeCampaignId,
    reviewPriorVersionSelect.value,
  )
  const campaign = getCampaign(workspace, activeCampaignId)
  if (!campaign) return
  const state = getContextStateForCampaign(campaign.id)
  renderReviewHistory(campaign, state.reviewHistory, state)
})

setBaselineButton.addEventListener('click', captureComparisonBaseline)

clearBaselineButton.addEventListener('click', () => {
  comparisonBaseline = null
  renderComparisonPanel()
})

undoCorrectionButton.addEventListener('click', undoLastCorrection)
resetCorrectionsButton.addEventListener('click', resetAllCorrections)

requireSourceCheckbox.addEventListener('change', () => {
  if (audienceReadPending || suppressionLocked || pendingMapping) {
    requireSourceCheckbox.checked = requireAcquisitionSource
    return
  }
  requireAcquisitionSource = requireSourceCheckbox.checked
  if (currentBaseAnalysis) {
    recomputeEffectiveAnalysis()
    renderActiveDashboard()
  } else {
    renderRulesPanel()
    renderComparisonPanel()
  }
  recordActiveAudienceChange()
})

for (const button of sectionNavButtons) {
  button.addEventListener('click', () => {
    showAudienceSection(button.dataset.section)
  })
}

for (const [field, input] of Object.entries(contentInputs)) {
  input.addEventListener('input', () => {
    if (isCreatingCampaign || !activeCampaignId) return
    const campaign = getCampaign(workspace, activeCampaignId)
    if (!campaign || campaign.archived) return
    updateCampaignContentDraft(campaign.id, field, input.value)
    renderContentPreflight({ syncInputs: false })
    renderApprovalPanel({ syncInputs: false })
  })
  input.addEventListener('change', () => {
    if (isCreatingCampaign || !activeCampaignId) return
    const campaign = getCampaign(workspace, activeCampaignId)
    if (!campaign || campaign.archived) return
    recordSnapshotForCampaignState(campaign.id)
    refreshPreflightUI()
  })
}

requireSuppressionListCheckbox.addEventListener('change', () => {
  if (isCreatingCampaign || !activeCampaignId) return
  const campaign = getCampaign(workspace, activeCampaignId)
  if (!campaign || campaign.archived) return
  saveCampaignContentState(campaign.id, {
    requireSuppressionList: requireSuppressionListCheckbox.checked,
  })
  recordSnapshotForCampaignState(campaign.id)
  refreshPreflightUI()
})

approvalReviewerLabelInput.addEventListener('input', () => {
  if (isCreatingCampaign || !activeCampaignId) return
  const campaign = getCampaign(workspace, activeCampaignId)
  if (!campaign || campaign.archived) return
  saveCampaignContentState(campaign.id, {
    approvalReviewerLabel: approvalReviewerLabelInput.value,
  })
  renderApprovalPanel({ syncInputs: false })
})

htmlPreviewInput.addEventListener('input', () => {
  if (isCreatingCampaign || !activeCampaignId) return
  const campaign = getCampaign(workspace, activeCampaignId)
  if (!campaign || campaign.archived) return
  updateCampaignHtmlPreview(campaign.id, htmlPreviewInput.value)
  renderHtmlPreviewPanel({ syncInput: false })
})

approveVersionButton.addEventListener('click', approveCurrentVersion)
rerunContentPreflightButton.addEventListener('click', runContentPreflight)

renderSuppressionPanel()
renderComparisonPanel()
renderCorrectionsPanel()
renderDuplicateReviewPanel()
renderRulesPanel()
showAudienceSection('overview')
renderWorkspace()
