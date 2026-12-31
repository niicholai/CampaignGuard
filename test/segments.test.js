import { describe, expect, it } from 'vitest'
import { parseCsv } from '../src/csv.js'
import { validateRecords } from '../src/validation.js'
import { countSegments, segmentForRecord } from '../src/segments.js'

function evaluatedFrom(body) {
  const result = parseCsv(
    'email,first_name,marketing_consent,loan_interest\n' + body,
  )
  expect(result.ok).toBe(true)
  return validateRecords(result.records)
}

describe('Segmentation', () => {
  it('assigns trimmed case-insensitive named segments and counts unsegmented', () => {
    const evaluated = evaluatedFrom(
      'a@example.test,A,yes, BRIDGE \n' +
        'b@example.test,B,yes,Rental\n' +
        'c@example.test,C,yes,construction\n' +
        'd@example.test,D,yes,refinance\n' +
        'e@example.test,E,yes,\n',
    )
    expect(segmentForRecord(evaluated[0])).toBe('bridge')
    expect(segmentForRecord(evaluated[1])).toBe('rental')
    expect(segmentForRecord(evaluated[2])).toBe('construction')
    expect(segmentForRecord(evaluated[3])).toBe('unsegmented')
    expect(segmentForRecord(evaluated[4])).toBe('unsegmented')
    expect(countSegments(evaluated)).toEqual({
      bridge: 1,
      rental: 1,
      construction: 1,
      unsegmented: 2,
    })
  })

  it('excludes flagged records from segment counts', () => {
    const evaluated = evaluatedFrom(
      'a@example.test,A,yes,bridge\n' +
        'not-an-email,B,yes,bridge\n' +
        'c@example.test,C,no,rental\n' +
        'd@example.test,D,yes,construction\n',
    )
    expect(countSegments(evaluated)).toEqual({
      bridge: 1,
      rental: 0,
      construction: 1,
      unsegmented: 0,
    })
  })

  it('adds up to the eligible count', () => {
    const evaluated = evaluatedFrom(
      'a@example.test,A,yes,bridge\n' +
        'b@example.test,B,yes,rental\n' +
        'c@example.test,C,yes,construction\n' +
        'd@example.test,D,yes,\n' +
        'e@example.test,E,no,bridge\n',
    )
    const segments = countSegments(evaluated)
    const total = Object.values(segments).reduce((sum, count) => sum + count, 0)
    expect(total).toBe(4)
  })
})
