import { REQUIRED_HEADERS } from './csv.js'

export const OPTIONAL_MAPPING_FIELDS = ['source', 'contact_id']

export const MAPPING_FIELDS = [
  ...REQUIRED_HEADERS,
  ...OPTIONAL_MAPPING_FIELDS,
]

export const MAPPING_LABELS = {
  email: 'Email',
  first_name: 'First name',
  marketing_consent: 'Marketing consent',
  loan_interest: 'Loan interest',
  source: 'Source',
  contact_id: 'Contact ID',
}

export function suggestMapping(headers) {
  const mapping = {}
  for (const field of MAPPING_FIELDS) {
    mapping[field] = headers.includes(field) ? field : ''
  }
  return mapping
}

export function validateMapping(mapping, headers) {
  const errors = []
  const headerSet = new Set(headers)
  const usedBy = new Map()

  for (const field of MAPPING_FIELDS) {
    const rawValue = mapping ? mapping[field] : ''
    const column = typeof rawValue === 'string' ? rawValue : ''
    const required = REQUIRED_HEADERS.includes(field)

    if (column === '') {
      if (required) {
        errors.push({
          code: 'MISSING_MAPPING',
          field,
          message: `${MAPPING_LABELS[field]} is required.`,
        })
      }
      continue
    }

    if (!headerSet.has(column)) {
      errors.push({
        code: 'UNKNOWN_COLUMN',
        field,
        column,
        message: `${MAPPING_LABELS[field]} maps to a column that is not in the CSV.`,
      })
      continue
    }

    if (usedBy.has(column)) {
      const previousField = usedBy.get(column)
      errors.push({
        code: 'REUSED_MAPPING',
        field,
        column,
        fields: [previousField, field],
        message: `${MAPPING_LABELS[field]} reuses the column already mapped to ${MAPPING_LABELS[previousField]}.`,
      })
    } else {
      usedBy.set(column, field)
    }
  }

  return { ok: errors.length === 0, errors }
}

export function mapCsvRecords(structure, mapping) {
  const validation = validateMapping(mapping, structure.headers)
  if (!validation.ok) {
    return {
      ok: false,
      error: {
        code: 'INVALID_MAPPING',
        message: validation.errors.map((error) => error.message).join(' '),
        errors: validation.errors,
      },
    }
  }

  const records = structure.records.map((record) => {
    const values = {}
    for (const field of REQUIRED_HEADERS) {
      values[field] = record.values[mapping[field]]
    }
    if (mapping.source) {
      values.source = record.values[mapping.source]
    }
    if (mapping.contact_id) {
      values.contact_id = record.values[mapping.contact_id]
    }
    return {
      number: record.number,
      values,
      originalValues: record.values,
    }
  })

  return { ok: true, records }
}
