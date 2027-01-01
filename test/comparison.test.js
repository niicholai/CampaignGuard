import { describe, expect, it } from 'vitest'
import {
  compareAudiences,
  compareRecordValues,
} from '../src/comparison.js'
import { ISSUE } from '../src/validation.js'

function rec(number, values = {}, issues = []) {
  return {
    number,
    values: {
      email: '',
      first_name: '',
      marketing_consent: 'yes',
      loan_interest: 'bridge',
      source: '',
      contact_id: '',
      ...values,
    },
    issues,
    eligible: issues.length === 0,
  }
}

describe('Audience comparison', () => {
  it('matches by unique ID then email fallback and reports all comparison buckets deterministically', () => {
    const baseline = [
      rec(1, { contact_id: '001', email: 'old@example.test', first_name: 'Alice', loan_interest: 'bridge', source: 'event' }),
      rec(2, { contact_id: '', email: 'fallback@example.test', first_name: 'Bob', loan_interest: 'rental', source: 'referral' }),
      rec(3, { contact_id: 'DUPID', email: 'dupid1@example.test', first_name: 'Dup One', loan_interest: 'bridge', source: 'event' }),
      rec(4, { contact_id: 'DUPID', email: 'dupid2@example.test', first_name: 'Dup Two', loan_interest: 'bridge', source: 'event' }),
      rec(5, { contact_id: '', email: 'repeated@example.test', first_name: 'Rep A', loan_interest: 'bridge', source: 'event' }),
      rec(6, { contact_id: '', email: 'REPEATED@example.test', first_name: 'Rep B', loan_interest: 'bridge', source: 'event' }),
      rec(7, { contact_id: 'CRM-A', email: 'conflict@example.test', first_name: 'Conflict', loan_interest: 'bridge', source: 'event' }),
      rec(8, { contact_id: 'U-1', email: 'unchanged@example.test', first_name: 'Una', marketing_consent: ' YES ', loan_interest: 'Bridge', source: 'Event' }),
      rec(9, { contact_id: 'S-1', email: 'newlysup@example.test', first_name: 'Sam', loan_interest: 'construction', source: 'event' }),
      rec(10, { contact_id: 'REM-1', email: 'removed@example.test', first_name: 'Rem', loan_interest: 'rental', source: 'referral' }),
    ]
    const current = [
      rec(1, { contact_id: '001', email: 'new@example.test', first_name: 'Alice', loan_interest: 'bridge', source: 'event' }),
      rec(2, { contact_id: 'NEW-ID', email: ' FALLBACK@Example.test ', first_name: 'Bob', loan_interest: 'rental', source: 'referral' }),
      rec(3, { contact_id: 'DUPID', email: 'dupid1@example.test', first_name: 'Dup One', loan_interest: 'bridge', source: 'event' }),
      rec(4, { contact_id: 'DUPID', email: 'dupid2@example.test', first_name: 'Dup Two', loan_interest: 'bridge', source: 'event' }),
      rec(5, { contact_id: '', email: 'repeated@example.test', first_name: 'Rep A', loan_interest: 'bridge', source: 'event' }),
      rec(6, { contact_id: 'CRM-B', email: 'conflict@example.test', first_name: 'Conflict', loan_interest: 'bridge', source: 'event' }),
      rec(7, { contact_id: 'U-1', email: 'UNCHANGED@example.test', first_name: 'Una', marketing_consent: 'yes', loan_interest: 'bridge', source: 'event' }),
      rec(8, { contact_id: 'S-1', email: 'newlysup@example.test', first_name: 'Sam', loan_interest: 'construction', source: 'event' }, [ISSUE.SUPPRESSED]),
      rec(9, { contact_id: 'ADD-1', email: 'added@example.test', first_name: 'Add', loan_interest: 'bridge', source: 'event' }),
    ]

    const result = compareAudiences(baseline, current)
    expect(result.counts).toEqual({
      added: 1,
      removed: 1,
      changed: 3,
      unchanged: 1,
      newlySuppressed: 1,
      ambiguous: 9,
      ambiguousBaseline: 5,
      ambiguousCurrent: 4,
      matched: 4,
      baselineTotal: 10,
      currentTotal: 9,
    })

    const byBaselineNumber = new Map(
      result.pairs.map((pair) => [pair.baseline.number, pair]),
    )
    expect(byBaselineNumber.get(1)).toMatchObject({
      method: 'contact_id',
      changed: true,
      newlySuppressed: false,
      differences: [
        { field: 'Email', before: 'old@example.test', after: 'new@example.test' },
      ],
    })
    expect(byBaselineNumber.get(1).current.number).toBe(1)

    expect(byBaselineNumber.get(2)).toMatchObject({
      method: 'email',
      changed: true,
      differences: [
        { field: 'Contact ID', before: '', after: 'NEW-ID' },
      ],
    })
    expect(byBaselineNumber.get(2).current.number).toBe(2)
    expect(byBaselineNumber.get(2).current.values.email).toBe(
      ' FALLBACK@Example.test ',
    )

    expect(byBaselineNumber.get(8)).toMatchObject({
      method: 'contact_id',
      changed: false,
      differences: [],
    })
    expect(byBaselineNumber.get(9)).toMatchObject({
      method: 'contact_id',
      changed: true,
      newlySuppressed: true,
      differences: [
        {
          field: 'Suppression',
          before: 'Not suppressed',
          after: 'Suppressed',
        },
      ],
    })

    expect(result.added.map((record) => record.number)).toEqual([9])
    expect(result.removed.map((record) => record.number)).toEqual([10])
    expect(
      result.ambiguous
        .filter((entry) => entry.side === 'baseline')
        .map((entry) => entry.record.number)
        .sort((a, b) => a - b),
    ).toEqual([3, 4, 5, 6, 7])
    expect(
      result.ambiguous
        .filter((entry) => entry.side === 'current')
        .map((entry) => entry.record.number)
        .sort((a, b) => a - b),
    ).toEqual([3, 4, 5, 6])

    const baselineUsed = [
      ...result.pairs.map((pair) => pair.baseline.number),
      ...result.removed.map((record) => record.number),
      ...result.ambiguous
        .filter((entry) => entry.side === 'baseline')
        .map((entry) => entry.record.number),
    ].sort((a, b) => a - b)
    expect(baselineUsed).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])

    const currentUsed = [
      ...result.pairs.map((pair) => pair.current.number),
      ...result.added.map((record) => record.number),
      ...result.ambiguous
        .filter((entry) => entry.side === 'current')
        .map((entry) => entry.record.number),
    ].sort((a, b) => a - b)
    expect(currentUsed).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])

    const second = compareAudiences(baseline, current)
    expect(second.counts).toEqual(result.counts)
    expect(
      second.pairs.map((pair) => [
        pair.baseline.number,
        pair.current.number,
        pair.method,
        pair.changed,
      ]),
    ).toEqual(
      result.pairs.map((pair) => [
        pair.baseline.number,
        pair.current.number,
        pair.method,
        pair.changed,
      ]),
    )
  })

  it('reuses comparison normalization and shows original values in differences', () => {
    const baseline = rec(1, {
      contact_id: 'ID-1',
      email: 'Old@Example.test',
      first_name: ' Ada ',
      marketing_consent: ' YES ',
      loan_interest: ' Bridge ',
      source: ' Event ',
    })
    const normalizedSame = rec(1, {
      contact_id: 'ID-1',
      email: 'old@example.test',
      first_name: 'Ada',
      marketing_consent: 'yes',
      loan_interest: 'bridge',
      source: 'event',
    })
    expect(compareRecordValues(baseline, normalizedSame)).toMatchObject({
      changed: false,
      differences: [],
    })

    const allChanged = rec(1, {
      contact_id: 'id-1',
      email: 'new@example.test',
      first_name: 'ada',
      marketing_consent: 'no',
      loan_interest: 'rental',
      source: 'referral',
    })
    const comparison = compareRecordValues(baseline, allChanged)
    expect(comparison.changed).toBe(true)
    expect(comparison.differences).toEqual([
      { field: 'Email', before: 'Old@Example.test', after: 'new@example.test' },
      { field: 'First name', before: ' Ada ', after: 'ada' },
      { field: 'Marketing consent', before: ' YES ', after: 'no' },
      { field: 'Loan interest', before: ' Bridge ', after: 'rental' },
      { field: 'Source', before: ' Event ', after: 'referral' },
      { field: 'Contact ID', before: 'ID-1', after: 'id-1' },
    ])
  })

  it('does not add or remove unresolved rows when a shared email is already paired by ID', () => {
    const baseline = [
      rec(1, { contact_id: 'A', email: 'shared@example.test', first_name: 'Base' }),
    ]
    const current = [
      rec(1, { contact_id: 'A', email: 'different@example.test', first_name: 'Curr' }),
      rec(2, { contact_id: '', email: 'SHARED@example.test', first_name: 'Other' }),
    ]
    const result = compareAudiences(baseline, current)
    expect(result.pairs).toHaveLength(1)
    expect(result.pairs[0]).toMatchObject({
      method: 'contact_id',
      changed: true,
    })
    expect(result.added).toEqual([])
    expect(result.removed).toEqual([])
    expect(result.ambiguous).toEqual([
      expect.objectContaining({
        side: 'current',
        record: expect.objectContaining({ number: 2 }),
      }),
    ])
    expect(result.counts).toMatchObject({
      matched: 1,
      changed: 1,
      added: 0,
      removed: 0,
      ambiguous: 1,
      ambiguousCurrent: 1,
      ambiguousBaseline: 0,
    })
  })

  it('treats formerly suppressed rows as changed but not newly suppressed', () => {
    const baseline = rec(
      1,
      { contact_id: 'S', email: 's@example.test', first_name: 'Sam' },
      [ISSUE.SUPPRESSED],
    )
    const current = rec(1, {
      contact_id: 'S',
      email: 's@example.test',
      first_name: 'Sam',
    })
    const result = compareAudiences([baseline], [current])
    expect(result.pairs[0]).toMatchObject({
      changed: true,
      newlySuppressed: false,
      differences: [
        {
          field: 'Suppression',
          before: 'Suppressed',
          after: 'Not suppressed',
        },
      ],
    })
    expect(result.counts.newlySuppressed).toBe(0)
    expect(result.counts.changed).toBe(1)
  })
})
