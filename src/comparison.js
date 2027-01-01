import { ISSUE, isValidEmail, normalizeEmail } from './validation.js'

function text(value) {
  return value === undefined || value === null ? '' : String(value)
}

function trimmedId(record) {
  return text(record?.values?.contact_id).trim()
}

function normalizedSource(value) {
  return text(value).trim().toLowerCase()
}

function normalizedConsent(value) {
  return text(value).trim().toLowerCase()
}

function normalizedInterest(value) {
  return text(value).trim().toLowerCase()
}

function suppressed(record) {
  return (record.issues ?? []).includes(ISSUE.SUPPRESSED)
}

function addDifference(differences, field, beforeRaw, afterRaw, beforeNorm, afterNorm) {
  if (beforeNorm !== afterNorm) {
    differences.push({
      field,
      before: beforeRaw,
      after: afterRaw,
    })
  }
}

export function compareRecordValues(baselineRecord, currentRecord) {
  const before = baselineRecord.values ?? {}
  const after = currentRecord.values ?? {}
  const differences = []

  const beforeEmailRaw = text(before.email)
  const afterEmailRaw = text(after.email)
  addDifference(
    differences,
    'Email',
    beforeEmailRaw,
    afterEmailRaw,
    normalizeEmail(beforeEmailRaw),
    normalizeEmail(afterEmailRaw),
  )

  const beforeNameRaw = text(before.first_name)
  const afterNameRaw = text(after.first_name)
  addDifference(
    differences,
    'First name',
    beforeNameRaw,
    afterNameRaw,
    beforeNameRaw.trim(),
    afterNameRaw.trim(),
  )

  const beforeConsentRaw = text(before.marketing_consent)
  const afterConsentRaw = text(after.marketing_consent)
  addDifference(
    differences,
    'Marketing consent',
    beforeConsentRaw,
    afterConsentRaw,
    normalizedConsent(beforeConsentRaw),
    normalizedConsent(afterConsentRaw),
  )

  const beforeInterestRaw = text(before.loan_interest)
  const afterInterestRaw = text(after.loan_interest)
  addDifference(
    differences,
    'Loan interest',
    beforeInterestRaw,
    afterInterestRaw,
    normalizedInterest(beforeInterestRaw),
    normalizedInterest(afterInterestRaw),
  )

  const beforeSourceRaw = text(before.source)
  const afterSourceRaw = text(after.source)
  addDifference(
    differences,
    'Source',
    beforeSourceRaw,
    afterSourceRaw,
    normalizedSource(beforeSourceRaw),
    normalizedSource(afterSourceRaw),
  )

  const beforeIdRaw = text(before.contact_id)
  const afterIdRaw = text(after.contact_id)
  addDifference(
    differences,
    'Contact ID',
    beforeIdRaw,
    afterIdRaw,
    beforeIdRaw.trim(),
    afterIdRaw.trim(),
  )

  const beforeSuppressed = suppressed(baselineRecord)
  const afterSuppressed = suppressed(currentRecord)
  if (beforeSuppressed !== afterSuppressed) {
    differences.push({
      field: 'Suppression',
      before: beforeSuppressed ? 'Suppressed' : 'Not suppressed',
      after: afterSuppressed ? 'Suppressed' : 'Not suppressed',
    })
  }

  return {
    differences,
    changed: differences.length > 0,
    beforeSuppressed,
    afterSuppressed,
    newlySuppressed: !beforeSuppressed && afterSuppressed,
  }
}

function groupRecordsByContactId(records) {
  const groups = new Map()
  for (const record of records) {
    const id = trimmedId(record)
    if (id === '') continue
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id).push(record)
  }
  return groups
}

function groupValidEmails(records) {
  const groups = new Map()
  for (const record of records) {
    const raw = text(record.values?.email)
    if (!isValidEmail(raw)) continue
    const normalized = normalizeEmail(raw)
    if (!groups.has(normalized)) groups.set(normalized, [])
    groups.get(normalized).push(record)
  }
  return groups
}

