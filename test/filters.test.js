import { describe, expect, it } from 'vitest'
import { analyzeCsv } from '../src/pipeline.js'
import {
  ALL_ISSUES,
  ISSUE_FILTER_OPTIONS,
  filterFlaggedRecords,
} from '../src/filters.js'
import { ISSUE } from '../src/validation.js'

function analyze(body) {
  const result = analyzeCsv(
    'email,first_name,marketing_consent,loan_interest\n' + body,
  )
  expect(result.ok).toBe(true)
  return result.records
}

describe('Issue filtering', () => {
  it('lists All issues followed by every validation issue label', () => {
    expect(ISSUE_FILTER_OPTIONS).toEqual([
      ALL_ISSUES,
      ISSUE.MISSING_EMAIL,
      ISSUE.INVALID_EMAIL,
      ISSUE.DUPLICATE_EMAIL,
      ISSUE.MISSING_FIRST_NAME,
      ISSUE.MISSING_ACQUISITION_SOURCE,
      ISSUE.CONSENT_NOT_CONFIRMED,
      ISSUE.SUPPRESSED,
      ISSUE.EXCLUDED_BY_DUPLICATE_REVIEW,
    ])
  })

  it('returns all flagged records in source order for All issues', () => {
    const records = analyze(
      'not-an-email,,no,bridge\n' +
        'ok@example.test,Ok,yes,rental\n' +
        'dup@example.test,Dup,yes,bridge\n' +
        'DUP@example.test,Dup Two,yes,construction\n' +
        ',Blank,yes,bridge\n',
    )
    const matches = filterFlaggedRecords(records, ALL_ISSUES)
    expect(matches.map((record) => record.number)).toEqual([1, 3, 4, 5])
  })

  it('matches an issue exactly and excludes eligible records', () => {
    const records = analyze(
      'not-an-email,,no,bridge\n' +
        'ok@example.test,Ok,yes,rental\n' +
        'dup@example.test,Dup,yes,bridge\n' +
        'DUP@example.test,Dup Two,yes,construction\n' +
        ',Blank,yes,bridge\n',
    )
    expect(
      filterFlaggedRecords(records, ISSUE.INVALID_EMAIL).map(
        (record) => record.number,
      ),
    ).toEqual([1])
    expect(
      filterFlaggedRecords(records, ISSUE.DUPLICATE_EMAIL).map(
        (record) => record.number,
      ),
    ).toEqual([3, 4])
    expect(
      filterFlaggedRecords(records, ISSUE.MISSING_EMAIL).map(
        (record) => record.number,
      ),
    ).toEqual([5])
  })

  it('keeps a multi-issue record once with every issue label', () => {
    const records = analyze(
      'not-an-email,,no,bridge\n' +
        'ok@example.test,Ok,yes,rental\n',
    )
    const matches = filterFlaggedRecords(records, ISSUE.CONSENT_NOT_CONFIRMED)
    expect(matches).toHaveLength(1)
    expect(matches[0].number).toBe(1)
    expect(matches[0].issues).toEqual([
      ISSUE.INVALID_EMAIL,
      ISSUE.MISSING_FIRST_NAME,
      ISSUE.CONSENT_NOT_CONFIRMED,
    ])
  })

  it('returns an empty list when no flagged record matches', () => {
    const records = analyze('a@example.test,A,no,bridge\n')
    expect(filterFlaggedRecords(records, ISSUE.INVALID_EMAIL)).toEqual([])
    expect(filterFlaggedRecords(records, ALL_ISSUES)).toHaveLength(1)
  })

  it('searches email and first-name substrings case-insensitively with trimmed queries', () => {
    const records = analyze(
      'not-an-email,,no,bridge\n' +
        'ok@example.test,Ok,yes,rental\n' +
        'dup@example.test,Alice,yes,bridge\n' +
        'DUP@example.test,Alice Two,yes,construction\n',
    )
    expect(
      filterFlaggedRecords(records, ALL_ISSUES, '  DUP@EXAMPLE  ').map(
        (record) => record.number,
      ),
    ).toEqual([3, 4])
    expect(
      filterFlaggedRecords(records, ALL_ISSUES, ' alice ').map(
        (record) => record.number,
      ),
    ).toEqual([3, 4])
    expect(filterFlaggedRecords(records, ALL_ISSUES, '   ')).toHaveLength(3)
  })

  it('matches exact source record numbers and combines search with the issue filter', () => {
    const records = analyze(
      'not-an-email,,no,bridge\n' +
        'dup@example.test,Alice,yes,bridge\n' +
        'dup@example.test,Alice Two,yes,rental\n',
    )
    expect(
      filterFlaggedRecords(records, ALL_ISSUES, '1').map(
        (record) => record.number,
      ),
    ).toEqual([1])
    expect(filterFlaggedRecords(records, ALL_ISSUES, '01')).toEqual([])
    expect(
      filterFlaggedRecords(
        records,
        ISSUE.DUPLICATE_EMAIL,
        'Alice',
      ).map((record) => record.number),
    ).toEqual([2, 3])
    expect(
      filterFlaggedRecords(records, ISSUE.INVALID_EMAIL, 'Alice'),
    ).toEqual([])
  })
})
