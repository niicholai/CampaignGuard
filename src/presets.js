export const BUNDLED_MAPPING_PRESET = {
  id: 'bundled-crm',
  label: 'Synthetic CRM export',
  headers: [
    'Contact Email',
    'Given Name',
    'Opt-In',
    'Interest',
    'Acquisition channel',
  ],
  mapping: {
    email: 'Contact Email',
    first_name: 'Given Name',
    marketing_consent: 'Opt-In',
    loan_interest: 'Interest',
    source: 'Acquisition channel',
  },
}

export function checkPresetCompatibility(preset, headers) {
  const expected = preset?.headers ?? []
  const compatible =
    headers.length === expected.length &&
    headers.every((header, index) => header === expected[index])

  if (compatible) return { compatible: true, message: '' }

  const missing = expected.filter((header) => !headers.includes(header))
  const extra = headers.filter((header) => !expected.includes(header))
  let detail
  if (missing.length === 0 && extra.length === 0) {
    detail = 'the headers are present but in a different order'
  } else {
    const parts = []
    if (missing.length > 0) {
      parts.push(`missing ${missing.map((header) => `"${header}"`).join(', ')}`)
    }
    if (extra.length > 0) {
      parts.push(
        `unexpected ${extra.map((header) => `"${header}"`).join(', ')}`,
      )
    }
    detail = parts.join(' and ')
  }

  return {
    compatible: false,
    message: `Preset "${preset?.label ?? 'Mapping preset'}" is not compatible with this CSV: ${detail}. Current assignments were left unchanged.`,
  }
}
