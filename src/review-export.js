export const REVIEW_SUMMARY_REPORT_TYPE = 'campaignguard-review-summary'
export const REVIEW_SUMMARY_SCHEMA_VERSION = '1.0'
export const REVIEW_SUMMARY_SIMULATED_LABEL = 'Simulated approval'
export const REVIEW_SUMMARY_REVIEWER_STATUS = 'unverified'

export const REVIEW_SUMMARY_ALLOWLIST = Object.freeze({
  topLevel: Object.freeze([
    'reportType',
    'schemaVersion',
    'approvalId',
    'campaignId',
    'versionId',
    'reviewerLabel',
    'reviewerLabelStatus',
    'approvedAt',
    'simulated',
    'simulatedLabel',
    'audienceCounts',
    'rulesetVersion',
    'suppression',
    'checks',
  ]),
  audienceCounts: Object.freeze(['total', 'eligible', 'excluded', 'readiness']),
  suppression: Object.freeze(['state', 'version']),
  check: Object.freeze(['id', 'scope', 'status']),
})

const FILENAME_ALLOWED =
  'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-'

function sanitizeFilenamePart(value) {
  let result = ''
  for (const character of String(value ?? '')) {
    result += FILENAME_ALLOWED.includes(character) ? character : '_'
  }
  return result === '' ? 'unknown' : result
}

function normalizeCount(value) {
  if (value === null || value === undefined) return null
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? Math.round(number) : null
}

function normalizeSuppression(suppression) {
  const state =
    suppression?.state === 'empty' || suppression?.state === 'active'
      ? suppression.state
      : 'none'
  return {
    state,
    version:
      state === 'none'
        ? null
        : Number.isFinite(Number(suppression?.version))
          ? Number(suppression.version)
          : 0,
  }
}

function normalizeCheckOutcome(check = {}) {
  return {
    id: String(check.id ?? ''),
    scope: check.scope === 'gate' ? 'gate' : 'content',
    status: String(check.status ?? ''),
  }
}

function hasRequiredApprovalFields(approval) {
  return Boolean(
    approval &&
      approval.simulated === true &&
      String(approval.approvalId ?? '').trim() !== '' &&
      String(approval.campaignId ?? '').trim() !== '' &&
      String(approval.versionId ?? '').trim() !== '' &&
      String(approval.reviewerLabel ?? '').trim() !== '' &&
      String(approval.approvedAt ?? '').trim() !== '',
  )
}

export function createReviewSummaryReport(approval) {
  if (!hasRequiredApprovalFields(approval)) return null
  const counts = approval.audienceCounts ?? {}
  const checks = Array.isArray(approval.checkOutcomes)
    ? approval.checkOutcomes.map(normalizeCheckOutcome)
    : []
  return {
    reportType: REVIEW_SUMMARY_REPORT_TYPE,
    schemaVersion: REVIEW_SUMMARY_SCHEMA_VERSION,
    approvalId: String(approval.approvalId),
    campaignId: String(approval.campaignId),
    versionId: String(approval.versionId),
    reviewerLabel: String(approval.reviewerLabel).trim(),
    reviewerLabelStatus: REVIEW_SUMMARY_REVIEWER_STATUS,
    approvedAt: String(approval.approvedAt),
    simulated: true,
    simulatedLabel: REVIEW_SUMMARY_SIMULATED_LABEL,
    audienceCounts: {
      total: normalizeCount(counts.total),
      eligible: normalizeCount(counts.eligible),
      excluded: normalizeCount(counts.excluded),
      readiness: normalizeCount(counts.readiness),
    },
    rulesetVersion: String(approval.rulesetVersion ?? ''),
    suppression: normalizeSuppression(approval.suppression),
    checks,
  }
}

export function serializeReviewSummaryReport(approval) {
  const report = createReviewSummaryReport(approval)
  if (!report) return null
  return `${JSON.stringify(report, null, 2)}\n`
}

export function getReviewSummaryFilename(approval) {
  if (!approval) return null
  const campaignId = sanitizeFilenamePart(approval.campaignId)
  const versionId = sanitizeFilenamePart(approval.versionId)
  const approvalId = sanitizeFilenamePart(approval.approvalId)
  return `campaignguard-review-summary-${campaignId}-${versionId}-${approvalId}.json`
}
