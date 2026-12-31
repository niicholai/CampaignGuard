import Papa from 'papaparse'

export const EXPORT_COLUMNS = [
  'email',
  'first_name',
  'marketing_consent',
  'loan_interest',
]

export function protectFormulaValue(value) {
  const field = value === undefined || value === null ? '' : String(value)
  if (/^[\t\r\n]/.test(field)) return `'${field}`
  const firstNonWhitespace = field.trimStart()[0]
  if (firstNonWhitespace && '=+-@'.includes(firstNonWhitespace)) {
    return `'${field}`
  }
  return field
}

export function serializeEligibleCsv(evaluations) {
  const rows = []
  for (const record of evaluations) {
    if (!record.eligible) continue
    rows.push(
      EXPORT_COLUMNS.map((column) =>
        protectFormulaValue(record.values[column]),
      ),
    )
  }
  return Papa.unparse({ fields: EXPORT_COLUMNS, data: rows })
}
