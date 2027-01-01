import { describe, expect, it } from 'vitest'
import { analyzeCsv } from '../src/pipeline.js'
import {
  analyzeSuppressionMatches,
  applySuppressionToAnalysis,
  parseSuppressionList,
} from '../src/suppression.js'
import { reconcileRecords } from '../src/reconciliation.js'
import {
  serializeEligibleCsv,
  serializeValidationReport,
} from '../src/export.js'
import { filterFlaggedRecords } from '../src/filters.js'
import { ALL_SOURCES, filterCampaignContacts } from '../src/campaign.js'
import Papa from 'papaparse'

const AUDIENCE_CSV =
  'email,first_name,marketing_consent,loan_interest,source,contact_id\n' +
  'id1@example.test,A,yes,bridge,event,001\n' +
  'id2@example.test,B,yes,bridge,event,1\n' +
  'crm1@example.test,C,yes,rental,referral,CRM-A\n' +
  'crm2@example.test,D,yes,rental,referral,crm-a\n' +
  'blankid@example.test,E,yes,construction,event,\n' +
  'dup1@example.test,F,yes,bridge,partner,DUP\n' +
  'dup2@example.test,G,yes,construction,referral,DUP\n'

function audience() {
  const result = analyzeCsv(AUDIENCE_CSV)
  expect(result.ok).toBe(true)
  return result
}

