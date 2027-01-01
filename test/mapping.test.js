import { describe, expect, it } from 'vitest'
import Papa from 'papaparse'
import {
  missingRequiredHeaders,
  parseCsv,
  parseCsvStructure,
} from '../src/csv.js'
import {
  MAPPING_FIELDS,
  mapCsvRecords,
  suggestMapping,
  validateMapping,
} from '../src/mapping.js'
import {
  analyzeCsv,
  analyzeMappedCsv,
  analyzeParsedStructure,
} from '../src/pipeline.js'
import {
  serializeEligibleCsv,
  serializeValidationReport,
} from '../src/export.js'
import { filterFlaggedRecords } from '../src/filters.js'

function parseRows(csv) {
  return Papa.parse(csv, { header: false, skipEmptyLines: false }).data
}

const ALTERNATE_HEADER =
  'Contact Email,Given Name,Opt-In,Interest,Acquisition channel\n' +
  'maya.chen@example.test,Maya,yes,Bridge,event\n' +
  'liam.ortiz@example.test,Liam, YES ,rental,referral\n' +
  'noah.patel@example.test,,yes,construction,event\n' +
  'maya.chen@example.test,Maya,yes,rental,event\n' +
  'bad-email,Zoë,no,bridge,partner\n' +
  ',Ines,yes,bridge,\n' +
  'priya.nair@example.test,Priya,yes,Bridge,event\n'

const VALID_MAPPING = {
  email: 'Contact Email',
  first_name: 'Given Name',
  marketing_consent: 'Opt-In',
  loan_interest: 'Interest',
  source: 'Acquisition channel',
}

