import { parseCsvStructure } from './csv.js'
import {
  ISSUE,
  computeMetrics,
  isValidEmail,
  normalizeEmail,
} from './validation.js'
import { countSegments } from './segments.js'

export const GENERIC_SUPPRESSION_REASON = 'Suppressed'

function failure(code, message, recordNumber) {
  return {
    ok: false,
    error: {
      code,
      message,
      ...(recordNumber !== undefined ? { recordNumber } : {}),
    },
  }
}

function compareNumberSets(left, right) {
  if (left.length !== right.length) return false
  return left.every((value, index) => value === right[index])
}

export function parseSuppressionList(input) {
  const structure = parseCsvStructure(input)
  if (!structure.ok) return structure

  const hasEmail = structure.headers.includes('email')
  const hasContactId = structure.headers.includes('contact_id')
  if (!hasEmail && !hasContactId) {
    return failure(
      'MISSING_IDENTIFIER_HEADER',
      'Suppression list must include an "email" or "contact_id" header.',
    )
  }

  const hasReason = structure.headers.includes('reason')
  const rows = []
  const normalizedEmails = []
  const reasons = []

  for (const record of structure.records) {
    const rawEmail = hasEmail ? String(record.values.email ?? '') : ''
    const trimmedEmail = rawEmail.trim()
    if (trimmedEmail !== '' && !isValidEmail(trimmedEmail)) {
      return failure(
        'INVALID_EMAIL',
        `Record ${record.number}: email is invalid.`,
        record.number,
      )
    }

    const rawContactId = hasContactId
      ? String(record.values.contact_id ?? '')
      : ''
    const contactId = rawContactId.trim()

    if (trimmedEmail === '' && contactId === '') {
      return failure(
        'MISSING_IDENTIFIER',
        `Record ${record.number}: row must include a nonblank email or contact_id.`,
        record.number,
      )
    }

    const normalized = trimmedEmail === '' ? '' : normalizeEmail(rawEmail)
    const reason = hasReason
      ? String(record.values.reason ?? '').trim()
      : ''
    rows.push({
      number: record.number,
      values: record.values,
      email: trimmedEmail,
      normalizedEmail: normalized,
      contactId,
      reason,
    })
    if (normalized !== '' && !normalizedEmails.includes(normalized)) {
      normalizedEmails.push(normalized)
    }
    if (reason !== '' && !reasons.includes(reason)) {
      reasons.push(reason)
    }
  }

  return {
    ok: true,
    headers: structure.headers,
    hasEmail,
    hasContactId,
    hasReason,
    identifierMode:
      hasEmail && hasContactId
        ? 'mixed'
        : hasContactId
          ? 'contact_id'
          : 'email',
    rows,
    normalizedEmails,
    reasons,
  }
}

export function getSuppressionReasons(list) {
  if (list && Array.isArray(list.reasons) && list.reasons.length > 0) {
    return list.reasons
  }
  return [GENERIC_SUPPRESSION_REASON]
}

