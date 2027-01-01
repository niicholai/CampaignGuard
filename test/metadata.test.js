import { describe, expect, it } from 'vitest'
import {
  createImportMetadata,
  IMPORT_SCHEMA_VERSION,
} from '../src/import-metadata.js'
import {
  AUDIENCE_TEMPLATE_CSV,
  TEMPLATE_HEADERS,
} from '../src/template.js'
import { analyzeCsv } from '../src/pipeline.js'
import { parseCsv } from '../src/csv.js'
import { serializeEligibleCsv } from '../src/export.js'

describe('Import metadata', () => {
  it('creates unique local import references with schema version and source details', () => {
    const first = createImportMetadata({
      source: 'file',
      fileName: 'one.csv',
      headers: ['email'],
      recordCount: 1,
    })
    const second = createImportMetadata({
      source: 'file',
      fileName: 'two.csv',
      headers: ['email'],
      mappingApplied: true,
      mapping: { email: 'Email' },
      recordCount: 2,
    })
    const demo = createImportMetadata({
      source: 'demo',
      fileName: null,
      headers: ['email'],
      recordCount: 10,
    })

    expect(first.importId).not.toBe(second.importId)
    expect(second.importId).not.toBe(demo.importId)
    expect(first.schemaVersion).toBe(IMPORT_SCHEMA_VERSION)
    expect(first.fileName).toBe('one.csv')
    expect(second.mappingApplied).toBe(true)
    expect(second.mapping).toEqual({ email: 'Email' })
    expect(demo.source).toBe('demo')
    expect(demo.fileName).toBeNull()
    expect(typeof first.acceptedAt).toBe('string')
  })
})

describe('Audience template', () => {
  it('downloads a synthetic template with required plus optional headers that imports successfully', () => {
    expect(TEMPLATE_HEADERS).toEqual([
      'email',
      'first_name',
      'marketing_consent',
      'loan_interest',
      'source',
      'contact_id',
    ])
    const parsed = parseCsv(AUDIENCE_TEMPLATE_CSV)
    expect(parsed.ok).toBe(true)
    expect(parsed.headers).toEqual(TEMPLATE_HEADERS)
    expect(parsed.records).toHaveLength(1)
    expect(parsed.records[0].values.contact_id).toBe('SYN-0001')
    expect(parsed.records[0].values.source).toBe('event')

    const analyzed = analyzeCsv(AUDIENCE_TEMPLATE_CSV)
    expect(analyzed.ok).toBe(true)
    expect(analyzed.metrics).toEqual({
      total: 1,
      eligible: 1,
      flagged: 0,
      readiness: 100,
    })
    const exported = serializeEligibleCsv(analyzed.records)
    expect(exported.trim().split(/\r?\n/)[0]).toBe(
      'email,first_name,marketing_consent,loan_interest',
    )
    expect(exported).not.toContain('contact_id')
  })
})
