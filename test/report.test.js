import { describe, expect, it } from 'vitest'
import Papa from 'papaparse'
import { analyzeCsv } from '../src/pipeline.js'
import { filterFlaggedRecords } from '../src/filters.js'
import { ISSUE } from '../src/validation.js'
import {
  REPORT_COLUMNS,
  serializeValidationReport,
} from '../src/export.js'
import { paginateRecords } from '../src/pagination.js'

function analyze() {
  const result = analyzeCsv(
    'email,first_name,marketing_consent,loan_interest,extra\n' +
      'dup@example.test,Dup,yes,bridge,x\n' +
      'ok@example.test,Ok,yes,rental,y\n' +
      'DUP@example.test,Dup Two,yes,construction,z\n' +
      '=not-an-email,,no,bridge,w\n',
  )
  expect(result.ok).toBe(true)
  return result
}

function parseReport(csv) {
  const parsed = Papa.parse(csv, { header: false, skipEmptyLines: false })
  expect(parsed.errors).toEqual([])
  return parsed.data
}

describe('Validation report export', () => {
  it('exports exactly the filtered flagged records in source order with every issue label', () => {
    const result = analyze()
    const matches = filterFlaggedRecords(result.records, 'all')
    const data = parseReport(serializeValidationReport(matches))

    expect(data[0]).toEqual(REPORT_COLUMNS)
    expect(REPORT_COLUMNS).toEqual(['record_number', 'email', 'issues'])
    expect(data.slice(1)).toEqual([
      ['1', 'dup@example.test', 'Duplicate email'],
      ['3', 'DUP@example.test', 'Duplicate email'],
      [
        '4',
        "'=not-an-email",
        'Invalid email | Missing first name | Marketing consent not confirmed',
      ],
    ])
  })

  it('scopes the report to the active issue filter', () => {
    const result = analyze()
    const matches = filterFlaggedRecords(
      result.records,
      ISSUE.DUPLICATE_EMAIL,
    )
    const data = parseReport(serializeValidationReport(matches))

    expect(data).toHaveLength(3)
    expect(data[1]).toEqual(['1', 'dup@example.test', 'Duplicate email'])
    expect(data[2]).toEqual(['3', 'DUP@example.test', 'Duplicate email'])
  })

  it('protects formula-like report fields without mutating stored values', () => {
    const result = analyze()
    const original = result.records[3].values.email
    const data = parseReport(
      serializeValidationReport(
        filterFlaggedRecords(result.records, ISSUE.INVALID_EMAIL),
      ),
    )

    expect(data[1][1]).toBe("'=not-an-email")
    expect(result.records[3].values.email).toBe(original)
    expect(result.records[3].values.email).toBe('=not-an-email')
  })

  it('reports every matching row across pagination pages', () => {
    const body = Array.from(
      { length: 50 },
      (_, index) =>
        `person${index + 1}@example.test,,yes,bridge\n`,
    ).join('')
    const result = analyzeCsv(
      'email,first_name,marketing_consent,loan_interest\n' + body,
    )
    expect(result.ok).toBe(true)
    const matches = filterFlaggedRecords(result.records, 'all')
    expect(matches).toHaveLength(50)
    const pageTwo = paginateRecords(matches, 2)
    expect(pageTwo.items).toHaveLength(25)
    expect(pageTwo.items[0].number).toBe(26)

    const data = parseReport(serializeValidationReport(matches))
    expect(data).toHaveLength(51)
    expect(data[1][0]).toBe('1')
    expect(data[50][0]).toBe('50')
  })
})