export function analyzeSuppressionMatches(suppressionList, records) {
  const emailMap = new Map()
  const idMap = new Map()

  for (const record of records ?? []) {
    const currentEmail = normalizeEmail(record.values?.email)
    const originalEmail = normalizeEmail(record.originalEmail)
    const emails = new Set()
    if (currentEmail !== '') emails.add(currentEmail)
    if (originalEmail !== '') emails.add(originalEmail)
    for (const email of emails) {
      if (!emailMap.has(email)) emailMap.set(email, [])
      emailMap.get(email).push(record.number)
    }

    const contactId = String(record.values?.contact_id ?? '').trim()
    if (contactId !== '') {
      if (!idMap.has(contactId)) idMap.set(contactId, [])
      idMap.get(contactId).push(record.number)
    }
  }

  const rows = (suppressionList?.rows ?? []).map((row) => {
    const emailMatches = row.normalizedEmail
      ? [...(emailMap.get(row.normalizedEmail) ?? [])].sort(
          (left, right) => left - right,
        )
      : []
    const idMatches = row.contactId
      ? [...(idMap.get(row.contactId) ?? [])].sort(
          (left, right) => left - right,
        )
      : []

    const bothSupplied = row.email !== '' && row.contactId !== ''
    const atLeastOneMatched =
      emailMatches.length > 0 || idMatches.length > 0
    const setsDiffer = !compareNumberSets(emailMatches, idMatches)
    const conflict = bothSupplied && atLeastOneMatched && setsDiffer
    const ambiguousId = idMatches.length > 1
    const matchedRecordNumbers = [
      ...new Set([...emailMatches, ...idMatches]),
    ].sort((left, right) => left - right)
    const status =
      conflict || ambiguousId
        ? 'conflict'
        : matchedRecordNumbers.length > 0
          ? 'matched'
          : 'unmatched'

    return {
      number: row.number,
      email: row.email,
      normalizedEmail: row.normalizedEmail,
      contactId: row.contactId,
      conflict,
      ambiguousId,
      status,
      matchedByEmail: emailMatches.length > 0,
      matchedById: idMatches.length > 0,
      emailMatches,
      idMatches,
      matchedRecordNumbers,
    }
  })

  let matchedSourceRowCount = 0
  let unmatchedSourceRowCount = 0
  let conflictSourceRowCount = 0
  for (const row of rows) {
    if (row.status === 'conflict') conflictSourceRowCount += 1
    else if (row.status === 'matched') matchedSourceRowCount += 1
    else unmatchedSourceRowCount += 1
  }

  const affectedRecordNumbers = [
    ...new Set(rows.flatMap((row) => row.matchedRecordNumbers)),
  ].sort((left, right) => left - right)

  return {
    rows,
    matchedSourceRowCount,
    unmatchedSourceRowCount,
    conflictSourceRowCount,
    affectedRecordNumbers,
    affectedRowCount: affectedRecordNumbers.length,
  }
}

export function applySuppression(records, suppressionList) {
  const matchAnalysis = analyzeSuppressionMatches(suppressionList, records)
  const affectedNumbers = new Set(matchAnalysis.affectedRecordNumbers)

  const effectiveRecords = records.map((record) => {
    const originalIssues = record.issues ?? []
    const baseIssues = originalIssues.filter(
      (issue) => issue !== ISSUE.SUPPRESSED,
    )
    const wasSuppressed = baseIssues.length !== originalIssues.length
    const baseEligible = wasSuppressed
      ? baseIssues.length === 0
      : record.eligible

    if (affectedNumbers.has(record.number)) {
      return {
        ...record,
        issues: [...baseIssues, ISSUE.SUPPRESSED],
        eligible: false,
      }
    }

    return {
      ...record,
      issues: baseIssues,
      eligible: baseEligible,
    }
  })

  const normalizedEmails = suppressionList?.normalizedEmails ?? []
  const matchedAddresses = new Set()
  for (const match of matchAnalysis.rows) {
    if (match.normalizedEmail !== '' && match.emailMatches.length > 0) {
      matchedAddresses.add(match.normalizedEmail)
    }
  }
  const matchedUniqueAddresses = normalizedEmails.filter((email) =>
    matchedAddresses.has(email),
  )
  const unmatchedUniqueAddresses = normalizedEmails.filter(
    (email) => !matchedAddresses.has(email),
  )

  return {
    records: effectiveRecords,
    uniqueAddressCount: normalizedEmails.length,
    matchedUniqueAddresses,
    unmatchedUniqueAddresses,
    matchedUniqueCount: matchedUniqueAddresses.length,
    unmatchedUniqueCount: unmatchedUniqueAddresses.length,
    matchedSourceRowCount: matchAnalysis.matchedSourceRowCount,
    unmatchedSourceRowCount: matchAnalysis.unmatchedSourceRowCount,
    conflictSourceRowCount: matchAnalysis.conflictSourceRowCount,
    matches: matchAnalysis.rows,
    affectedRecordNumbers: matchAnalysis.affectedRecordNumbers,
    affectedRowCount: matchAnalysis.affectedRowCount,
  }
}

export function applySuppressionToAnalysis(analysis, suppressionList) {
  const { records, ...summary } = applySuppression(
    analysis.records,
    suppressionList,
  )
  return {
    analysis: {
      ...analysis,
      records,
      metrics: computeMetrics(records),
      segments: countSegments(records),
    },
    summary,
  }
}
