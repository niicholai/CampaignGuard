import { describe, expect, it } from 'vitest'
import { parseCsv } from '../src/csv.js'
import { validateRecords } from '../src/validation.js'

describe('CSV import', () => {
  it('parses required and extra columns, quoted commas, embedded newlines, and preserves order and values', () => {
    const csv =
      ' email ,first_name,marketing_consent,loan_interest,notes\n' +
      'ada@example.test,Ada,yes,bridge,"likes commas, and quotes"\n' +
      'bob@example.test,Bob,no,rental,"line one\nline two"\n'

    const result = parseCsv(csv)
    expect(result.ok).toBe(true)
    expect(result.headers).toEqual([
      'email',
      'first_name',
      'marketing_consent',
      'loan_interest',
      'notes',
    ])
    expect(result.records).toHaveLength(2)
    expect(result.records[0].number).toBe(1)
    expect(result.records[0].values).toEqual({
      email: 'ada@example.test',
      first_name: 'Ada',
      marketing_consent: 'yes',
      loan_interest: 'bridge',
      notes: 'likes commas, and quotes',
    })
    expect(result.records[1].number).toBe(2)
    expect(result.records[1].values.notes).toBe('line one\nline two')
  })

  it('accepts a leading BOM and trims header whitespace', () => {
    const result = parseCsv(
      '\uFEFF  email ,first_name,marketing_consent,loan_interest \n' +
        'a@example.test,A,yes,bridge\n',
    )
    expect(result.ok).toBe(true)
    expect(result.records[0].values.email).toBe('a@example.test')
  })

  it('rejects a blank file as a missing-header error', () => {
    const result = parseCsv('\n\n')
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('MISSING_HEADERS')
    expect(result.error.message).toMatch(/blank|header/i)
  })

  it('rejects missing required headers', () => {
    const result = parseCsv('email,first_name\nada@example.test,Ada\n')
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('MISSING_HEADERS')
    expect(result.error.message).toContain('marketing_consent')
    expect(result.error.message).toContain('loan_interest')
  })

  it('rejects duplicate headers after trimming, case-sensitively', () => {
    const result = parseCsv(
      'email, first_name ,first_name,marketing_consent,loan_interest\n',
    )
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('DUPLICATE_HEADERS')
    expect(result.error.message).toContain('first_name')
  })

  it('rejects short and long records with actionable record numbers', () => {
    const short = parseCsv(
      'email,first_name,marketing_consent,loan_interest\na@example.test,A,yes\n',
    )
    expect(short.ok).toBe(false)
    expect(short.error.code).toBe('FIELD_COUNT')
    expect(short.error.recordNumber).toBe(1)
    expect(short.error.message).toContain('Record 1')

    const long = parseCsv(
      'email,first_name,marketing_consent,loan_interest\n' +
        'a@example.test,A,yes,bridge\n' +
        'b@example.test,B,yes,rental,extra\n',
    )
    expect(long.ok).toBe(false)
    expect(long.error.recordNumber).toBe(2)
    expect(long.error.message).toContain('Record 2')
  })

  it('rejects an unterminated quoted field with its record number', () => {
    const result = parseCsv(
      'email,first_name,marketing_consent,loan_interest\n' +
        'a@example.test,A,yes,bridge\n' +
        'b@example.test,"Bob,yes,rental\n',
    )
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('MALFORMED_CSV')
    expect(result.error.recordNumber).toBe(2)
    expect(result.error.message).toMatch(/Record 2: Unterminated quoted field/)
  })

  it('returns an empty dataset for a header-only file', () => {
    const result = parseCsv(
      'email,first_name,marketing_consent,loan_interest\n',
    )
    expect(result.ok).toBe(true)
    expect(result.records).toEqual([])
  })

  it('treats a record containing only quoted empty fields as a field-count error', () => {
    const result = parseCsv(
      'email,first_name,marketing_consent,loan_interest\n""\n',
    )
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('FIELD_COUNT')
    expect(result.error.recordNumber).toBe(1)
    expect(result.error.message).toContain('Record 1')
  })

  it('excludes preceding physical empty lines from the malformed record number', () => {
    const result = parseCsv(
      'email,first_name,marketing_consent,loan_interest\n' +
        '\n' +
        'a@example.test,A,yes,bridge\n' +
        '\n' +
        '""\n',
    )
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('FIELD_COUNT')
    expect(result.error.recordNumber).toBe(2)
    expect(result.error.message).toContain('Record 2')
  })

  it('retains an extra __proto__ column as an own data property', () => {
    const result = parseCsv(
      'email,first_name,marketing_consent,loan_interest,__proto__\n' +
        'a@example.test,A,yes,bridge,keep-me\n',
    )
    expect(result.ok).toBe(true)
    expect(result.headers).toContain('__proto__')
    const values = result.records[0].values
    expect(Object.prototype.hasOwnProperty.call(values, '__proto__')).toBe(true)
    expect(values.__proto__).toBe('keep-me')
    expect(values.email).toBe('a@example.test')
  })

  it('handles carriage-return-only line endings without an extra trailing record', () => {
    const headerOnly = parseCsv(
      'email,first_name,marketing_consent,loan_interest\r',
    )
    expect(headerOnly.ok).toBe(true)
    expect(headerOnly.records).toEqual([])

    const oneRow = parseCsv(
      'email,first_name,marketing_consent,loan_interest\r' +
        'a@example.test,A,yes,bridge\r',
    )
    expect(oneRow.ok).toBe(true)
    expect(oneRow.records).toHaveLength(1)
    expect(oneRow.records[0].number).toBe(1)
    expect(oneRow.records[0].values).toEqual({
      email: 'a@example.test',
      first_name: 'A',
      marketing_consent: 'yes',
      loan_interest: 'bridge',
    })
  })

  it('handles CR-only files with quoted line breaks while preserving empty-line and quoted-empty behavior', () => {
    const result = parseCsv(
      'email,first_name,marketing_consent,loan_interest,notes\r' +
        '\r' +
        'a@example.test,A,yes,bridge,"line one\rline two"\r' +
        '\r' +
        'b@example.test,B,yes,rental,plain\r',
    )
    expect(result.ok).toBe(true)
    expect(result.records).toHaveLength(2)
    expect(result.records[0].number).toBe(1)
    expect(result.records[0].values.notes).toBe('line one\rline two')
    expect(result.records[1].number).toBe(2)

    const quotedEmpty = parseCsv(
      'email,first_name,marketing_consent,loan_interest\r\r""\r',
    )
    expect(quotedEmpty.ok).toBe(false)
    expect(quotedEmpty.error.code).toBe('FIELD_COUNT')
    expect(quotedEmpty.error.recordNumber).toBe(1)
  })

  it('ignores physically empty lines but keeps a delimiter-only record', () => {
    const result = parseCsv(
      'email,first_name,marketing_consent,loan_interest\n' +
        '\n' +
        ',,,\n' +
        '\n' +
        'a@example.test,A,yes,bridge\n' +
        '\n',
    )
    expect(result.ok).toBe(true)
    expect(result.records).toHaveLength(2)
    expect(result.records[0].number).toBe(1)
    expect(result.records[0].values).toEqual({
      email: '',
      first_name: '',
      marketing_consent: '',
      loan_interest: '',
    })
    expect(result.records[1].number).toBe(2)

    const evaluated = validateRecords(result.records)
    expect(evaluated[0].eligible).toBe(false)
    expect(evaluated[0].issues).toEqual([
      'Missing email',
      'Missing first name',
      'Marketing consent not confirmed',
    ])
  })
})