describe('Contact-ID suppression', () => {
  it('matches trimmed case-sensitive IDs without leading-zero conflation or blank matches', () => {
    const base = audience()
    const byLeadingZero = parseSuppressionList('contact_id\n001\n')
    const id1 = analyzeSuppressionMatches(byLeadingZero, base.records)
    expect(id1.rows[0]).toMatchObject({
      status: 'matched',
      emailMatches: [],
      idMatches: [1],
      matchedRecordNumbers: [1],
    })
    expect(
      analyzeSuppressionMatches(
        parseSuppressionList('contact_id\n1\n'),
        base.records,
      ).rows[0].idMatches,
    ).toEqual([2])

    expect(
      analyzeSuppressionMatches(
        parseSuppressionList('contact_id\nCRM-A\n'),
        base.records,
      ).rows[0].idMatches,
    ).toEqual([3])
    expect(
      analyzeSuppressionMatches(
        parseSuppressionList('contact_id\ncrm-a\n'),
        base.records,
      ).rows[0].idMatches,
    ).toEqual([4])
    expect(
      analyzeSuppressionMatches(
        parseSuppressionList('contact_id\nCRM-a\n'),
        base.records,
      ).rows[0].idMatches,
    ).toEqual([])

    const blankRow = parseSuppressionList('contact_id\n  \n')
    expect(blankRow.ok).toBe(false)
    expect(blankRow.error.code).toBe('MISSING_IDENTIFIER')

    const noIdAudience = analyzeCsv(
      'email,first_name,marketing_consent,loan_interest\n' +
        'id1@example.test,A,yes,bridge\n',
    )
    expect(
      analyzeSuppressionMatches(
        parseSuppressionList('contact_id\n001\n'),
        noIdAudience.records,
      ).rows[0].status,
    ).toBe('unmatched')
  })

  it('suppresses ID-only rows and preserves original ID text', () => {
    const base = audience()
    const list = parseSuppressionList(
      'contact_id,reason\n 001 ,Requested opt-out\n',
    )
    expect(list.ok).toBe(true)
    expect(list.rows[0].contactId).toBe('001')
    expect(list.rows[0].values.contact_id).toBe(' 001 ')

    const effective = applySuppressionToAnalysis(base, list)
    expect(effective.analysis.metrics.eligible).toBe(6)
    expect(effective.analysis.records[0].issues).toEqual(['Suppressed'])
    expect(effective.analysis.records[0].eligible).toBe(false)
    expect(effective.analysis.records[0].values.contact_id).toBe('001')
    expect(effective.analysis.records[1].eligible).toBe(true)
    expect(effective.summary.matchedSourceRowCount).toBe(1)
    expect(effective.summary.affectedRowCount).toBe(1)

    const exported = Papa.parse(serializeEligibleCsv(effective.analysis.records), {
      header: false,
    }).data
    expect(exported[0]).toEqual([
      'email',
      'first_name',
      'marketing_consent',
      'loan_interest',
    ])
    expect(exported).toHaveLength(7)
    expect(exported.join('\n')).not.toContain('id1@example.test')
  })

  it('does not treat both keys matching the same record as a conflict', () => {
    const base = audience()
    const list = parseSuppressionList(
      'email,contact_id\nid1@example.test,001\n',
    )
    const matches = analyzeSuppressionMatches(list, base.records)
    expect(matches.rows[0]).toMatchObject({
      status: 'matched',
      conflict: false,
      ambiguousId: false,
      emailMatches: [1],
      idMatches: [1],
      matchedRecordNumbers: [1],
    })
    expect(matches.matchedSourceRowCount).toBe(1)
    expect(matches.conflictSourceRowCount).toBe(0)
  })

  it('flags two-key conflicts and suppresses the union without choosing an identity', () => {
    const base = audience()
    const list = parseSuppressionList(
      'email,contact_id\nid1@example.test,1\n',
    )
    const matches = analyzeSuppressionMatches(list, base.records)
    expect(matches.rows[0]).toMatchObject({
      status: 'conflict',
      conflict: true,
      ambiguousId: false,
      emailMatches: [1],
      idMatches: [2],
      matchedRecordNumbers: [1, 2],
    })
    expect(matches.conflictSourceRowCount).toBe(1)
    expect(matches.matchedSourceRowCount).toBe(0)
    expect(matches.unmatchedSourceRowCount).toBe(0)
    expect(matches.affectedRecordNumbers).toEqual([1, 2])

    const effective = applySuppressionToAnalysis(base, list)
    expect(effective.analysis.metrics.eligible).toBe(5)
    expect(effective.analysis.records[0].issues).toEqual(['Suppressed'])
    expect(effective.analysis.records[1].issues).toEqual(['Suppressed'])
    expect(effective.analysis.segments).toEqual({
      bridge: 1,
      rental: 2,
      construction: 2,
      unsegmented: 0,
    })

    const bridge = filterCampaignContacts(
      effective.analysis.records,
      'bridge',
      'event',
    )
    expect(bridge).toEqual([])
    expect(
      filterCampaignContacts(
        effective.analysis.records,
        'bridge',
        ALL_SOURCES,
      ).map((record) => record.number),
    ).toEqual([6])
    expect(effective.analysis.records[2].eligible).toBe(true)

    const exported = Papa.parse(
      serializeEligibleCsv(effective.analysis.records),
      { header: false },
    ).data
    expect(exported.join('\n')).not.toContain('id1@example.test')
    expect(exported.join('\n')).not.toContain('id2@example.test')

    const dispositions = reconcileRecords(effective.analysis.records).totals
    expect(dispositions.suppressed).toBe(2)
    expect(dispositions.eligible).toBe(5)
  })

  it('flags one-sided matches as conflicts and repeated audience IDs as ambiguous', () => {
    const base = audience()
    const oneSided = analyzeSuppressionMatches(
      parseSuppressionList('email,contact_id\nid1@example.test,UNKNOWN\n'),
      base.records,
    )
    expect(oneSided.rows[0]).toMatchObject({
      status: 'conflict',
      conflict: true,
      emailMatches: [1],
      idMatches: [],
      matchedRecordNumbers: [1],
    })

    const otherSide = analyzeSuppressionMatches(
      parseSuppressionList('email,contact_id\nunknown@example.test,001\n'),
      base.records,
    )
    expect(otherSide.rows[0]).toMatchObject({
      status: 'conflict',
      emailMatches: [],
      idMatches: [1],
      matchedRecordNumbers: [1],
    })

    const repeated = analyzeSuppressionMatches(
      parseSuppressionList('contact_id\nDUP\n'),
      base.records,
    )
    expect(repeated.rows[0]).toMatchObject({
      status: 'conflict',
      conflict: false,
      ambiguousId: true,
      idMatches: [6, 7],
      matchedRecordNumbers: [6, 7],
    })
    expect(repeated.conflictSourceRowCount).toBe(1)

    const neither = analyzeSuppressionMatches(
      parseSuppressionList('email,contact_id\nnone@example.test,NOPE\n'),
      base.records,
    )
    expect(neither.rows[0]).toMatchObject({
      status: 'unmatched',
      conflict: false,
      ambiguousId: false,
      matchedRecordNumbers: [],
    })
    expect(neither.unmatchedSourceRowCount).toBe(1)
  })

  it('reports exclusive source-row categories and counts affected audience rows once', () => {
    const base = audience()
    const list = parseSuppressionList(
      'email,contact_id,reason\n' +
        'id1@example.test,001,Both same\n' +
        'contact-only@example.test,UNKNOWN,Unmatched\n' +
        'id1@example.test,1,Conflict pair\n' +
        ',DUP,Repeated ID\n',
    )
    expect(list.ok).toBe(true)
    const matches = analyzeSuppressionMatches(list, base.records)
    expect(matches.matchedSourceRowCount).toBe(1)
    expect(matches.unmatchedSourceRowCount).toBe(1)
    expect(matches.conflictSourceRowCount).toBe(2)
    expect(
      matches.matchedSourceRowCount +
        matches.unmatchedSourceRowCount +
        matches.conflictSourceRowCount,
    ).toBe(list.rows.length)
    expect(matches.affectedRecordNumbers).toEqual([1, 2, 6, 7])
    expect(matches.affectedRowCount).toBe(4)

    const effective = applySuppressionToAnalysis(base, list)
    expect(effective.summary).toMatchObject({
      matchedSourceRowCount: 1,
      unmatchedSourceRowCount: 1,
      conflictSourceRowCount: 2,
      affectedRowCount: 4,
    })
    expect(effective.analysis.metrics.eligible).toBe(3)
    expect(effective.analysis.records[0].issues).toEqual(['Suppressed'])
    expect(effective.analysis.records[1].issues).toEqual(['Suppressed'])
    expect(effective.analysis.records[5].issues).toEqual(['Suppressed'])
    expect(effective.analysis.records[6].issues).toEqual(['Suppressed'])

    const report = Papa.parse(
      serializeValidationReport(
        filterFlaggedRecords(effective.analysis.records, 'all'),
      ),
      { header: false },
    ).data
    expect(report[0]).toEqual(['record_number', 'email', 'issues'])
    expect(report[1][0]).toBe('1')
    expect(report[1][2]).toBe('Suppressed')
  })

  it('rejects malformed or identifier-invalid rows as whole files', () => {
    const blankBoth = parseSuppressionList(
      'email,contact_id\n,   \n',
    )
    expect(blankBoth.ok).toBe(false)
    expect(blankBoth.error.code).toBe('MISSING_IDENTIFIER')
    expect(blankBoth.error.recordNumber).toBe(1)

    const invalidEmail = parseSuppressionList(
      'email,contact_id\nnot-an-email,001\n',
    )
    expect(invalidEmail.ok).toBe(false)
    expect(invalidEmail.error.code).toBe('INVALID_EMAIL')
    expect(invalidEmail.error.recordNumber).toBe(1)

    const malformed = parseSuppressionList(
      'email,contact_id\nid1@example.test,001,extra\n',
    )
    expect(malformed.ok).toBe(false)
    expect(malformed.error.code).toBe('FIELD_COUNT')
    expect(malformed.error.recordNumber).toBe(1)
  })
})
