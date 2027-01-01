import { describe, expect, it } from 'vitest'
import {
  BUNDLED_MAPPING_PRESET,
  checkPresetCompatibility,
} from '../src/presets.js'
import { suggestMapping } from '../src/mapping.js'
import { parseCsvStructure } from '../src/csv.js'

describe('Mapping presets', () => {
  it('matches the bundled preset only for the exact ordered, trimmed, case-sensitive headers', () => {
    const fixture = parseCsvStructure(
      'Contact Email,Given Name,Opt-In,Interest,Acquisition channel\n' +
        'maya.chen@example.test,Maya,yes,Bridge,event\n',
    )
    expect(fixture.ok).toBe(true)
    expect(
      checkPresetCompatibility(BUNDLED_MAPPING_PRESET, fixture.headers),
    ).toEqual({ compatible: true, message: '' })
    expect(
      BUNDLED_MAPPING_PRESET.mapping,
    ).toEqual({
      email: 'Contact Email',
      first_name: 'Given Name',
      marketing_consent: 'Opt-In',
      loan_interest: 'Interest',
      source: 'Acquisition channel',
    })

    const suggested = suggestMapping(fixture.headers)
    const compatibility = checkPresetCompatibility(
      BUNDLED_MAPPING_PRESET,
      fixture.headers,
    )
    expect(compatibility.compatible).toBe(true)
    expect(suggested).toEqual({
      email: '',
      first_name: '',
      marketing_consent: '',
      loan_interest: '',
      source: '',
      contact_id: '',
    })
  })

  it('rejects changed, missing, and reordered headers with a compatibility message', () => {
    const changed = checkPresetCompatibility(BUNDLED_MAPPING_PRESET, [
      'Contact Email',
      'Given Name',
      'Consent',
      'Interest',
      'Acquisition channel',
    ])
    expect(changed.compatible).toBe(false)
    expect(changed.message).toContain('Opt-In')
    expect(changed.message).toContain('Consent')
    expect(changed.message).toContain('left unchanged')

    const missing = checkPresetCompatibility(BUNDLED_MAPPING_PRESET, [
      'Contact Email',
      'Given Name',
      'Opt-In',
      'Interest',
    ])
    expect(missing.compatible).toBe(false)
    expect(missing.message).toContain('missing "Acquisition channel"')

    const reordered = checkPresetCompatibility(BUNDLED_MAPPING_PRESET, [
      'Given Name',
      'Contact Email',
      'Opt-In',
      'Interest',
      'Acquisition channel',
    ])
    expect(reordered.compatible).toBe(false)
    expect(reordered.message).toContain('different order')
    expect(reordered.message).toContain('left unchanged')
  })

  it('treats trimmed exact headers as compatible only when order and case match', () => {
    const parsed = parseCsvStructure(
      ' Contact Email ,Given Name,Opt-In,Interest,Acquisition channel\n',
    )
    expect(parsed.ok).toBe(true)
    expect(
      checkPresetCompatibility(BUNDLED_MAPPING_PRESET, parsed.headers)
        .compatible,
    ).toBe(true)
    expect(
      checkPresetCompatibility(BUNDLED_MAPPING_PRESET, [
        'contact email',
        'Given Name',
        'Opt-In',
        'Interest',
        'Acquisition channel',
      ]).compatible,
    ).toBe(false)
  })
})
