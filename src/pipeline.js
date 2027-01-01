import { parseCsv } from './csv.js'
import { validateRecords, computeMetrics } from './validation.js'
import { countSegments } from './segments.js'
import { mapCsvRecords } from './mapping.js'

function analyzeRecords(records, options = {}) {
  const evaluatedRecords = validateRecords(records, options)
  return {
    records: evaluatedRecords,
    metrics: computeMetrics(evaluatedRecords),
    segments: countSegments(evaluatedRecords),
  }
}

export function analyzeParsedStructure(structure, options = {}) {
  return {
    ok: true,
    headers: structure.headers,
    ...analyzeRecords(structure.records, options),
  }
}

export function analyzeMappedCsv(structure, mapping, options = {}) {
  const mapped = mapCsvRecords(structure, mapping)
  if (!mapped.ok) return mapped
  return {
    ok: true,
    headers: structure.headers,
    ...analyzeRecords(mapped.records, options),
  }
}

export function analyzeCsv(text, options = {}) {
  const parsed = parseCsv(text)
  if (!parsed.ok) return parsed
  return analyzeParsedStructure(parsed, options)
}
