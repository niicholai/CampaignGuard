import Papa from 'papaparse'

export const REQUIRED_HEADERS = [
  'email',
  'first_name',
  'marketing_consent',
  'loan_interest',
]

function failure(code, message, recordNumber) {
  return {
    ok: false,
    error: {
      code,
      message,
      ...(recordNumber !== undefined ? { recordNumber } : {}),
    },
  }
}

function removeEmptyLinesOutsideQuotes(text) {
  let output = ''
  let line = ''
  let inQuotes = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (char === '"') {
      if (inQuotes && text[index + 1] === '"') {
        line += '""'
        index += 1
      } else {
        inQuotes = !inQuotes
        line += char
      }
      continue
    }
    if (!inQuotes && (char === '\n' || char === '\r')) {
      let newline = char
      if (char === '\r' && text[index + 1] === '\n') {
        newline = '\r\n'
        index += 1
      }
      if (line !== '') output += line + newline
      line = ''
      continue
    }
    line += char
  }

  if (line !== '') output += line
  return output.replace(/(\r\n|\r|\n)$/, '')
}

function recordNumberForRow(rowIndex) {
  return rowIndex >= 1 ? rowIndex : undefined
}

function describeParseError(error) {
  if (error.code === 'MissingQuotes') return 'Unterminated quoted field'
  return error.message || 'Malformed CSV'
}

export function missingRequiredHeaders(headers) {
  return REQUIRED_HEADERS.filter((header) => !headers.includes(header))
}

export function parseCsvStructure(input) {
  const text = typeof input === 'string' ? input.replace(/^\uFEFF/, '') : ''
  const cleanedText = removeEmptyLinesOutsideQuotes(text)
  const result = Papa.parse(cleanedText, {
    delimiter: ',',
    header: false,
    skipEmptyLines: false,
    dynamicTyping: false,
  })

  if (result.errors.length > 0) {
    const error = result.errors[0]
    const recordNumber = recordNumberForRow(error.row)
    const detail = describeParseError(error)
    const prefix = recordNumber !== undefined ? `Record ${recordNumber}: ` : ''
    return failure('MALFORMED_CSV', `${prefix}${detail}.`, recordNumber)
  }

  const rows = result.data
  if (rows.length === 0) {
    return failure('MISSING_HEADERS', 'The CSV is blank and has no header row.')
  }

  const headers = rows[0].map((header) =>
    String(header).replace(/^\uFEFF/, '').trim(),
  )

  const seen = new Set()
  const duplicates = new Set()
  for (const header of headers) {
    if (seen.has(header)) duplicates.add(header)
    seen.add(header)
  }
  if (duplicates.size > 0) {
    return failure(
      'DUPLICATE_HEADERS',
      `Duplicate header(s) after trimming: ${[...duplicates].join(', ')}.`,
    )
  }

  const records = []
  const dataRows = rows.slice(1)
  for (let index = 0; index < dataRows.length; index += 1) {
    const row = dataRows[index]
    const recordNumber = index + 1
    if (row.length !== headers.length) {
      const message = `Record ${recordNumber}: expected ${headers.length} fields but found ${row.length}.`
      return failure('FIELD_COUNT', message, recordNumber)
    }
    const values = {}
    for (let column = 0; column < headers.length; column += 1) {
      Object.defineProperty(values, headers[column], {
        value: row[column],
        enumerable: true,
        writable: true,
        configurable: true,
      })
    }
    records.push({ number: recordNumber, values })
  }

  return { ok: true, headers, records }
}

export function parseCsv(input) {
  const structure = parseCsvStructure(input)
  if (!structure.ok) return structure

  const missing = missingRequiredHeaders(structure.headers)
  if (missing.length > 0) {
    return failure(
      'MISSING_HEADERS',
      `Missing required header(s): ${missing.join(', ')}.`,
    )
  }

  return structure
}
