import { describe, expect, it } from 'vitest'
import {
  PREFLIGHT_CHECK_STATUSES,
  PREFLIGHT_RULE_IDS,
  evaluateContentPreflight,
  extractLinks,
  findMergeFields,
  isPreflightResultStale,
  normalizeAllowedHosts,
  normalizeRequiredUtmTags,
} from '../src/content-preflight.js'

function checkStatus(result, id) {
  return result.checks.find((check) => check.id === id)?.status
}

function rulesFound(result) {
  return result.findings.map((finding) => finding.ruleId)
}

describe('Plain-text content preflight', () => {
  it('records merge syntax with trimmed case-insensitive first_name and nonblank fallback', () => {
    const fields = findMergeFields(
      '{{FIRST_NAME}} {{ first_name }} {{first_name|}} {{first_name|  }} {{first_name|Friend}} {{first_name|Friend|Extra}} {{last_name}} {{first_name',
    )
    expect(fields).toEqual([
      { token: '{{FIRST_NAME}}', index: 0, hasFallback: false },
      { token: '{{ first_name }}', index: 15, hasFallback: false },
      { token: '{{first_name|}}', index: 32, hasFallback: false },
      { token: '{{first_name|  }}', index: 48, hasFallback: false },
      { token: '{{first_name|Friend}}', index: 66, hasFallback: true },
      { token: '{{first_name|Friend|Extra}}', index: 88, hasFallback: true },
    ])
  })

  it('extracts markdown and bare link candidates in body order without duplicates', () => {
    const links = extractLinks(
      'See https://example.test/a, and <https://example.test/b>. [Go](https://example.test/c) and [Angle](<https://example.test/d>) plus https://example.test/a again.',
    )
    expect(links.map((link) => link.destination)).toEqual([
      'https://example.test/a',
      'https://example.test/b',
      'https://example.test/c',
      'https://example.test/d',
      'https://example.test/a',
    ])
    expect(links.map((link) => link.index)).toEqual([1, 2, 3, 4, 5])
    expect(links.map((link) => link.kind)).toEqual([
      'url',
      'url',
      'markdown',
      'markdown',
      'url',
    ])
  })

  it('ignores bare domains, email addresses, and mailto text outside markdown links', () => {
    expect(
      extractLinks(
        'Visit example.test or email hello@example.test or mailto:hello@example.test.',
      ),
    ).toEqual([])
  })

  it('normalizes explicit policy inputs and deduplicates them in order', () => {
    expect(normalizeAllowedHosts(' Example.Test... , links.example.test\nexample.test ')).toEqual([
      'example.test',
      'links.example.test',
    ])
    expect(
      normalizeRequiredUtmTags('utm_source, UTM_MEDIUM\nutm_source, '),
    ).toEqual(['utm_source', 'utm_medium'])
  })

  it('trims trailing URL punctuation and unmatched closing wrappers', () => {
    const links = extractLinks(
      '(https://example.test/a). <https://example.test/b?utm_source=email>! https://example.test/c...',
    )
    expect(links.map((link) => link.destination)).toEqual([
      'https://example.test/a',
      'https://example.test/b?utm_source=email',
      'https://example.test/c',
    ])
  })

  it('parses supported markdown links linearly and continues after malformed labels', () => {
    const links = extractLinks(
      '[unclosed\n[Good](https://example.test/go) [No link] text [Empty]()',
    )
    expect(links.map((link) => link.kind)).toEqual(['markdown', 'markdown'])
    expect(links.map((link) => link.destination)).toEqual([
      'https://example.test/go',
      '',
    ])
    expect(links.map((link) => link.raw)).toEqual([
      '[Good](https://example.test/go)',
      '[Empty]()',
    ])
  })

  it('reports expected findings for a broken synthetic campaign with specific fixes', () => {
    const result = evaluateContentPreflight({
      content: {
        subject: '   ',
        previewText: 'Hello {{first_name}}',
        body:
          'Apply now: https://evil.test/apply?utm_source=email&utm_medium=email&utm_campaign=WRONG\nBroken: htp://bad.example.test/apply',
      },
      policy: {
        allowedHosts: 'example.test',
        requiredUtmTags: 'utm_source, utm_medium, utm_campaign',
      },
      campaignTrackingId: 'TRK-001',
    })

    expect(rulesFound(result)).toEqual([
      PREFLIGHT_RULE_IDS.SUBJECT_REQUIRED,
      PREFLIGHT_RULE_IDS.MERGE_FALLBACK,
      PREFLIGHT_RULE_IDS.LINK_MALFORMED,
      PREFLIGHT_RULE_IDS.LINK_DISALLOWED_HOST,
      PREFLIGHT_RULE_IDS.UTM_CAMPAIGN_MISMATCH,
    ])
    expect(result.summary).toMatchObject({
      findingCount: 5,
      failedChecks: 5,
      notCheckedChecks: 0,
      complete: true,
      ok: false,
    })
    expect(result.findings.every((finding) => finding.severity === 'blocking')).toBe(
      true,
    )
    expect(result.findings.every((finding) => finding.fix.length > 0)).toBe(true)
    expect(result.findings[0].fix).toContain('subject')
    expect(result.findings[1].fix).toContain('{{first_name|Friend}}')
    expect(result.findings[2].fix).toContain('https://example.test/path')
    expect(result.findings[3].fix).toContain('example.test')
    expect(result.findings[4].fix).toContain('TRK-001')
    expect(checkStatus(result, 'subject-required')).toBe(
      PREFLIGHT_CHECK_STATUSES.FAILED,
    )
    expect(checkStatus(result, 'merge-fallback')).toBe(
      PREFLIGHT_CHECK_STATUSES.FAILED,
    )
    expect(checkStatus(result, 'link-syntax')).toBe(
      PREFLIGHT_CHECK_STATUSES.FAILED,
    )
    expect(checkStatus(result, 'link-allowed-host')).toBe(
      PREFLIGHT_CHECK_STATUSES.FAILED,
    )
    expect(checkStatus(result, 'utm-required')).toBe(
      PREFLIGHT_CHECK_STATUSES.PASSED,
    )
    expect(checkStatus(result, 'utm-campaign-match')).toBe(
      PREFLIGHT_CHECK_STATUSES.FAILED,
    )
  })

  it('clears findings after content is corrected and rerun', () => {
    const policy = {
      allowedHosts: 'go.example.test',
      requiredUtmTags: 'utm_source, utm_medium, utm_campaign',
    }
    const broken = evaluateContentPreflight({
      content: {
        subject: '',
        previewText: 'Hi {{first_name}}',
        body: 'Apply: https://evil.test/apply?utm_campaign=WRONG',
      },
      policy,
      campaignTrackingId: 'TRK-001',
    })
    expect(broken.summary.findingCount).toBeGreaterThan(0)

    const fixed = evaluateContentPreflight({
      content: {
        subject: 'Bridge offer for {{first_name|Friend}}',
        previewText: 'Hi {{ first_name | Neighbor }}',
        body:
          'Apply today: https://go.example.test/apply?utm_source=email&utm_medium=email&utm_campaign=TRK-001.',
      },
      policy,
      campaignTrackingId: 'TRK-001',
    })

    expect(fixed.findings).toEqual([])
    expect(fixed.summary).toEqual({
      findingCount: 0,
      passedChecks: 6,
      failedChecks: 0,
      notCheckedChecks: 0,
      complete: true,
      ok: true,
    })
    expect(fixed.checks.every((check) => check.status === 'passed')).toBe(true)
  })

  it('reports not checked instead of passed when policy inputs or body are unavailable', () => {
    const noPolicy = evaluateContentPreflight({
      content: {
        subject: 'Hello',
        previewText: '',
        body: 'Visit https://example.test/apply',
      },
      policy: { allowedHosts: '', requiredUtmTags: '' },
      campaignTrackingId: 'TRK-001',
    })
    expect(noPolicy.findings).toEqual([])
    expect(checkStatus(noPolicy, 'link-syntax')).toBe('passed')
    expect(checkStatus(noPolicy, 'link-allowed-host')).toBe('not_checked')
    expect(checkStatus(noPolicy, 'utm-required')).toBe('not_checked')
    expect(checkStatus(noPolicy, 'utm-campaign-match')).toBe('not_checked')
    expect(noPolicy.summary).toMatchObject({
      findingCount: 0,
      notCheckedChecks: 3,
      complete: false,
      ok: false,
    })

    const blankBody = evaluateContentPreflight({
      content: { subject: 'Hello', previewText: '', body: '   ' },
      policy: {
        allowedHosts: 'example.test',
        requiredUtmTags: 'utm_source',
      },
      campaignTrackingId: 'TRK-001',
    })
    expect(blankBody.findings).toEqual([])
    expect(blankBody.summary).toMatchObject({
      findingCount: 0,
      passedChecks: 2,
      notCheckedChecks: 4,
      complete: false,
      ok: false,
    })
    expect(blankBody.checks.find((check) => check.id === 'link-syntax').message).toContain(
      'body is empty',
    )

    const noLinks = evaluateContentPreflight({
      content: {
        subject: 'Hello {{first_name}}',
        previewText: '',
        body: 'No links here.',
      },
      policy: {
        allowedHosts: 'example.test',
        requiredUtmTags: 'utm_source',
      },
      campaignTrackingId: 'TRK-001',
    })
    expect(rulesFound(noLinks)).toEqual([PREFLIGHT_RULE_IDS.MERGE_FALLBACK])
    expect(checkStatus(noLinks, 'link-syntax')).toBe('not_checked')
    expect(checkStatus(noLinks, 'link-allowed-host')).toBe('not_checked')
    expect(checkStatus(noLinks, 'utm-required')).toBe('not_checked')
    expect(checkStatus(noLinks, 'utm-campaign-match')).toBe('not_checked')
  })

  it('checks allowed hosts exactly by normalized hostname and ignores ports', () => {
    const result = evaluateContentPreflight({
      content: {
        subject: 'Hello',
        previewText: '',
        body:
          'Good https://Example.Test.:8443/apply and bad https://sub.example.test/apply and worse https://other.test/apply',
      },
      policy: {
        allowedHosts: 'example.test',
        requiredUtmTags: '',
      },
      campaignTrackingId: '',
    })
    const disallowed = result.findings.filter(
      (finding) => finding.ruleId === PREFLIGHT_RULE_IDS.LINK_DISALLOWED_HOST,
    )
    expect(disallowed).toHaveLength(2)
    expect(disallowed.map((finding) => finding.location)).toEqual([
      'Body link 2',
      'Body link 3',
    ])
    expect(disallowed[0].fix).toContain('example.test')
  })

  it('reports malformed links once and skips host and UTM checks for them', () => {
    const result = evaluateContentPreflight({
      content: {
        subject: 'Hello',
        previewText: '',
        body: 'Bad https:// and ftp://example.test/file and good https://example.test/file',
      },
      policy: {
        allowedHosts: 'example.test',
        requiredUtmTags: 'utm_source',
      },
      campaignTrackingId: 'TRK-001',
    })
    expect(
      result.findings.filter(
        (finding) => finding.ruleId === PREFLIGHT_RULE_IDS.LINK_MALFORMED,
      ),
    ).toHaveLength(2)
    expect(
      result.findings.filter(
        (finding) => finding.ruleId === PREFLIGHT_RULE_IDS.LINK_DISALLOWED_HOST,
      ),
    ).toHaveLength(0)
    expect(
      result.findings.filter(
        (finding) => finding.ruleId === PREFLIGHT_RULE_IDS.UTM_MISSING,
      ),
    ).toHaveLength(1)
  })

  it('flags a markdown destination without http:// or https:// even beside a valid link', () => {
    const result = evaluateContentPreflight({
      content: {
        subject: 'Hello',
        previewText: '',
        body:
          '[Apply](https:/example.test/apply) and [Good](https://example.test/apply?utm_source=email&utm_campaign=TRK-001)',
      },
      policy: {
        allowedHosts: 'example.test',
        requiredUtmTags: 'utm_source, utm_campaign',
      },
      campaignTrackingId: 'TRK-001',
    })
    const malformed = result.findings.filter(
      (finding) => finding.ruleId === PREFLIGHT_RULE_IDS.LINK_MALFORMED,
    )
    expect(malformed).toHaveLength(1)
    expect(malformed[0].evidence).toBe('https:/example.test/apply')
    expect(malformed[0].location).toBe('Body link 1')
    expect(malformed[0].fix).toContain('http:// or https://')
    expect(checkStatus(result, 'link-syntax')).toBe('failed')
    expect(checkStatus(result, 'link-allowed-host')).toBe('passed')
    expect(checkStatus(result, 'utm-required')).toBe('passed')
    expect(checkStatus(result, 'utm-campaign-match')).toBe('passed')
  })

  it('flags an empty markdown destination even beside a valid link', () => {
    const links = extractLinks(
      '[Apply]() and https://example.test/apply?utm_source=email&utm_campaign=TRK-001',
    )
    expect(links.map((link) => link.destination)).toEqual([
      '',
      'https://example.test/apply?utm_source=email&utm_campaign=TRK-001',
    ])

    const result = evaluateContentPreflight({
      content: {
        subject: 'Hello',
        previewText: '',
        body: '[Apply]() and https://example.test/apply?utm_source=email&utm_campaign=TRK-001',
      },
      policy: {
        allowedHosts: 'example.test',
        requiredUtmTags: 'utm_source, utm_campaign',
      },
      campaignTrackingId: 'TRK-001',
    })
    const malformed = result.findings.filter(
      (finding) => finding.ruleId === PREFLIGHT_RULE_IDS.LINK_MALFORMED,
    )
    expect(malformed).toHaveLength(1)
    expect(malformed[0].evidence).toBe('[Apply]()')
    expect(malformed[0].location).toBe('Body link 1')
    expect(checkStatus(result, 'link-syntax')).toBe('failed')
    expect(checkStatus(result, 'utm-required')).toBe('passed')
    expect(checkStatus(result, 'utm-campaign-match')).toBe('passed')
  })

  it('checks every utm_campaign value including duplicate values', () => {
    const result = evaluateContentPreflight({
      content: {
        subject: 'Hello',
        previewText: '',
        body:
          'https://example.test/apply?utm_source=email&utm_campaign=TRK-001&utm_campaign=OTHER',
      },
      policy: {
        allowedHosts: 'example.test',
        requiredUtmTags: 'utm_source, utm_campaign',
      },
      campaignTrackingId: 'TRK-001',
    })
    const mismatches = result.findings.filter(
      (finding) =>
        finding.ruleId === PREFLIGHT_RULE_IDS.UTM_CAMPAIGN_MISMATCH,
    )
    expect(mismatches).toHaveLength(1)
    expect(mismatches[0].evidence).toContain('utm_campaign=OTHER')
    expect(mismatches[0].fix).toContain('TRK-001')
    expect(checkStatus(result, 'utm-required')).toBe('passed')
    expect(checkStatus(result, 'utm-campaign-match')).toBe('failed')
    expect(result.checks.find((check) => check.id === 'utm-campaign-match').message).toContain(
      '1 utm_campaign value',
    )

    const allMatching = evaluateContentPreflight({
      content: {
        subject: 'Hello',
        previewText: '',
        body:
          'https://example.test/apply?utm_source=email&utm_campaign=TRK-001&utm_campaign=TRK-001',
      },
      policy: {
        allowedHosts: 'example.test',
        requiredUtmTags: 'utm_source, utm_campaign',
      },
      campaignTrackingId: 'TRK-001',
    })
    expect(allMatching.findings).toEqual([])
    expect(checkStatus(allMatching, 'utm-campaign-match')).toBe('passed')
  })

  it('checks missing UTM tags including blank values and matches utm_campaign exactly', () => {
    const result = evaluateContentPreflight({
      content: {
        subject: 'Hello',
        previewText: '',
        body:
          'One https://example.test/a?utm_source=&utm_medium=email\nTwo https://example.test/b?utm_source=email&utm_medium=email&utm_campaign=trk-001',
      },
      policy: {
        allowedHosts: 'example.test',
        requiredUtmTags: 'utm_source, utm_medium, utm_campaign',
      },
      campaignTrackingId: 'TRK-001',
    })
    const missing = result.findings.filter(
      (finding) => finding.ruleId === PREFLIGHT_RULE_IDS.UTM_MISSING,
    )
    expect(missing.map((finding) => finding.location)).toEqual([
      'Body link 1',
      'Body link 1',
    ])
    expect(missing.map((finding) => finding.evidence).join(' ')).toContain(
      'Blank utm_source',
    )
    expect(missing.map((finding) => finding.evidence).join(' ')).toContain(
      'Missing utm_campaign',
    )
    const mismatches = result.findings.filter(
      (finding) =>
        finding.ruleId === PREFLIGHT_RULE_IDS.UTM_CAMPAIGN_MISMATCH,
    )
    expect(mismatches).toHaveLength(1)
    expect(mismatches[0].fix).toContain('TRK-001')
    expect(checkStatus(result, 'utm-campaign-match')).toBe('failed')
  })

  it('marks tracking match not checked when no tracking ID or utm_campaign value exists', () => {
    const noTrackingId = evaluateContentPreflight({
      content: {
        subject: 'Hello',
        previewText: '',
        body: 'https://example.test/a?utm_source=email',
      },
      policy: { allowedHosts: 'example.test', requiredUtmTags: 'utm_source' },
      campaignTrackingId: '',
    })
    expect(checkStatus(noTrackingId, 'utm-campaign-match')).toBe('not_checked')
    expect(noTrackingId.checks.find((check) => check.id === 'utm-campaign-match').message).toContain(
      'tracking ID',
    )

    const noCampaignValue = evaluateContentPreflight({
      content: {
        subject: 'Hello',
        previewText: '',
        body: 'https://example.test/a?utm_source=email',
      },
      policy: { allowedHosts: 'example.test', requiredUtmTags: 'utm_source' },
      campaignTrackingId: 'TRK-001',
    })
    expect(checkStatus(noCampaignValue, 'utm-campaign-match')).toBe(
      'not_checked',
    )
    expect(
      noCampaignValue.checks.find((check) => check.id === 'utm-campaign-match')
        .message,
    ).toContain('utm_campaign')
  })

  it('detects stale results after draft, policy, or tracking ID changes', () => {
    const input = {
      content: {
        subject: 'Hello',
        previewText: '',
        body: 'https://example.test/a?utm_source=email',
      },
      policy: { allowedHosts: 'example.test', requiredUtmTags: 'utm_source' },
      campaignTrackingId: 'TRK-001',
    }
    const result = evaluateContentPreflight(input)
    expect(isPreflightResultStale(result, input)).toBe(false)
    expect(
      isPreflightResultStale(result, {
        ...input,
        content: { ...input.content, subject: 'Hello {{first_name}}' },
      }),
    ).toBe(true)
    expect(
      isPreflightResultStale(result, {
        ...input,
        policy: { ...input.policy, allowedHosts: 'example.test, other.test' },
      }),
    ).toBe(true)
    expect(
      isPreflightResultStale(result, {
        ...input,
        campaignTrackingId: 'TRK-002',
      }),
    ).toBe(true)
    expect(
      isPreflightResultStale(result, {
        ...input,
        policy: {
          allowedHosts: ' example.test ',
          requiredUtmTags: 'UTM_SOURCE',
        },
      }),
    ).toBe(false)
  })

  it('treats reordered policy entries as fresh and added or removed entries as stale', () => {
    const input = {
      content: {
        subject: 'Hello',
        previewText: '',
        body: 'https://example.test/a?utm_source=email&utm_campaign=TRK-001',
      },
      policy: {
        allowedHosts: 'example.test, links.example.test',
        requiredUtmTags: 'utm_source, utm_campaign',
      },
      campaignTrackingId: 'TRK-001',
    }
    const result = evaluateContentPreflight(input)
    expect(
      isPreflightResultStale(result, {
        ...input,
        policy: {
          allowedHosts: 'links.example.test, example.test',
          requiredUtmTags: 'utm_campaign, utm_source',
        },
      }),
    ).toBe(false)
    expect(
      isPreflightResultStale(result, {
        ...input,
        policy: {
          ...input.policy,
          allowedHosts: 'example.test, links.example.test, extra.example.test',
        },
      }),
    ).toBe(true)
    expect(
      isPreflightResultStale(result, {
        ...input,
        policy: { ...input.policy, allowedHosts: 'example.test' },
      }),
    ).toBe(true)
    expect(
      isPreflightResultStale(result, {
        ...input,
        policy: {
          ...input.policy,
          requiredUtmTags: 'utm_source, utm_campaign, utm_content',
        },
      }),
    ).toBe(true)
    expect(
      isPreflightResultStale(result, {
        ...input,
        policy: { ...input.policy, requiredUtmTags: 'utm_source' },
      }),
    ).toBe(true)
  })
})
