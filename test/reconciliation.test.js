import { describe, expect, it } from 'vitest'
import { analyzeCsv, analyzeMappedCsv } from '../src/pipeline.js'
import { parseCsvStructure } from '../src/csv.js'
import { validateRecords } from '../src/validation.js'
import {
  DISPOSITION,
  getPrimaryDisposition,
  reconcileRecords,
} from '../src/reconciliation.js'
import { serializeEligibleCsv } from '../src/export.js'

const ALTERNATE_MAPPING = {
  email: 'Contact Email',
  first_name: 'Given Name',
  marketing_consent: 'Opt-In',
  loan_interest: 'Interest',
  source: 'Acquisition channel',
}

describe('Audience reconciliation', () => {
  it('assigns each primary disposition bucket and preserves issue labels', () => {
    const records = validateRecords([
      { number: 1, values: { email: 'ok@example.test', first_name: 'Ok', marketing_consent: 'yes', loan_interest: 'bridge' } },
      { number: 2, values: { email: 'bad-email', first_name: '', marketing_consent: 'yes', loan_interest: 'bridge' } },
      { number: 3, values: { email: 'dup@example.test', first_name: 'Dup', marketing_consent: 'yes', loan_interest: 'bridge' } },
      { number: 4, values: { email: 'DUP@example.test', first_name: 'Dup', marketing_consent: 'yes', loan_interest: 'bridge' } },
      { number: 5, values: { email: '', first_name: 'No Email', marketing_consent: 'no', loan_interest: 'bridge' } },
    ])

    const result = reconcileRecords(records)
    expect(result.records.map((record) => record.number)).toEqual([1, 2, 3, 4, 5])
    expect(result.records.map((record) => record.disposition.id)).toEqual([
      DISPOSITION.ELIGIBLE,
      DISPOSITION.INVALID_REQUIRED_DATA,
      DISPOSITION.DUPLICATE_EMAIL,
      DISPOSITION.DUPLICATE_EMAIL,
      DISPOSITION.CONSENT_NOT_CONFIRMED,
    ])
    expect(result.totals).toEqual({
      eligible: 1,
      suppressed: 0,
      consent_not_confirmed: 1,
      invalid_required_data: 1,
      duplicate_email: 2,
      excluded_by_duplicate_review: 0,
      needs_review: 0,
    })
    expect(result.issueCounts).toMatchObject({
      'Missing email': 1,
      'Invalid email': 1,
      'Duplicate email': 2,
      'Missing first name': 1,
      'Marketing consent not confirmed': 1,
    })
    expect(result.records[4].issues).toEqual([
      'Missing email',
      'Marketing consent not confirmed',
    ])
    expect(result.records[4].disposition.id).toBe(
      DISPOSITION.CONSENT_NOT_CONFIRMED,
    )
  })

  it('applies precedence consent before invalid data before duplicate email', () => {
    const consentFirst = {
      eligible: false,
      issues: ['Invalid email', 'Marketing consent not confirmed', 'Duplicate email'],
    }
    expect(getPrimaryDisposition(consentFirst).id).toBe(
      DISPOSITION.CONSENT_NOT_CONFIRMED,
    )
    expect(
      getPrimaryDisposition({
        eligible: false,
        issues: ['Missing first name', 'Duplicate email'],
      }).id,
    ).toBe(DISPOSITION.INVALID_REQUIRED_DATA)
    expect(
      getPrimaryDisposition({
        eligible: false,
        issues: ['Duplicate email'],
      }).id,
    ).toBe(DISPOSITION.DUPLICATE_EMAIL)
  })

  it('uses Needs review as the fallback for unexpected flagged results', () => {
    const result = reconcileRecords([
      { number: 1, eligible: false, issues: ['Unrecognized issue'] },
      { number: 2, eligible: false, issues: [] },
    ])
    expect(result.records.map((record) => record.disposition.id)).toEqual([
      DISPOSITION.NEEDS_REVIEW,
      DISPOSITION.NEEDS_REVIEW,
    ])
    expect(result.totals.needs_review).toBe(2)
    expect(result.acceptedCount).toBe(2)
  })

  it('returns zero totals for an empty accepted import', () => {
    const result = reconcileRecords([])
    expect(result.acceptedCount).toBe(0)
    expect(result.records).toEqual([])
    expect(result.totals).toEqual({
      eligible: 0,
      suppressed: 0,
      consent_not_confirmed: 0,
      invalid_required_data: 0,
      duplicate_email: 0,
      excluded_by_duplicate_review: 0,
      needs_review: 0,
    })
    expect(Object.values(result.issueCounts).every((count) => count === 0)).toBe(
      true,
    )
  })

  it('matches expected reconciled totals for all three fixtures and accounts for every row', async () => {
    const { default: demoCsv } = await import('../src/demo.csv?raw')
    const { default: sampleCsv } = await import(
      '../examples/campaignguard-synthetic-1000.csv?raw'
    )
    const { default: alternateCsv } = await import(
      '../examples/campaignguard-alternate-headers.csv?raw'
    )

    const demo = reconcileRecords(analyzeCsv(demoCsv).records)
    expect(demo.totals).toEqual({
      eligible: 4,
      suppressed: 0,
      consent_not_confirmed: 3,
      invalid_required_data: 1,
      duplicate_email: 2,
      excluded_by_duplicate_review: 0,
      needs_review: 0,
    })
    expect(demo.acceptedCount).toBe(10)

    const sampleAnalysis = analyzeCsv(sampleCsv)
    const sample = reconcileRecords(sampleAnalysis.records)
    expect(sample.totals).toEqual({
      eligible: 800,
      suppressed: 0,
      consent_not_confirmed: 90,
      invalid_required_data: 60,
      duplicate_email: 50,
      excluded_by_duplicate_review: 0,
      needs_review: 0,
    })
    expect(sample.acceptedCount).toBe(1000)
    expect(
      sample.totals.eligible +
        sample.totals.suppressed +
        sample.totals.consent_not_confirmed +
        sample.totals.invalid_required_data +
        sample.totals.duplicate_email +
        sample.totals.excluded_by_duplicate_review +
        sample.totals.needs_review,
    ).toBe(1000)
    expect(serializeEligibleCsv(sampleAnalysis.records).split(/\r?\n/).length).toBeGreaterThan(1)
    expect(sample.totals.eligible).toBe(
      sampleAnalysis.records.filter((record) => record.eligible).length,
    )

    const structure = parseCsvStructure(alternateCsv)
    const mapped = analyzeMappedCsv(structure, ALTERNATE_MAPPING)
    expect(mapped.ok).toBe(true)
    const alternate = reconcileRecords(mapped.records)
    expect(alternate.totals).toEqual({
      eligible: 2,
      suppressed: 0,
      consent_not_confirmed: 1,
      invalid_required_data: 2,
      duplicate_email: 2,
      excluded_by_duplicate_review: 0,
      needs_review: 0,
    })
    expect(alternate.acceptedCount).toBe(7)
    expect(alternate.records[4].issues).toEqual([
      'Invalid email',
      'Marketing consent not confirmed',
    ])
    expect(alternate.records[4].disposition.id).toBe(
      DISPOSITION.CONSENT_NOT_CONFIRMED,
    )
  })
})
