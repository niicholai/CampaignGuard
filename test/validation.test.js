import { describe, expect, it } from 'vitest'
import { parseCsv } from '../src/csv.js'
import {
  computeMetrics,
  ISSUE,
  validateRecords,
} from '../src/validation.js'

function recordsFrom(body) {
  const result = parseCsv(
    'email,first_name,marketing_consent,loan_interest\n' + body,
  )
  expect(result.ok).toBe(true)
  return validateRecords(result.records)
}

describe('Validation', () => {
  it('flags blank and invalid emails, and missing names', () => {
    const evaluated = recordsFrom(
      ',Ada,yes,bridge\n' +
        'not-an-email,Bob,yes,rental\n' +
        'cara@example.test,   ,yes,construction\n',
    )
    expect(evaluated[0].issues).toEqual([ISSUE.MISSING_EMAIL])
    expect(evaluated[1].issues).toEqual([ISSUE.INVALID_EMAIL])
    expect(evaluated[2].issues).toEqual([ISSUE.MISSING_FIRST_NAME])
  })

  it('flags every member of trimmed case-insensitive duplicate groups, including invalid addresses', () => {
    const evaluated = recordsFrom(
      'Ava@Example.test,Ava,yes,bridge\n' +
        '  ava@example.test ,Ava Two,yes,rental\n' +
        'bad-email,One,yes,bridge\n' +
        'BAD-EMAIL,Two,yes,rental\n' +
        ',Blank One,yes,bridge\n' +
        '   ,Blank Two,yes,rental\n',
    )
    expect(evaluated[0].issues).toEqual([ISSUE.DUPLICATE_EMAIL])
    expect(evaluated[1].issues).toEqual([ISSUE.DUPLICATE_EMAIL])
    expect(evaluated[2].issues).toEqual([
      ISSUE.INVALID_EMAIL,
      ISSUE.DUPLICATE_EMAIL,
    ])
    expect(evaluated[3].issues).toEqual([
      ISSUE.INVALID_EMAIL,
      ISSUE.DUPLICATE_EMAIL,
    ])
    expect(evaluated[4].issues).toEqual([ISSUE.MISSING_EMAIL])
    expect(evaluated[5].issues).toEqual([ISSUE.MISSING_EMAIL])
  })

  it('accepts only yes after trimming and lowercasing consent', () => {
    const evaluated = recordsFrom(
      'a@example.test,A,yes,bridge\n' +
        'b@example.test,B, YES ,bridge\n' +
        'c@example.test,C,,bridge\n' +
        'd@example.test,D,no,bridge\n' +
        'e@example.test,E,true,bridge\n',
    )
    expect(evaluated[0].eligible).toBe(true)
    expect(evaluated[1].eligible).toBe(true)
    expect(evaluated[2].issues).toEqual([ISSUE.CONSENT_NOT_CONFIRMED])
    expect(evaluated[3].issues).toEqual([ISSUE.CONSENT_NOT_CONFIRMED])
    expect(evaluated[4].issues).toEqual([ISSUE.CONSENT_NOT_CONFIRMED])
  })

  it('reports all issues and counts a multi-issue record once', () => {
    const evaluated = recordsFrom(
      'not-an-email,,no,bridge\n' +
        'ok@example.test,Ok,yes,rental\n' +
        'good@example.test,Good,yes,construction\n',
    )
    expect(evaluated[0].issues).toEqual([
      ISSUE.INVALID_EMAIL,
      ISSUE.MISSING_FIRST_NAME,
      ISSUE.CONSENT_NOT_CONFIRMED,
    ])
    expect(evaluated[0].eligible).toBe(false)
    expect(computeMetrics(evaluated)).toEqual({
      total: 3,
      eligible: 2,
      flagged: 1,
      readiness: 67,
    })
  })

  it('computes readiness rounding and returns 0% for an empty dataset', () => {
    expect(computeMetrics([])).toEqual({
      total: 0,
      eligible: 0,
      flagged: 0,
      readiness: 0,
    })

    const evaluated = recordsFrom(
      'a@example.test,A,yes,bridge\n' +
        'b@example.test,B,yes,rental\n' +
        'c@example.test,,no,construction\n',
    )
    expect(computeMetrics(evaluated)).toEqual({
      total: 3,
      eligible: 2,
      flagged: 1,
      readiness: 67,
    })
  })
})
