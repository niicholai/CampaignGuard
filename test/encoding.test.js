import { describe, expect, it } from 'vitest'
import { decodeUtf8Bytes } from '../src/encoding.js'
import { parseCsvStructure } from '../src/csv.js'

describe('UTF-8 decoding', () => {
  it('accepts UTF-8 BOM and Unicode text', () => {
    const content =
      'Contact Email,Given Name\n' +
      'maya.chen@example.test,Zoë\n'
    const encoded = new TextEncoder().encode(content)
    const withBom = new Uint8Array(encoded.length + 3)
    withBom.set([0xef, 0xbb, 0xbf], 0)
    withBom.set(encoded, 3)

    const decoded = decodeUtf8Bytes(withBom)
    expect(decoded.ok).toBe(true)
    expect(decoded.text).toContain('Zoë')
    const parsed = parseCsvStructure(decoded.text)
    expect(parsed.ok).toBe(true)
    expect(parsed.headers).toEqual(['Contact Email', 'Given Name'])
    expect(parsed.records[0].values['Given Name']).toBe('Zoë')
  })

  it('reports invalid UTF-8 bytes with a re-export message', () => {
    const invalid = new Uint8Array([
      0x43, 0x6f, 0x6e, 0x74, 0x61, 0x63, 0x74, 0xff, 0xfe,
    ])
    const decoded = decodeUtf8Bytes(invalid)
    expect(decoded.ok).toBe(false)
    expect(decoded.error.code).toBe('INVALID_UTF8')
    expect(decoded.error.message).toContain('not valid UTF-8')
    expect(decoded.error.message).toContain('Re-export it as UTF-8')
  })
})
