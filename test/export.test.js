import { describe, expect, it } from 'vitest'
import Papa from 'papaparse'
import { parseCsv } from '../src/csv.js'
import { validateRecords } from '../src/validation.js'
import {
  protectFormulaValue,
  serializeEligibleCsv,
} from '../src/export.js'
import { analyzeCsv } from '../src/pipeline.js'

function evaluatedFrom(body) {
  const result = parseCsv(
    'email,first_name,marketing_consent,loan_interest,extra\n' + body,
  )
  expect(result.ok).toBe(true)
  return validateRecords(result.records)
}

describe('CSV export', () => {
  it('exports only eligible records in source order with the four required columns and leaves memory unchanged', () => {
    const evaluated = evaluatedFrom(
      'first@example.test,One,yes,bridge,keep-a\n' +
        'bad@example.test,,yes,rental,keep-b\n' +
        'third@example.test,Three,yes,construction,keep-c\n' +
        'fourth@example.test,Four,yes,,keep-d\n',
    )
    const exported = serializeEligibleCsv(evaluated)
    const parsed = Papa.parse(exported, {
      header: false,
      skipEmptyLines: false,
    })
    expect(parsed.errors).toEqual([])
    expect(parsed.data[0]).toEqual([
      'email',
      'first_name',
      'marketing_consent',
      'loan_interest',
    ])
    expect(parsed.data.slice(1)).toEqual([
      ['first@example.test', 'One', 'yes', 'bridge'],
      ['third@example.test', 'Three', 'yes', 'construction'],
      ['fourth@example.test', 'Four', 'yes', ''],
    ])
    expect(evaluated[0].values.extra).toBe('keep-a')
    expect(evaluated[0].values).toHaveProperty('extra')
  })

  it('protects formula-like values with and without leading whitespace and leading tab/CR/LF', () => {
    expect(protectFormulaValue('=1+1')).toBe("'=1+1")
    expect(protectFormulaValue(' =1+1')).toBe("' =1+1")
    expect(protectFormulaValue('+cmd')).toBe("'+cmd")
    expect(protectFormulaValue('-2')).toBe("'-2")
    expect(protectFormulaValue('@cmd')).toBe("'@cmd")
    expect(protectFormulaValue('\tvalue')).toBe("'\tvalue")
    expect(protectFormulaValue('\rvalue')).toBe("'\rvalue")
    expect(protectFormulaValue('\nvalue')).toBe("'\nvalue")
    expect(protectFormulaValue('plain value')).toBe('plain value')
    expect(protectFormulaValue('a=1')).toBe('a=1')
  })

  it('round-trips commas, quotes, newlines, and protected values through Papa Parse', () => {
    const evaluated = evaluatedFrom(
      'one@example.test,"=SUM(A1:A2), ""quoted""",yes,bridge,extra\n' +
        'two@example.test,"Line one\nLine two",yes,rental,extra\n' +
        'three@example.test," @formula",yes,construction,extra\n',
    )
    const originalName = evaluated[0].values.first_name
    const exported = serializeEligibleCsv(evaluated)

    const reparsed = parseCsv(exported)
    expect(reparsed.ok).toBe(true)
    expect(reparsed.records).toHaveLength(3)
    expect(reparsed.records[0].values.first_name).toBe(
      `'=SUM(A1:A2), "quoted"`,
    )
    expect(reparsed.records[1].values.first_name).toBe('Line one\nLine two')
    expect(reparsed.records[2].values.first_name).toBe("' @formula")

    expect(evaluated[0].values.first_name).toBe(originalName)
  })
})

describe('Demo fixture', () => {
  it('exercises the main validation rules and all named segments through the public pipeline', async () => {
    const { default: demoCsv } = await import('../src/demo.csv?raw')
    const result = analyzeCsv(demoCsv)
    expect(result.ok).toBe(true)
    expect(result.metrics).toEqual({
      total: 10,
      eligible: 4,
      flagged: 6,
      readiness: 40,
    })
    expect(result.segments).toEqual({
      bridge: 1,
      rental: 1,
      construction: 1,
      unsegmented: 1,
    })
    const issues = result.records.flatMap((record) => record.issues)
    expect(issues).toContain('Invalid email')
    expect(issues).toContain('Duplicate email')
    expect(issues).toContain('Missing email')
    expect(issues).toContain('Missing first name')
    expect(issues).toContain('Marketing consent not confirmed')
  })
})
