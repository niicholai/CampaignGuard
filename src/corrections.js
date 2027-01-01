import {
  computeMetrics,
  isValidEmail,
  validateRecords,
} from './validation.js'
import { countSegments } from './segments.js'
import { applySuppressionToAnalysis } from './suppression.js'

export const EDITABLE_CORRECTION_FIELDS = ['email', 'first_name']

export const CORRECTION_FIELD_LABELS = {
  email: 'Email',
  first_name: 'First name',
}

export function validateCorrection(currentValues, proposedValues) {
  const errors = []
  const changes = []

  for (const field of EDITABLE_CORRECTION_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(proposedValues, field)) continue
    const before =
      currentValues && currentValues[field] !== undefined
        ? String(currentValues[field])
        : ''
    const after =
      proposedValues[field] === undefined || proposedValues[field] === null
        ? ''
        : String(proposedValues[field])
    if (after === before) continue

    if (field === 'email' && !isValidEmail(after)) {
      errors.push({
        field,
        code: 'INVALID_EMAIL',
        message: 'Email must be a valid address.',
      })
    } else if (field === 'first_name' && after.trim() === '') {
      errors.push({
        field,
        code: 'BLANK_FIRST_NAME',
        message: 'First name cannot be blank.',
      })
    } else {
      changes.push({ field, before, after })
    }
  }

  if (changes.length === 0 && errors.length === 0) {
    errors.push({
      field: null,
      code: 'NO_CHANGE',
      message: 'Change the email or first name before applying.',
    })
  }

  return { ok: errors.length === 0, errors, changes }
}

export function applyCorrectionsToRecords(baseRecords, corrections = {}) {
  return baseRecords.map((record) => {
    const overlay = corrections[String(record.number)] ?? {}
    const originalCanonicalValues = record.originalCanonicalValues
      ? { ...record.originalCanonicalValues }
      : { ...record.values }
    const values = { ...record.values }

    for (const field of EDITABLE_CORRECTION_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(overlay, field)) {
        values[field] = overlay[field]
      }
    }

    return {
      ...record,
      values,
      originalCanonicalValues,
      originalEmail: originalCanonicalValues.email ?? '',
      ...(record.originalValues
        ? { originalValues: { ...record.originalValues } }
        : {}),
    }
  })
}

export function revalidateAudienceCorrections(
  baseAnalysis,
  corrections = {},
  activeSuppressionList = null,
  options = {},
) {
  const hasCorrections =
    corrections && Object.keys(corrections).length > 0
  const inputRecords = hasCorrections
    ? applyCorrectionsToRecords(baseAnalysis.records, corrections)
    : baseAnalysis.records
  const records = validateRecords(inputRecords, {
    requireSource: Boolean(options.requireSource),
  })

  let analysis = {
    ...baseAnalysis,
    records,
    metrics: computeMetrics(records),
    segments: countSegments(records),
  }
  let summary = null

  if (activeSuppressionList) {
    const applied = applySuppressionToAnalysis(
      analysis,
      activeSuppressionList,
    )
    analysis = applied.analysis
    summary = applied.summary
  }

  return { analysis, summary }
}
