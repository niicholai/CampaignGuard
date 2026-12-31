export const NAMED_SEGMENTS = ['bridge', 'rental', 'construction']

export const SEGMENT_KEYS = [...NAMED_SEGMENTS, 'unsegmented']

export function segmentForRecord(record) {
  const interest = String(record?.values?.loan_interest ?? '')
    .trim()
    .toLowerCase()
  return NAMED_SEGMENTS.includes(interest) ? interest : 'unsegmented'
}

export function countSegments(evaluations) {
  const counts = { bridge: 0, rental: 0, construction: 0, unsegmented: 0 }
  for (const record of evaluations) {
    if (!record.eligible) continue
    counts[segmentForRecord(record)] += 1
  }
  return counts
}
