import { parseCsv } from './csv.js'
import { validateRecords, computeMetrics } from './validation.js'
import { countSegments } from './segments.js'

export function analyzeCsv(text) {
  const parsed = parseCsv(text)
  if (!parsed.ok) return parsed

  const records = validateRecords(parsed.records)
  return {
    ok: true,
    headers: parsed.headers,
    records,
    metrics: computeMetrics(records),
    segments: countSegments(records),
  }
}
