export const ISSUE = {
  MISSING_EMAIL: 'Missing email',
  INVALID_EMAIL: 'Invalid email',
  DUPLICATE_EMAIL: 'Duplicate email',
  MISSING_FIRST_NAME: 'Missing first name',
  MISSING_ACQUISITION_SOURCE: 'Missing acquisition source',
  CONSENT_NOT_CONFIRMED: 'Marketing consent not confirmed',
  SUPPRESSED: 'Suppressed',
  EXCLUDED_BY_DUPLICATE_REVIEW: 'Excluded by duplicate review',
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function text(value) {
  return value === undefined || value === null ? '' : String(value)
}

export function normalizeEmail(value) {
  return text(value).trim().toLowerCase()
}

export function isValidEmail(value) {
  return EMAIL_PATTERN.test(text(value).trim())
}

export function validateRecords(records, options = {}) {
  const requireSource = Boolean(options.requireSource)
  const emailCounts = new Map()
  for (const record of records) {
    const email = normalizeEmail(record.values.email)
    if (email === '') continue
    emailCounts.set(email, (emailCounts.get(email) ?? 0) + 1)
  }

  const duplicateEmails = new Set()
  for (const [email, count] of emailCounts) {
    if (count >= 2) duplicateEmails.add(email)
  }

  return records.map((record) => {
    const issues = []
    const rawEmail = text(record.values.email).trim()
    const email = normalizeEmail(record.values.email)

    if (email === '') {
      issues.push(ISSUE.MISSING_EMAIL)
    } else if (!isValidEmail(rawEmail)) {
      issues.push(ISSUE.INVALID_EMAIL)
    }

    if (email !== '' && duplicateEmails.has(email)) {
      issues.push(ISSUE.DUPLICATE_EMAIL)
    }

    if (text(record.values.first_name).trim() === '') {
      issues.push(ISSUE.MISSING_FIRST_NAME)
    }

    if (
      requireSource &&
      text(record.values.source).trim() === ''
    ) {
      issues.push(ISSUE.MISSING_ACQUISITION_SOURCE)
    }

    if (text(record.values.marketing_consent).trim().toLowerCase() !== 'yes') {
      issues.push(ISSUE.CONSENT_NOT_CONFIRMED)
    }

    return {
      ...record,
      issues,
      eligible: issues.length === 0,
    }
  })
}

export function computeMetrics(evaluations) {
  const total = evaluations.length
  const eligible = evaluations.filter((record) => record.eligible).length
  return {
    total,
    eligible,
    flagged: total - eligible,
    readiness: total === 0 ? 0 : Math.round((eligible / total) * 100),
  }
}
