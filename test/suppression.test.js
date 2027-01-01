import { describe, expect, it } from 'vitest'
import { parseCsvStructure } from '../src/csv.js'
import { analyzeCsv, analyzeMappedCsv } from '../src/pipeline.js'
import {
  applySuppression,
  applySuppressionToAnalysis,
  GENERIC_SUPPRESSION_REASON,
  getSuppressionReasons,
  parseSuppressionList,
} from '../src/suppression.js'
import { reconcileRecords } from '../src/reconciliation.js'
import { serializeEligibleCsv, serializeValidationReport } from '../src/export.js'
import { filterFlaggedRecords } from '../src/filters.js'
import { ISSUE } from '../src/validation.js'
import Papa from 'papaparse'

const SUPPRESSION_LIST =
  'email,reason\n' +
  'KENJI.MORI@example.test,Requested opt-out\n' +
  'hiro.tanaka@example.test,Hard bounce\n' +
  'ava.patel@example.test,Do not contact\n' +
  'unmatched@example.test,Unknown contact\n'

describe('Email suppression lists', () => {
  it('parses the synthetic fixture with raw rows, unique addresses, and reasons', async () => {
    const { default: fixture } = await import(
      '../examples/campaignguard-suppression.csv?raw'
    )
    const parsed = parseSuppressionList(fixture)
    expect(parsed.ok).toBe(true)
    expect(parsed.headers).toEqual(['email', 'reason'])
    expect(parsed.rows).toHaveLength(4)
    expect(parsed.rows[0]).toMatchObject({
      number: 1,
      email: 'KENJI.MORI@example.test',
      normalizedEmail: 'kenji.mori@example.test',
      reason: 'Requested opt-out',
    })
    expect(parsed.normalizedEmails).toEqual([
      'kenji.mori@example.test',
      'hiro.tanaka@example.test',
      'ava.patel@example.test',
      'unmatched@example.test',
    ])
    expect(parsed.reasons).toEqual([
      'Requested opt-out',
      'Hard bounce',
      'Do not contact',
      'Unknown contact',
    ])
  })

  it('rejects missing headers, contact_id, blank files, and blank/invalid email rows as a whole', () => {
    expect(parseSuppressionList('email\n').ok).toBe(true)
    expect(parseSuppressionList('email\n').rows).toEqual([])

    const missing = parseSuppressionList('address\nperson@example.test\n')
    expect(missing.ok).toBe(false)
    expect(missing.error.code).toBe('MISSING_IDENTIFIER_HEADER')

    const idOnly = parseSuppressionList(
      'contact_id,reason\n 001 ,Opt out\n',
    )
    expect(idOnly.ok).toBe(true)
    expect(idOnly.identifierMode).toBe('contact_id')
    expect(idOnly.rows[0].contactId).toBe('001')
    expect(idOnly.rows[0].values.contact_id).toBe(' 001 ')

    const both = parseSuppressionList(
      'email,contact_id\nperson@example.test,C-1\n',
    )
    expect(both.ok).toBe(true)
    expect(both.identifierMode).toBe('mixed')

    const blankFile = parseSuppressionList('\n\n')
    expect(blankFile.ok).toBe(false)

    const blankEmail = parseSuppressionList(
      'email,reason\nok@example.test,ok\n ,blank\n',
    )
    expect(blankEmail.ok).toBe(false)
    expect(blankEmail.error.code).toBe('MISSING_IDENTIFIER')
    expect(blankEmail.error.recordNumber).toBe(2)

    const blankEmailWithId = parseSuppressionList(
      'email,contact_id\n,CRM-0001\n',
    )
    expect(blankEmailWithId.ok).toBe(true)
    expect(blankEmailWithId.rows[0].normalizedEmail).toBe('')
    expect(blankEmailWithId.rows[0].contactId).toBe('CRM-0001')

    const neitherIdentifier = parseSuppressionList(
      'email,contact_id\nplain,  \n',
    )
    expect(neitherIdentifier.ok).toBe(false)
    expect(neitherIdentifier.error.code).toBe('INVALID_EMAIL')

    const invalidEmail = parseSuppressionList(
      'email\nnot-an-email\n',
    )
    expect(invalidEmail.ok).toBe(false)
    expect(invalidEmail.error.message).toContain('Record 1')

    const malformed = parseSuppressionList(
      'email,reason\nperson@example.test,Reason,extra\n',
    )
    expect(malformed.ok).toBe(false)
    expect(malformed.error.code).toBe('FIELD_COUNT')
    expect(malformed.error.recordNumber).toBe(1)
  })

  it('deduplicates repeated list addresses and preserves distinct reasons in source order', () => {
    const parsed = parseSuppressionList(
      'email,reason\n' +
        'A@example.test,First reason\n' +
        'a@example.test,Second reason\n' +
        'A@EXAMPLE.TEST,First reason\n' +
        'b@example.test,\n',
    )
    expect(parsed.ok).toBe(true)
    expect(parsed.rows).toHaveLength(4)
    expect(parsed.normalizedEmails).toEqual([
      'a@example.test',
      'b@example.test',
    ])
    expect(parsed.reasons).toEqual(['First reason', 'Second reason'])
    expect(getSuppressionReasons(parsed)).toEqual([
      'First reason',
      'Second reason',
    ])

    const noReason = parseSuppressionList('email\nonly@example.test\n')
    expect(noReason.ok).toBe(true)
    expect(noReason.reasons).toEqual([])
    expect(getSuppressionReasons(noReason)).toEqual([
      GENERIC_SUPPRESSION_REASON,
    ])
  })

  it('matches 3 unique demo addresses across 4 rows and leaves 3 eligible contacts', async () => {
    const { default: demoCsv } = await import('../src/demo.csv?raw')
    const { default: fixture } = await import(
      '../examples/campaignguard-suppression.csv?raw'
    )
    const demo = analyzeCsv(demoCsv)
    const list = parseSuppressionList(fixture)
    const effective = applySuppressionToAnalysis(demo, list)

    expect(effective.summary).toMatchObject({
      uniqueAddressCount: 4,
      matchedUniqueCount: 3,
      unmatchedUniqueCount: 1,
      affectedRowCount: 4,
    })
    expect(effective.analysis.metrics).toEqual({
      total: 10,
      eligible: 3,
      flagged: 7,
      readiness: 30,
    })
    expect(effective.analysis.segments).toEqual({
      bridge: 0,
      rental: 1,
      construction: 1,
      unsegmented: 1,
    })

    const records = effective.analysis.records
    expect(records[0].issues).toEqual([
      ISSUE.DUPLICATE_EMAIL,
      ISSUE.SUPPRESSED,
    ])
    expect(records[5].issues).toEqual([ISSUE.SUPPRESSED])
    expect(records[8].issues).toEqual([
      ISSUE.CONSENT_NOT_CONFIRMED,
      ISSUE.SUPPRESSED,
    ])
    expect(records[6].issues).toEqual([
      ISSUE.INVALID_EMAIL,
      ISSUE.CONSENT_NOT_CONFIRMED,
    ])
    expect(records[1].eligible).toBe(true)
    expect(records[2].eligible).toBe(true)
    expect(records[3].eligible).toBe(true)

    const reconciliation = reconcileRecords(records)
    expect(reconciliation.totals).toEqual({
      eligible: 3,
      suppressed: 4,
      consent_not_confirmed: 2,
      invalid_required_data: 1,
      duplicate_email: 0,
      excluded_by_duplicate_review: 0,
      needs_review: 0,
    })
    expect(
      Object.values(reconciliation.totals).reduce((sum, count) => sum + count, 0),
    ).toBe(10)
    expect(reconciliation.issueCounts).toMatchObject({
      Suppressed: 4,
      'Duplicate email': 2,
      'Marketing consent not confirmed': 3,
    })

    const exportRows = serializeEligibleCsv(records)
      .trim()
      .split(/\r?\n/)
    expect(exportRows).toHaveLength(4)
    expect(exportRows.join('\n')).not.toContain('kenji.mori@example.test')
    expect(exportRows.join('\n')).not.toContain('hiro.tanaka@example.test')
    expect(exportRows.join('\n')).not.toContain('ava.patel@example.test')
  })

  it('recomputes from base records so empty replacement and new lists do not accumulate stale Suppressed flags', async () => {
    const { default: demoCsv } = await import('../src/demo.csv?raw')
    const demo = analyzeCsv(demoCsv)
    const list = parseSuppressionList(SUPPRESSION_LIST)
    const suppressed = applySuppressionToAnalysis(demo, list)
    expect(suppressed.analysis.metrics.eligible).toBe(3)

    const emptyList = parseSuppressionList('email,reason\n')
    expect(emptyList.ok).toBe(true)
    const cleared = applySuppressionToAnalysis(demo, emptyList)
    expect(cleared.summary).toMatchObject({
      uniqueAddressCount: 0,
      matchedUniqueCount: 0,
      unmatchedUniqueCount: 0,
      affectedRowCount: 0,
    })
    expect(cleared.analysis.metrics).toEqual(demo.metrics)
    expect(cleared.analysis.segments).toEqual(demo.segments)
    expect(
      cleared.analysis.records.every(
        (record) => !record.issues.includes(ISSUE.SUPPRESSED),
      ),
    ).toBe(true)

    const secondList = parseSuppressionList(
      'email,reason\nava.patel@example.test,Updated\n',
    )
    const replaced = applySuppressionToAnalysis(demo, secondList)
    expect(replaced.analysis.metrics).toMatchObject({
      total: 10,
      eligible: 4,
      flagged: 6,
    })
    expect(
      replaced.analysis.records.filter((record) =>
        record.issues.includes(ISSUE.SUPPRESSED),
      ),
    ).toHaveLength(2)
    expect(replaced.analysis.records[0].issues).toEqual([
      ISSUE.DUPLICATE_EMAIL,
      ISSUE.SUPPRESSED,
    ])
    expect(replaced.analysis.records[4].issues).toEqual([
      ISSUE.DUPLICATE_EMAIL,
      ISSUE.SUPPRESSED,
    ])
    const replacedReconciliation = reconcileRecords(replaced.analysis.records)
    expect(replacedReconciliation.records[0].disposition.id).toBe('suppressed')
    expect(replacedReconciliation.records[4].disposition.id).toBe('suppressed')
    expect(replacedReconciliation.totals).toMatchObject({
      eligible: 4,
      suppressed: 2,
      duplicate_email: 0,
    })
  })

  it('keeps no-list behavior unchanged and strips prior suppression when reapplying', async () => {
    const { default: demoCsv } = await import('../src/demo.csv?raw')
    const { default: fixture } = await import(
      '../examples/campaignguard-suppression.csv?raw'
    )
    const demo = analyzeCsv(demoCsv)
    const noList = applySuppressionToAnalysis(demo, null)
    expect(noList.analysis.metrics).toEqual(demo.metrics)
    expect(noList.analysis.segments).toEqual(demo.segments)
    expect(noList.analysis.records).toEqual(demo.records)
    expect(noList.summary.uniqueAddressCount).toBe(0)

    const list = parseSuppressionList(fixture)
    const once = applySuppression(demo.records, list).records
    const twice = applySuppression(once, list).records
    expect(twice).toEqual(once)
  })

  it('keeps the report schema with the stable Suppressed issue label and filters suppressed rows', async () => {
    const { default: demoCsv } = await import('../src/demo.csv?raw')
    const { default: fixture } = await import(
      '../examples/campaignguard-suppression.csv?raw'
    )
    const effective = applySuppressionToAnalysis(
      analyzeCsv(demoCsv),
      parseSuppressionList(fixture),
    )
    const records = effective.analysis.records
    const suppressed = filterFlaggedRecords(records, ISSUE.SUPPRESSED)
    expect(suppressed.map((record) => record.number)).toEqual([1, 5, 6, 9])

    const report = serializeValidationReport(
      filterFlaggedRecords(records, 'all'),
    )
    const parsed = Papa.parse(report, { header: false, skipEmptyLines: false })
    expect(parsed.errors).toEqual([])
    expect(parsed.data[0]).toEqual(['record_number', 'email', 'issues'])
    const byNumber = new Map(parsed.data.slice(1).map((row) => [row[0], row]))
    expect(byNumber.get('1')[2]).toBe('Duplicate email | Suppressed')
    expect(byNumber.get('6')[2]).toBe('Suppressed')
    expect(report).not.toContain('Requested opt-out')
    expect(report).not.toContain('Unknown contact')
  })

  it('matches mapped alternate records through the same effective pipeline', async () => {
    const { default: alternateCsv } = await import(
      '../examples/campaignguard-alternate-headers.csv?raw'
    )
    const structure = parseCsvStructure(alternateCsv)
    const mapped = analyzeMappedCsv(structure, {
      email: 'Contact Email',
      first_name: 'Given Name',
      marketing_consent: 'Opt-In',
      loan_interest: 'Interest',
      source: 'Acquisition channel',
    })
    expect(mapped.ok).toBe(true)
    const list = parseSuppressionList(
      'email,reason\nMAYA.CHEN@example.test,Do not contact\n',
    )
    const effective = applySuppressionToAnalysis(mapped, list)
    expect(effective.summary).toMatchObject({
      matchedUniqueCount: 1,
      unmatchedUniqueCount: 0,
      affectedRowCount: 2,
    })
    expect(effective.analysis.metrics.eligible).toBe(2)
    expect(effective.analysis.records[0].issues).toEqual([
      ISSUE.DUPLICATE_EMAIL,
      ISSUE.SUPPRESSED,
    ])
    expect(effective.analysis.records[3].issues).toEqual([
      ISSUE.DUPLICATE_EMAIL,
      ISSUE.SUPPRESSED,
    ])
    const reconciliation = reconcileRecords(effective.analysis.records)
    expect(reconciliation.records[0].disposition.id).toBe('suppressed')
    expect(reconciliation.records[3].disposition.id).toBe('suppressed')
    expect(reconciliation.totals).toMatchObject({
      eligible: 2,
      suppressed: 2,
      duplicate_email: 0,
    })
  })

  it('preserves existing ineligibility for unmatched records, including the Needs review fallback', () => {
    const base = {
      records: [
        {
          number: 1,
          values: { email: 'unmatched-a@example.test', first_name: 'A', marketing_consent: 'yes', loan_interest: 'bridge' },
          issues: [],
          eligible: false,
        },
        {
          number: 2,
          values: { email: 'unmatched-b@example.test', first_name: 'B', marketing_consent: 'yes', loan_interest: 'bridge' },
          issues: ['Unrecognized issue'],
          eligible: false,
        },
        {
          number: 3,
          values: { email: 'suppressed@example.test', first_name: 'C', marketing_consent: 'yes', loan_interest: 'bridge' },
          issues: [ISSUE.DUPLICATE_EMAIL],
          eligible: false,
        },
      ],
    }
    const list = parseSuppressionList('email\nsuppressed@example.test\n')
    const effective = applySuppressionToAnalysis(base, list)
    expect(effective.analysis.records[0].eligible).toBe(false)
    expect(effective.analysis.records[1].eligible).toBe(false)
    expect(effective.analysis.records[2].issues).toEqual([
      ISSUE.DUPLICATE_EMAIL,
      ISSUE.SUPPRESSED,
    ])
    const reconciliation = reconcileRecords(effective.analysis.records)
    expect(reconciliation.records.map((record) => record.disposition.id)).toEqual([
      'needs_review',
      'needs_review',
      'suppressed',
    ])
  })
})
