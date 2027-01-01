import { describe, expect, it } from 'vitest'
import { analyzeCsv, analyzeMappedCsv } from '../src/pipeline.js'
import { parseCsvStructure } from '../src/csv.js'
import {
  applyCorrectionsToRecords,
  revalidateAudienceCorrections,
  validateCorrection,
} from '../src/corrections.js'
import { parseSuppressionList } from '../src/suppression.js'
import { serializeEligibleCsv } from '../src/export.js'
import { filterCampaignContacts } from '../src/campaign.js'
import Papa from 'papaparse'

function exportRows(records) {
  return Papa.parse(serializeEligibleCsv(records), {
    header: false,
    skipEmptyLines: true,
  }).data
}

describe('Controlled field corrections', () => {
  it('allows a corrected first name to make a row eligible and preserves source evidence', () => {
    const base = analyzeCsv(
      'email,first_name,marketing_consent,loan_interest,source,contact_id\n' +
        'a@example.test,,yes,bridge,event,ID-1\n',
    )
    const evaluated = revalidateAudienceCorrections(base, {
      '1': { first_name: 'Ada' },
    })

    expect(evaluated.analysis.metrics).toEqual({
      total: 1,
      eligible: 1,
      flagged: 0,
      readiness: 100,
    })
    const record = evaluated.analysis.records[0]
    expect(record).toMatchObject({
      number: 1,
      eligible: true,
      issues: [],
      values: { first_name: 'Ada' },
      originalEmail: 'a@example.test',
      originalCanonicalValues: { first_name: '' },
    })
    expect(base.records[0].values.first_name).toBe('')
    expect(exportRows(evaluated.analysis.records)).toEqual([
      ['email', 'first_name', 'marketing_consent', 'loan_interest'],
      ['a@example.test', 'Ada', 'yes', 'bridge'],
    ])
  })

  it('revalidates the whole audience so a corrected email can introduce a duplicate', () => {
    const base = analyzeCsv(
      'email,first_name,marketing_consent,loan_interest\n' +
        'a@example.test,A,yes,bridge\n' +
        'bad-email,B,yes,rental\n',
    )
    const evaluated = revalidateAudienceCorrections(base, {
      '2': { email: 'A@Example.test' },
    })

    expect(evaluated.analysis.metrics).toEqual({
      total: 2,
      eligible: 0,
      flagged: 2,
      readiness: 0,
    })
    expect(evaluated.analysis.records.map((record) => record.issues)).toEqual([
      ['Duplicate email'],
      ['Duplicate email'],
    ])
    expect(evaluated.analysis.records[1]).toMatchObject({
      number: 2,
      values: { email: 'A@Example.test' },
      originalCanonicalValues: { email: 'bad-email' },
    })
    expect(exportRows(evaluated.analysis.records)).toEqual([
      ['email', 'first_name', 'marketing_consent', 'loan_interest'],
    ])
  })

  it('cannot bypass unconfirmed consent with an email correction', () => {
    const base = analyzeCsv(
      'email,first_name,marketing_consent,loan_interest\n' +
        'bad-email,C,no,bridge\n',
    )
    const evaluated = revalidateAudienceCorrections(base, {
      '1': { email: 'valid@example.test' },
    })
    const record = evaluated.analysis.records[0]
    expect(record.values.marketing_consent).toBe('no')
    expect(record.eligible).toBe(false)
    expect(record.issues).toEqual(['Marketing consent not confirmed'])
    expect(evaluated.analysis.metrics.eligible).toBe(0)
  })

  it('checks suppression against original email, corrected email, and unchanged contact ID', () => {
    const base = analyzeCsv(
      'email,first_name,marketing_consent,loan_interest,contact_id\n' +
        'orig@example.test,,yes,bridge,ID-9\n',
    )
    const corrections = {
      '1': { first_name: 'Ada', email: 'corrected@example.test' },
    }

    const originalList = parseSuppressionList(
      'email,reason\nORIG@example.test,Original match\n',
    )
    const byOriginal = revalidateAudienceCorrections(
      base,
      corrections,
      originalList,
    )
    expect(byOriginal.analysis.records[0]).toMatchObject({
      number: 1,
      eligible: false,
      values: { email: 'corrected@example.test', first_name: 'Ada' },
      originalEmail: 'orig@example.test',
    })
    expect(byOriginal.analysis.records[0].issues).toContain('Suppressed')
    expect(byOriginal.summary).toMatchObject({
      matchedUniqueCount: 1,
      affectedRowCount: 1,
    })

    const correctedList = parseSuppressionList(
      'email,reason\nCORRECTED@example.test,Corrected match\n',
    )
    const byCorrected = revalidateAudienceCorrections(
      base,
      corrections,
      correctedList,
    )
    expect(byCorrected.analysis.records[0].issues).toContain('Suppressed')

    const idList = parseSuppressionList(
      'contact_id,reason\nID-9,ID match\n',
    )
    const byId = revalidateAudienceCorrections(base, corrections, idList)
    expect(byId.analysis.records[0].issues).toContain('Suppressed')
  })

  it('preserves mapped source values through correction, undo, and reset and reverts exports', () => {
    const structure = parseCsvStructure(
      'Contact Email,Given Name,Opt-In,Interest,Acquisition channel\n' +
        'bad-email,,yes,bridge,event\n',
    )
    const mapped = analyzeMappedCsv(structure, {
      email: 'Contact Email',
      first_name: 'Given Name',
      marketing_consent: 'Opt-In',
      loan_interest: 'Interest',
      source: 'Acquisition channel',
    })
    expect(mapped.ok).toBe(true)

    const corrected = revalidateAudienceCorrections(mapped, {
      '1': { email: 'fixed@example.test', first_name: 'Ada' },
    })
    expect(corrected.analysis.metrics.eligible).toBe(1)
    const record = corrected.analysis.records[0]
    expect(record.number).toBe(1)
    expect(record.originalValues).toEqual({
      'Contact Email': 'bad-email',
      'Given Name': '',
      'Opt-In': 'yes',
      'Interest': 'bridge',
      'Acquisition channel': 'event',
    })
    expect(record.originalCanonicalValues.email).toBe('bad-email')
    expect(record.values.email).toBe('fixed@example.test')
    expect(record.values.loan_interest).toBe('bridge')

    const bridge = filterCampaignContacts(
      corrected.analysis.records,
      'bridge',
      '',
    )
    expect(bridge).toHaveLength(1)
    expect(exportRows(bridge)).toHaveLength(2)

    const undone = revalidateAudienceCorrections(mapped, {}, null)
    expect(undone.analysis.metrics).toEqual(mapped.metrics)
    expect(undone.analysis.records[0].values.email).toBe('bad-email')
    expect(undone.analysis.records[0].values.first_name).toBe('')
    expect(
      filterCampaignContacts(undone.analysis.records, 'bridge', ''),
    ).toHaveLength(0)
    expect(exportRows(undone.analysis.records)).toHaveLength(1)

    const reset = applyCorrectionsToRecords(mapped.records, {})
    expect(reset[0].values).toEqual(mapped.records[0].values)
    expect(reset[0].originalValues).toEqual(mapped.records[0].originalValues)
  })

  it('validates only changed fields while allowing a correction beside an existing issue', () => {
    expect(
      validateCorrection(
        { email: 'bad-email', first_name: '' },
        { email: 'bad-email', first_name: 'Ada' },
      ),
    ).toEqual({
      ok: true,
      errors: [],
      changes: [{ field: 'first_name', before: '', after: 'Ada' }],
    })
    expect(
      validateCorrection(
        { email: 'bad\nemail@example.test', first_name: '' },
        { first_name: 'Ada' },
      ),
    ).toEqual({
      ok: true,
      errors: [],
      changes: [{ field: 'first_name', before: '', after: 'Ada' }],
    })
    expect(
      validateCorrection(
        { email: 'bad-email', first_name: '' },
        { email: 'fixed@example.test', first_name: '' },
      ).ok,
    ).toBe(true)

    expect(
      validateCorrection(
        { email: 'old@example.test', first_name: 'Ada' },
        { email: 'not-an-email', first_name: 'Ada' },
      ).errors[0].code,
    ).toBe('INVALID_EMAIL')
    expect(
      validateCorrection(
        { email: 'old@example.test', first_name: 'Ada' },
        { email: 'old@example.test', first_name: '   ' },
      ).errors[0].code,
    ).toBe('BLANK_FIRST_NAME')
    expect(
      validateCorrection(
        { email: 'old@example.test', first_name: 'Ada' },
        { email: 'old@example.test', first_name: 'Ada' },
      ).errors[0].code,
    ).toBe('NO_CHANGE')
  })

  it('preserves an untouched embedded-newline email through first-name correction and allows an explicit email repair', () => {
    const base = analyzeCsv(
      'email,first_name,marketing_consent,loan_interest,source,contact_id\n' +
        '"a@\nexample.test",,yes,bridge,event,NL-1\n' +
        'ok@example.test,Ok,yes,bridge,event,OK-1\n',
    )
    expect(base.records[0].values.email).toBe('a@\nexample.test')

    const firstOnly = revalidateAudienceCorrections(base, {
      '1': { first_name: 'Ada' },
    })
    const flaggedRecord = firstOnly.analysis.records[0]
    expect(flaggedRecord.values.email).toBe('a@\nexample.test')
    expect(flaggedRecord.originalEmail).toBe('a@\nexample.test')
    expect(flaggedRecord.eligible).toBe(false)
    expect(flaggedRecord.issues).toEqual(['Invalid email'])
    expect(firstOnly.analysis.metrics).toEqual({
      total: 2,
      eligible: 1,
      flagged: 1,
      readiness: 50,
    })
    expect(exportRows(firstOnly.analysis.records)).toEqual([
      ['email', 'first_name', 'marketing_consent', 'loan_interest'],
      ['ok@example.test', 'Ok', 'yes', 'bridge'],
    ])
    expect(
      filterCampaignContacts(firstOnly.analysis.records, 'bridge', ''),
    ).toHaveLength(1)

    const repaired = revalidateAudienceCorrections(base, {
      '1': { first_name: 'Ada', email: 'nora@example.test' },
    })
    expect(repaired.analysis.records[0].eligible).toBe(true)
    expect(repaired.analysis.records[0].values.email).toBe(
      'nora@example.test',
    )
    expect(repaired.analysis.records[0].originalEmail).toBe(
      'a@\nexample.test',
    )
    expect(repaired.analysis.metrics).toEqual({
      total: 2,
      eligible: 2,
      flagged: 0,
      readiness: 100,
    })
    expect(exportRows(repaired.analysis.records)).toHaveLength(3)
    expect(
      filterCampaignContacts(repaired.analysis.records, 'bridge', ''),
    ).toHaveLength(2)
  })
})