export function compareAudiences(baselineRecords, currentRecords) {
  const pairs = []
  const ambiguous = []
  const pairedBaseline = new Set()
  const pairedCurrent = new Set()
  const ambiguousBaseline = new Set()
  const ambiguousCurrent = new Set()

  const markAmbiguous = (side, record, reason) => {
    if (side === 'baseline') {
      if (pairedBaseline.has(record.number) || ambiguousBaseline.has(record.number)) {
        return
      }
      ambiguousBaseline.add(record.number)
    } else {
      if (pairedCurrent.has(record.number) || ambiguousCurrent.has(record.number)) {
        return
      }
      ambiguousCurrent.add(record.number)
    }
    ambiguous.push({ side, record, reason })
  }

  const addPair = (baselineRecord, currentRecord, method) => {
    pairedBaseline.add(baselineRecord.number)
    pairedCurrent.add(currentRecord.number)
    pairs.push({
      method,
      baseline: baselineRecord,
      current: currentRecord,
      ...compareRecordValues(baselineRecord, currentRecord),
    })
  }

  const baselineIdGroups = groupRecordsByContactId(baselineRecords)
  const currentIdGroups = groupRecordsByContactId(currentRecords)
  const allIds = new Set([
    ...baselineIdGroups.keys(),
    ...currentIdGroups.keys(),
  ])

  for (const id of allIds) {
    const baselineGroup = baselineIdGroups.get(id) ?? []
    const currentGroup = currentIdGroups.get(id) ?? []

    if (baselineGroup.length === 1 && currentGroup.length === 1) {
      addPair(baselineGroup[0], currentGroup[0], 'contact_id')
      continue
    }

    if (baselineGroup.length > 1 || currentGroup.length > 1) {
      const reason = `Duplicate contact_id "${id}"`
      for (const record of baselineGroup) markAmbiguous('baseline', record, reason)
      for (const record of currentGroup) markAmbiguous('current', record, reason)
    }
  }

  const baselineEmailGroups = groupValidEmails(baselineRecords)
  const currentEmailGroups = groupValidEmails(currentRecords)
  const sharedEmails = [...baselineEmailGroups.keys()].filter((email) =>
    currentEmailGroups.has(email),
  )

  for (const email of sharedEmails) {
    const baselineGroup = baselineEmailGroups.get(email) ?? []
    const currentGroup = currentEmailGroups.get(email) ?? []
    const remainingBaseline = baselineGroup.filter(
      (record) =>
        !pairedBaseline.has(record.number) &&
        !ambiguousBaseline.has(record.number),
    )
    const remainingCurrent = currentGroup.filter(
      (record) =>
        !pairedCurrent.has(record.number) &&
        !ambiguousCurrent.has(record.number),
    )

    if (remainingBaseline.length === 0 && remainingCurrent.length === 0) {
      continue
    }

    const exactlyOneEach =
      baselineGroup.length === 1 && currentGroup.length === 1
    const bothStillUnmatched =
      remainingBaseline.length === 1 && remainingCurrent.length === 1
    const atLeastOneMissingId =
      bothStillUnmatched &&
      (trimmedId(remainingBaseline[0]) === '' ||
        trimmedId(remainingCurrent[0]) === '')

    if (exactlyOneEach && bothStillUnmatched && atLeastOneMissingId) {
      addPair(remainingBaseline[0], remainingCurrent[0], 'email')
      continue
    }

    let reason
    if (!exactlyOneEach) {
      reason = `Repeated email "${email}"`
    } else if (
      bothStillUnmatched &&
      trimmedId(remainingBaseline[0]) !== '' &&
      trimmedId(remainingCurrent[0]) !== ''
    ) {
      reason = `Conflicting contact_id for email "${email}"`
    } else {
      reason = `Email "${email}" conflicts with contact_id pairing`
    }

    for (const record of remainingBaseline) {
      markAmbiguous('baseline', record, reason)
    }
    for (const record of remainingCurrent) {
      markAmbiguous('current', record, reason)
    }
  }

  const added = currentRecords.filter(
    (record) =>
      !pairedCurrent.has(record.number) &&
      !ambiguousCurrent.has(record.number),
  )
  const removed = baselineRecords.filter(
    (record) =>
      !pairedBaseline.has(record.number) &&
      !ambiguousBaseline.has(record.number),
  )

  const changed = pairs.filter((pair) => pair.changed).length
  const unchanged = pairs.filter((pair) => !pair.changed).length
  const newlySuppressed = pairs.filter((pair) => pair.newlySuppressed).length
  const ambiguousBaselineCount = ambiguous.filter(
    (entry) => entry.side === 'baseline',
  ).length
  const ambiguousCurrentCount = ambiguous.filter(
    (entry) => entry.side === 'current',
  ).length

  return {
    pairs,
    added,
    removed,
    ambiguous,
    counts: {
      added: added.length,
      removed: removed.length,
      changed,
      unchanged,
      newlySuppressed,
      ambiguous: ambiguous.length,
      ambiguousBaseline: ambiguousBaselineCount,
      ambiguousCurrent: ambiguousCurrentCount,
      matched: pairs.length,
      baselineTotal: baselineRecords.length,
      currentTotal: currentRecords.length,
    },
  }
}
