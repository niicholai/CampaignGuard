import { ISSUE } from './validation.js'

export const DISPOSITION = {
  ELIGIBLE: 'eligible',
  SUPPRESSED: 'suppressed',
  CONSENT_NOT_CONFIRMED: 'consent_not_confirmed',
  INVALID_REQUIRED_DATA: 'invalid_required_data',
  EXCLUDED_BY_DUPLICATE_REVIEW: 'excluded_by_duplicate_review',
  DUPLICATE_EMAIL: 'duplicate_email',
  NEEDS_REVIEW: 'needs_review',
}

export const DISPOSITION_LABELS = {
  eligible: 'Eligible',
  suppressed: 'Suppressed',
  consent_not_confirmed: 'Consent not confirmed',
  invalid_required_data: 'Invalid or missing required contact data',
  excluded_by_duplicate_review: 'Excluded by duplicate review',
  duplicate_email: 'Duplicate email',
  needs_review: 'Needs review',
}

export const PRIMARY_DISPOSITION_ORDER = [
  DISPOSITION.ELIGIBLE,
  DISPOSITION.SUPPRESSED,
  DISPOSITION.CONSENT_NOT_CONFIRMED,
  DISPOSITION.INVALID_REQUIRED_DATA,
  DISPOSITION.EXCLUDED_BY_DUPLICATE_REVIEW,
  DISPOSITION.DUPLICATE_EMAIL,
  DISPOSITION.NEEDS_REVIEW,
]

const INVALID_DATA_ISSUES = [
  ISSUE.MISSING_EMAIL,
  ISSUE.INVALID_EMAIL,
  ISSUE.MISSING_FIRST_NAME,
  ISSUE.MISSING_ACQUISITION_SOURCE,
]

export function getPrimaryDisposition(record) {
  const issues = Array.isArray(record.issues) ? record.issues : []
  if (issues.includes(ISSUE.SUPPRESSED)) {
    return { id: DISPOSITION.SUPPRESSED, label: DISPOSITION_LABELS.suppressed }
  }
  if (record.eligible) {
    return { id: DISPOSITION.ELIGIBLE, label: DISPOSITION_LABELS.eligible }
  }

  if (issues.includes(ISSUE.CONSENT_NOT_CONFIRMED)) {
    return {
      id: DISPOSITION.CONSENT_NOT_CONFIRMED,
      label: DISPOSITION_LABELS.consent_not_confirmed,
    }
  }
  if (INVALID_DATA_ISSUES.some((issue) => issues.includes(issue))) {
    return {
      id: DISPOSITION.INVALID_REQUIRED_DATA,
      label: DISPOSITION_LABELS.invalid_required_data,
    }
  }
  if (issues.includes(ISSUE.DUPLICATE_EMAIL)) {
    if (issues.includes(ISSUE.EXCLUDED_BY_DUPLICATE_REVIEW)) {
      return {
        id: DISPOSITION.EXCLUDED_BY_DUPLICATE_REVIEW,
        label: DISPOSITION_LABELS.excluded_by_duplicate_review,
      }
    }
    return {
      id: DISPOSITION.DUPLICATE_EMAIL,
      label: DISPOSITION_LABELS.duplicate_email,
    }
  }

  if (issues.includes(ISSUE.EXCLUDED_BY_DUPLICATE_REVIEW)) {
    return {
      id: DISPOSITION.EXCLUDED_BY_DUPLICATE_REVIEW,
      label: DISPOSITION_LABELS.excluded_by_duplicate_review,
    }
  }

  return {
    id: DISPOSITION.NEEDS_REVIEW,
    label: DISPOSITION_LABELS.needs_review,
  }
}

export function reconcileRecords(records) {
  const totals = {}
  for (const id of PRIMARY_DISPOSITION_ORDER) totals[id] = 0

  const issueCounts = {}
  for (const issue of Object.values(ISSUE)) issueCounts[issue] = 0

  const reconciledRecords = records.map((record) => {
    const disposition = getPrimaryDisposition(record)
    totals[disposition.id] += 1
    for (const issue of record.issues ?? []) {
      issueCounts[issue] = (issueCounts[issue] ?? 0) + 1
    }
    return { ...record, disposition }
  })

  return {
    records: reconciledRecords,
    totals,
    issueCounts,
    acceptedCount: records.length,
  }
}