describe('Structural CSV parsing and mapping', () => {
  it('exposes structurally valid alternate headers before the required-header gate', () => {
    const structure = parseCsvStructure(ALTERNATE_HEADER)
    expect(structure.ok).toBe(true)
    expect(structure.headers).toEqual([
      'Contact Email',
      'Given Name',
      'Opt-In',
      'Interest',
      'Acquisition channel',
    ])
    expect(missingRequiredHeaders(structure.headers)).toEqual([
      'email',
      'first_name',
      'marketing_consent',
      'loan_interest',
    ])
    expect(parseCsv(ALTERNATE_HEADER).ok).toBe(false)
    expect(parseCsv(ALTERNATE_HEADER).error.code).toBe('MISSING_HEADERS')
  })

  it('rejects missing and reused mappings, including duplicate source headers', () => {
    const structure = parseCsvStructure(ALTERNATE_HEADER)
    expect(validateMapping({ ...VALID_MAPPING, email: '' }, structure.headers)).toMatchObject({
      ok: false,
    })
    expect(
      validateMapping(
        { ...VALID_MAPPING, first_name: VALID_MAPPING.email },
        structure.headers,
      ).errors,
    ).toEqual([
      expect.objectContaining({ code: 'REUSED_MAPPING', field: 'first_name' }),
    ])
    expect(
      validateMapping({ ...VALID_MAPPING, source: VALID_MAPPING.email }, structure.headers)
        .errors,
    ).toEqual([
      expect.objectContaining({ code: 'REUSED_MAPPING', field: 'source' }),
    ])

    const duplicateSource = parseCsvStructure(
      'Contact Email,Given Name,Opt-In,Interest,Source, Source \n' +
        'a@example.test,A,yes,bridge,event,event\n',
    )
    expect(duplicateSource.ok).toBe(false)
    expect(duplicateSource.error.code).toBe('DUPLICATE_HEADERS')
  })

  it('rejects malformed rows structurally before mapping', () => {
    const result = parseCsvStructure(
      'Contact Email,Given Name,Opt-In,Interest\n' +
        'a@example.test,A,yes,bridge\n' +
        'b@example.test,B,yes\n',
    )
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('FIELD_COUNT')
    expect(result.error.recordNumber).toBe(2)
  })

  it('preserves BOM/Unicode, embedded newlines, source record numbers, and original values through mapping', () => {
    const structure = parseCsvStructure(
      '\uFEFFContact Email,Given Name,Opt-In,Interest,Acquisition channel\n' +
        'a@example.test,"Zoë, Jr",yes,bridge,"line one\nline two"\n',
    )
    expect(structure.ok).toBe(true)
    expect(structure.records[0].number).toBe(1)
    expect(structure.records[0].values['Given Name']).toBe('Zoë, Jr')
    expect(structure.records[0].values['Acquisition channel']).toBe(
      'line one\nline two',
    )

    const mapped = mapCsvRecords(structure, {
      ...VALID_MAPPING,
      email: 'Contact Email',
      first_name: 'Given Name',
      marketing_consent: 'Opt-In',
      loan_interest: 'Interest',
      source: 'Acquisition channel',
    })
    expect(mapped.ok).toBe(true)
    expect(mapped.records[0]).toMatchObject({
      number: 1,
      values: {
        email: 'a@example.test',
        first_name: 'Zoë, Jr',
        marketing_consent: 'yes',
        loan_interest: 'bridge',
        source: 'line one\nline two',
      },
      originalValues: {
        'Contact Email': 'a@example.test',
        'Given Name': 'Zoë, Jr',
      },
    })
  })

  it('suggests exact canonical header matches and allows unmapped extra columns', () => {
    const structure = parseCsvStructure(
      'email,Full Name,marketing_consent,loan_interest,Extra\n' +
        'a@example.test,A,no,bridge,ignored\n',
    )
    const suggested = suggestMapping(structure.headers)
    expect(suggested).toEqual({
      email: 'email',
      first_name: '',
      marketing_consent: 'marketing_consent',
      loan_interest: 'loan_interest',
      source: '',
      contact_id: '',
    })
    expect(MAPPING_FIELDS).toEqual([
      'email',
      'first_name',
      'marketing_consent',
      'loan_interest',
      'source',
      'contact_id',
    ])
    expect(
      validateMapping(
        { ...suggested, first_name: 'Full Name' },
        structure.headers,
      ).ok,
    ).toBe(true)
    const mapped = analyzeMappedCsv(structure, {
      ...suggested,
      first_name: 'Full Name',
    })
    expect(mapped.ok).toBe(true)
    expect(mapped.metrics.total).toBe(1)
    expect(mapped.metrics.eligible).toBe(0)
    expect(mapped.records[0].issues).toEqual([
      'Marketing consent not confirmed',
    ])
  })

  it('produces equivalent canonical and mapped outcomes for the alternate fixture', async () => {
    const { default: alternateCsv } = await import(
      '../examples/campaignguard-alternate-headers.csv?raw'
    )
    const structure = parseCsvStructure(alternateCsv)
    expect(structure.ok).toBe(true)
    expect(validateMapping(VALID_MAPPING, structure.headers).ok).toBe(true)

    const mapped = analyzeMappedCsv(structure, VALID_MAPPING)
    expect(mapped.ok).toBe(true)
    expect(mapped.metrics).toEqual({
      total: 7,
      eligible: 2,
      flagged: 5,
      readiness: 29,
    })
    expect(mapped.segments).toEqual({
      bridge: 1,
      rental: 1,
      construction: 0,
      unsegmented: 0,
    })
    expect(
      mapped.records
        .filter((record) => !record.eligible)
        .map((record) => [record.number, record.issues]),
    ).toEqual([
      [1, ['Duplicate email']],
      [3, ['Missing first name']],
      [4, ['Duplicate email']],
      [5, ['Invalid email', 'Marketing consent not confirmed']],
      [6, ['Missing email']],
    ])

    const canonicalCsv =
      'email,first_name,marketing_consent,loan_interest,source\n' +
      'maya.chen@example.test,Maya,yes,Bridge,event\n' +
      'liam.ortiz@example.test,Liam, YES ,rental,referral\n' +
      'noah.patel@example.test,,yes,construction,event\n' +
      'maya.chen@example.test,Maya,yes,rental,event\n' +
      'bad-email,Zoë,no,bridge,partner\n' +
      ',Ines,yes,bridge,\n' +
      'priya.nair@example.test,Priya,yes,Bridge,event\n'
    const canonical = analyzeCsv(canonicalCsv)
    expect(canonical.ok).toBe(true)
    expect(mapped.metrics).toEqual(canonical.metrics)
    expect(mapped.segments).toEqual(canonical.segments)
    expect(
      mapped.records.map((record) => ({
        number: record.number,
        values: record.values,
        issues: record.issues,
        eligible: record.eligible,
      })),
    ).toEqual(
      canonical.records.map((record) => ({
        number: record.number,
        values: record.values,
        issues: record.issues,
        eligible: record.eligible,
      })),
    )
  })

  it('keeps the existing standard fixtures unchanged through direct analysis', async () => {
    const { default: demoCsv } = await import('../src/demo.csv?raw')
    const { default: sampleCsv } = await import(
      '../examples/campaignguard-synthetic-1000.csv?raw'
    )
    const demo = analyzeCsv(demoCsv)
    expect(demo.metrics).toEqual({
      total: 10,
      eligible: 4,
      flagged: 6,
      readiness: 40,
    })
    expect(demo.segments).toEqual({
      bridge: 1,
      rental: 1,
      construction: 1,
      unsegmented: 1,
    })

    const sample = analyzeCsv(sampleCsv)
    expect(sample.metrics).toEqual({
      total: 1000,
      eligible: 800,
      flagged: 200,
      readiness: 80,
    })
    expect(sample.segments).toEqual({
      bridge: 360,
      rental: 280,
      construction: 160,
      unsegmented: 0,
    })

    const parsed = parseCsv(sampleCsv)
    expect(parsed.ok).toBe(true)
    const direct = analyzeParsedStructure(parsed)
    expect(direct.metrics).toEqual(sample.metrics)
    expect(direct.segments).toEqual(sample.segments)
  })

  it('keeps eligible export and validation report parity for original and mapped fixtures', async () => {
    const { default: demoCsv } = await import('../src/demo.csv?raw')
    const { default: sampleCsv } = await import(
      '../examples/campaignguard-synthetic-1000.csv?raw'
    )
    const { default: alternateCsv } = await import(
      '../examples/campaignguard-alternate-headers.csv?raw'
    )

    const demo = analyzeCsv(demoCsv)
    expect(parseRows(serializeEligibleCsv(demo.records))).toHaveLength(5)
    expect(
      parseRows(
        serializeValidationReport(
          filterFlaggedRecords(demo.records, 'all'),
        ),
      ),
    ).toHaveLength(7)

    const sample = analyzeCsv(sampleCsv)
    expect(parseRows(serializeEligibleCsv(sample.records))).toHaveLength(801)
    expect(
      parseRows(
        serializeValidationReport(
          filterFlaggedRecords(sample.records, 'all'),
        ),
      ),
    ).toHaveLength(201)

    const mapped = analyzeMappedCsv(
      parseCsvStructure(alternateCsv),
      VALID_MAPPING,
    )
    expect(mapped.ok).toBe(true)
    const mappedEligible = parseRows(serializeEligibleCsv(mapped.records))
    expect(mappedEligible).toEqual([
      ['email', 'first_name', 'marketing_consent', 'loan_interest'],
      ['liam.ortiz@example.test', 'Liam', ' YES ', 'rental'],
      ['priya.nair@example.test', 'Priya', 'yes', 'Bridge'],
    ])
    const mappedReport = parseRows(
      serializeValidationReport(
        filterFlaggedRecords(mapped.records, 'all'),
      ),
    )
    expect(mappedReport.map((row) => row[0])).toEqual([
      'record_number',
      '1',
      '3',
      '4',
      '5',
      '6',
    ])

    const canonicalCsv =
      'email,first_name,marketing_consent,loan_interest,source\n' +
      'maya.chen@example.test,Maya,yes,Bridge,event\n' +
      'liam.ortiz@example.test,Liam, YES ,rental,referral\n' +
      'noah.patel@example.test,,yes,construction,event\n' +
      'maya.chen@example.test,Maya,yes,rental,event\n' +
      'bad-email,Zoë,no,bridge,partner\n' +
      ',Ines,yes,bridge,\n' +
      'priya.nair@example.test,Priya,yes,Bridge,event\n'
    const canonical = analyzeCsv(canonicalCsv)
    expect(serializeEligibleCsv(mapped.records)).toBe(
      serializeEligibleCsv(canonical.records),
    )
    expect(
      serializeValidationReport(
        filterFlaggedRecords(mapped.records, 'all'),
      ),
    ).toBe(
      serializeValidationReport(
        filterFlaggedRecords(canonical.records, 'all'),
      ),
    )
  })

  it('preserves optional contact_id values without affecting eligibility or export schemas', () => {
    const direct = analyzeCsv(
      'email,first_name,marketing_consent,loan_interest,contact_id\n' +
        'a@example.test,A,yes,bridge,CRM-0007\n' +
        'b@example.test,B,yes,rental, 001X \n' +
        'c@example.test,C,yes,construction,\n',
    )
    expect(direct.ok).toBe(true)
    expect(direct.metrics).toEqual({
      total: 3,
      eligible: 3,
      flagged: 0,
      readiness: 100,
    })
    expect(direct.records.map((record) => record.values.contact_id)).toEqual([
      'CRM-0007',
      ' 001X ',
      '',
    ])
    const directExport = parseRows(serializeEligibleCsv(direct.records))
    expect(directExport[0]).toEqual([
      'email',
      'first_name',
      'marketing_consent',
      'loan_interest',
    ])
    expect(directExport[1]).toHaveLength(4)

    const noId = analyzeCsv(
      'email,first_name,marketing_consent,loan_interest\n' +
        'a@example.test,A,yes,bridge\n',
    )
    expect(
      Object.prototype.hasOwnProperty.call(noId.records[0].values, 'contact_id'),
    ).toBe(false)

    const structure = parseCsvStructure(
      'Contact Email,Given Name,Opt-In,Interest,CRM ID\n' +
        'a@example.test,A,yes,bridge, 00A \n' +
        'b@example.test,B,yes,rental,\n',
    )
    const mapped = analyzeMappedCsv(structure, {
      email: 'Contact Email',
      first_name: 'Given Name',
      marketing_consent: 'Opt-In',
      loan_interest: 'Interest',
      contact_id: 'CRM ID',
    })
    expect(mapped.ok).toBe(true)
    expect(mapped.metrics.eligible).toBe(2)
    expect(mapped.records.map((record) => record.values.contact_id)).toEqual([
      ' 00A ',
      '',
    ])

    const mappedWithoutId = analyzeMappedCsv(structure, {
      email: 'Contact Email',
      first_name: 'Given Name',
      marketing_consent: 'Opt-In',
      loan_interest: 'Interest',
    })
    expect(
      Object.prototype.hasOwnProperty.call(
        mappedWithoutId.records[0].values,
        'contact_id',
      ),
    ).toBe(false)
  })
})
