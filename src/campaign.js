import { NAMED_SEGMENTS, segmentForRecord } from './segments.js'

export const ALL_SOURCES = ''

export function normalizeLoanInterest(value) {
  const interest = String(value ?? '').trim().toLowerCase()
  return NAMED_SEGMENTS.includes(interest) ? interest : ''
}

function normalizeSourceValue(value) {
  return String(value ?? '').trim().toLowerCase()
}

export function getCampaignSources(records) {
  const seen = new Map()
  for (const record of records) {
    if (!record.eligible) continue
    if (!NAMED_SEGMENTS.includes(segmentForRecord(record))) continue

    const raw = String(record.values?.source ?? '').trim()
    const normalized = raw.toLowerCase()
    if (!normalized || seen.has(normalized)) continue
    seen.set(normalized, raw)
  }

  return [...seen.entries()].map(([value, label]) => ({ value, label }))
}

export function filterCampaignContacts(
  records,
  loanInterest,
  source = ALL_SOURCES,
) {
  const interest = normalizeLoanInterest(loanInterest)
  if (!interest) return []

  const sourceFilter = normalizeSourceValue(source)
  const allSources = sourceFilter === ALL_SOURCES

  return records.filter((record) => {
    if (!record.eligible) return false
    if (segmentForRecord(record) !== interest) return false
    if (allSources) return true
    return normalizeSourceValue(record.values?.source) === sourceFilter
  })
}
