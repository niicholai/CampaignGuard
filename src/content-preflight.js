export const PREFLIGHT_CHECK_STATUSES = {
  PASSED: 'passed',
  FAILED: 'failed',
  NOT_CHECKED: 'not_checked',
}

export const PREFLIGHT_CHECK_LABELS = {
  'subject-required': 'Required subject',
  'merge-fallback': 'First-name merge fallback',
  'link-syntax': 'Link URL syntax',
  'link-allowed-host': 'Allowed link hosts',
  'utm-required': 'Required UTM parameters',
  'utm-campaign-match': 'Campaign tracking match',
}

export const PREFLIGHT_RULE_IDS = {
  SUBJECT_REQUIRED: 'subject-required',
  MERGE_FALLBACK: 'merge-fallback',
  LINK_MALFORMED: 'link-malformed',
  LINK_DISALLOWED_HOST: 'link-disallowed-host',
  UTM_MISSING: 'utm-missing',
  UTM_CAMPAIGN_MISMATCH: 'utm-campaign-mismatch',
}

export const PREFLIGHT_RULE_LABELS = {
  [PREFLIGHT_RULE_IDS.SUBJECT_REQUIRED]: 'Missing subject',
  [PREFLIGHT_RULE_IDS.MERGE_FALLBACK]: 'Merge field without fallback',
  [PREFLIGHT_RULE_IDS.LINK_MALFORMED]: 'Malformed link destination',
  [PREFLIGHT_RULE_IDS.LINK_DISALLOWED_HOST]: 'Disallowed link host',
  [PREFLIGHT_RULE_IDS.UTM_MISSING]: 'Missing UTM parameter',
  [PREFLIGHT_RULE_IDS.UTM_CAMPAIGN_MISMATCH]: 'Mismatched utm_campaign',
}

export const PREFLIGHT_SEVERITY_LABELS = {
  blocking: 'Blocking',
}

export function createContentDraft() {
  return {
    subject: '',
    previewText: '',
    body: '',
    allowedHostsInput: '',
    requiredUtmTagsInput: '',
  }
}

export function cloneContentDraft(draft = {}) {
  const value = draft ?? {}
  return {
    subject: String(value.subject ?? ''),
    previewText: String(value.previewText ?? ''),
    body: String(value.body ?? ''),
    allowedHostsInput: String(value.allowedHostsInput ?? ''),
    requiredUtmTagsInput: String(value.requiredUtmTagsInput ?? ''),
  }
}

function stripTrailingDots(value) {
  let end = value.length
  while (end > 0 && value[end - 1] === '.') end -= 1
  return value.slice(0, end)
}

function normalizeHost(value) {
  return stripTrailingDots(String(value ?? '').trim().toLowerCase())
}

export function normalizeAllowedHosts(input) {
  const items = Array.isArray(input)
    ? input
    : String(input ?? '').split(/[\s,]+/)
  const hosts = []
  for (const item of items) {
    const host = normalizeHost(item)
    if (host && !hosts.includes(host)) hosts.push(host)
  }
  return hosts
}

export function normalizeRequiredUtmTags(input) {
  const items = Array.isArray(input)
    ? input
    : String(input ?? '').split(/[\s,]+/)
  const tags = []
  for (const item of items) {
    const tag = String(item ?? '')
      .trim()
      .toLowerCase()
    if (tag && !tags.includes(tag)) tags.push(tag)
  }
  return tags
}

export function findMergeFields(text) {
  const matches = []
  const pattern = /\{\{([^{}\r\n]*)\}\}/g
  let match
  while ((match = pattern.exec(String(text ?? ''))) !== null) {
    const inner = match[1]
    const separatorIndex = inner.indexOf('|')
    const fieldName = (
      separatorIndex === -1 ? inner : inner.slice(0, separatorIndex)
    )
      .trim()
      .toLowerCase()
    if (fieldName !== 'first_name') continue
    const fallback =
      separatorIndex === -1 ? null : inner.slice(separatorIndex + 1)
    matches.push({
      token: match[0],
      index: match.index,
      hasFallback: fallback !== null && fallback.trim() !== '',
    })
  }
  return matches
}

function countCharacter(text, character) {
  let count = 0
  for (const value of text) {
    if (value === character) count += 1
  }
  return count
}

const TRAILING_URL_PUNCTUATION = '.,;:!?'

function trimTrailingUrlPunctuation(value) {
  let end = value.length
  while (end > 0 && TRAILING_URL_PUNCTUATION.includes(value[end - 1])) {
    end -= 1
  }
  return value.slice(0, end)
}

function isWhitespaceCharacter(character) {
  return character !== '' && character.trim() === ''
}

function trimBareCandidate(raw) {
  let candidate = raw
  if (candidate.startsWith('<') && candidate.endsWith('>')) {
    candidate = candidate.slice(1, -1)
  }
  while (candidate.length > 0 && '<([{'.includes(candidate[0])) {
    candidate = candidate.slice(1)
  }
  candidate = trimTrailingUrlPunctuation(candidate)

  const pairs = [
    ['(', ')'],
    ['[', ']'],
    ['{', '}'],
    ['<', '>'],
  ]
  let changed = true
  while (changed && candidate.length > 0) {
    changed = false
    for (const [open, close] of pairs) {
      if (!candidate.endsWith(close)) continue
      if (countCharacter(candidate, close) > countCharacter(candidate, open)) {
        candidate = candidate.slice(0, -1)
        changed = true
        break
      }
    }
  }
  return trimTrailingUrlPunctuation(candidate)
}

function findMarkdownLinks(source) {
  const markers = []
  let index = 0
  while (index < source.length) {
    if (source[index] !== '[') {
      index += 1
      continue
    }
    const start = index
    let labelEnd = start + 1
    while (
      labelEnd < source.length &&
      source[labelEnd] !== ']' &&
      source[labelEnd] !== '\r' &&
      source[labelEnd] !== '\n'
    ) {
      labelEnd += 1
    }
    if (labelEnd >= source.length || source[labelEnd] !== ']') {
      index = labelEnd < source.length ? labelEnd : source.length
      continue
    }
    if (source[labelEnd + 1] !== '(') {
      index = labelEnd + 1
      continue
    }
    let cursor = labelEnd + 2
    while (
      cursor < source.length &&
      isWhitespaceCharacter(source[cursor])
    ) {
      cursor += 1
    }
    let destination = ''
    let parsed = false
    if (source[cursor] === '<') {
      let angleEnd = cursor + 1
      while (
        angleEnd < source.length &&
        source[angleEnd] !== '>' &&
        source[angleEnd] !== '\r' &&
        source[angleEnd] !== '\n'
      ) {
        angleEnd += 1
      }
      if (angleEnd < source.length && source[angleEnd] === '>') {
        destination = source.slice(cursor + 1, angleEnd)
        cursor = angleEnd + 1
        parsed = true
      }
    }
    if (!parsed) {
      const destinationStart = cursor
      while (
        cursor < source.length &&
        source[cursor] !== ')' &&
        source[cursor] !== '\r' &&
        source[cursor] !== '\n' &&
        !isWhitespaceCharacter(source[cursor])
      ) {
        cursor += 1
      }
      destination = source.slice(destinationStart, cursor)
      parsed = true
    }
    while (
      cursor < source.length &&
      isWhitespaceCharacter(source[cursor])
    ) {
      cursor += 1
    }
    if (cursor >= source.length || source[cursor] !== ')') {
      index = labelEnd + 1
      continue
    }
    const end = cursor + 1
    markers.push({
      raw: source.slice(start, end),
      destination: destination.trim(),
      kind: 'markdown',
      start,
      end,
    })
    index = end
  }
  return markers
}

export function extractLinks(text) {
  const source = String(text ?? '')
  const markers = findMarkdownLinks(source)

  const tokenPattern = /\S+/g
  let tokenMatch
  while ((tokenMatch = tokenPattern.exec(source)) !== null) {
    const raw = tokenMatch[0]
    if (!raw.includes('://')) continue
    const start = tokenMatch.index
    const end = start + raw.length
    const overlapsMarkdown = markers.some(
      (marker) =>
        marker.kind === 'markdown' && start < marker.end && end > marker.start,
    )
    if (overlapsMarkdown) continue
    const destination = trimBareCandidate(raw)
    if (!destination.includes('://')) continue
    markers.push({
      raw,
      destination,
      kind: 'url',
      start,
      end,
    })
  }

  markers.sort((left, right) => left.start - right.start)
  return markers.map((marker, position) => ({
    ...marker,
    index: position + 1,
  }))
}

function parseHttpLink(destination) {
  const value = String(destination ?? '').trim()
  if (value === '') {
    return { valid: false, reason: 'destination is empty' }
  }
  if (!/^https?:\/\//i.test(value)) {
    return {
      valid: false,
      reason: 'destination must start with http:// or https://',
    }
  }
  if (/[\s\u0000-\u001f\u007f]/.test(value)) {
    return { valid: false, reason: 'destination contains whitespace or control characters' }
  }
  let url
  try {
    url = new URL(value)
  } catch {
    return { valid: false, reason: 'destination is not a complete absolute URL' }
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { valid: false, reason: 'destination scheme must be http or https' }
  }
  if (!url.hostname) {
    return { valid: false, reason: 'destination hostname is missing' }
  }
  return { valid: true, url }
}

function createFinding({
  ruleId,
  checkId,
  location,
  evidence,
  message,
  fix,
}) {
  return {
    ruleId,
    ruleLabel: PREFLIGHT_RULE_LABELS[ruleId],
    checkId,
    checkLabel: PREFLIGHT_CHECK_LABELS[checkId],
    severity: 'blocking',
    severityLabel: PREFLIGHT_SEVERITY_LABELS.blocking,
    status: PREFLIGHT_CHECK_STATUSES.FAILED,
    location,
    evidence,
    message,
    fix,
  }
}

function createCheck(id, status, message) {
  return {
    id,
    label: PREFLIGHT_CHECK_LABELS[id],
    status,
    message,
  }
}

export function evaluateContentPreflight(input = {}) {
  const content = {
    subject: String(input.content?.subject ?? ''),
    previewText: String(input.content?.previewText ?? ''),
    body: String(input.content?.body ?? ''),
  }
  const allowedHosts = normalizeAllowedHosts(input.policy?.allowedHosts)
  const requiredUtmTags = normalizeRequiredUtmTags(input.policy?.requiredUtmTags)
  const campaignTrackingId = String(input.campaignTrackingId ?? '').trim()
  const findings = []
  const checks = []

  if (content.subject.trim() === '') {
    findings.push(
      createFinding({
        ruleId: PREFLIGHT_RULE_IDS.SUBJECT_REQUIRED,
        checkId: 'subject-required',
        location: 'Subject',
        evidence: '(blank)',
        message: 'Subject line is missing.',
        fix: 'Enter a nonblank subject line.',
      }),
    )
    checks.push(
      createCheck(
        'subject-required',
        PREFLIGHT_CHECK_STATUSES.FAILED,
        'Subject line is missing.',
      ),
    )
  } else {
    checks.push(
      createCheck(
        'subject-required',
        PREFLIGHT_CHECK_STATUSES.PASSED,
        'Subject line is present.',
      ),
    )
  }

  const mergeLocations = [
    ['Subject', content.subject],
    ['Preview text', content.previewText],
    ['Body', content.body],
  ]
  let mergeFindingCount = 0
  for (const [location, text] of mergeLocations) {
    for (const mergeField of findMergeFields(text)) {
      if (mergeField.hasFallback) continue
      mergeFindingCount += 1
      findings.push(
        createFinding({
          ruleId: PREFLIGHT_RULE_IDS.MERGE_FALLBACK,
          checkId: 'merge-fallback',
          location,
          evidence: mergeField.token,
          message: `First-name merge field ${mergeField.token} has no fallback.`,
          fix: `Replace ${mergeField.token} with {{first_name|Friend}}.`,
        }),
      )
    }
  }
  if (mergeFindingCount > 0) {
    checks.push(
      createCheck(
        'merge-fallback',
        PREFLIGHT_CHECK_STATUSES.FAILED,
        `${mergeFindingCount} first-name merge field${mergeFindingCount === 1 ? '' : 's'} missing a nonblank fallback.`,
      ),
    )
  } else {
    checks.push(
      createCheck(
        'merge-fallback',
        PREFLIGHT_CHECK_STATUSES.PASSED,
        'All first-name merge fields have a nonblank fallback or none are used.',
      ),
    )
  }

  const bodyIsBlank = content.body.trim() === ''
  const links = extractLinks(content.body)
  const parsedLinks = links.map((link) => ({
    ...link,
    parsed: parseHttpLink(link.destination),
  }))
  const validLinks = parsedLinks.filter((link) => link.parsed.valid)
  const malformedLinks = parsedLinks.filter((link) => !link.parsed.valid)

  if (bodyIsBlank) {
    checks.push(
      createCheck(
        'link-syntax',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'Plain-text body is empty; links cannot be extracted.',
      ),
    )
  } else if (links.length === 0) {
    checks.push(
      createCheck(
        'link-syntax',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'No links found in the plain-text body.',
      ),
    )
  } else if (malformedLinks.length === 0) {
    checks.push(
      createCheck(
        'link-syntax',
        PREFLIGHT_CHECK_STATUSES.PASSED,
        `Checked ${links.length} extracted link${links.length === 1 ? '' : 's'}; all use valid http:// or https:// URLs.`,
      ),
    )
  } else {
    for (const link of malformedLinks) {
      findings.push(
        createFinding({
          ruleId: PREFLIGHT_RULE_IDS.LINK_MALFORMED,
          checkId: 'link-syntax',
          location: `Body link ${link.index}`,
          evidence: link.destination || link.raw,
          message: `Link ${link.index} is not a valid http:// or https:// URL (${link.parsed.reason}).`,
          fix: `Replace it with a complete http:// or https:// URL, for example https://example.test/path.`,
        }),
      )
    }
    checks.push(
      createCheck(
        'link-syntax',
        PREFLIGHT_CHECK_STATUSES.FAILED,
        `${malformedLinks.length} of ${links.length} extracted link${links.length === 1 ? '' : 's'} malformed.`,
      ),
    )
  }

  if (bodyIsBlank) {
    checks.push(
      createCheck(
        'link-allowed-host',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'Plain-text body is empty; links cannot be extracted.',
      ),
    )
  } else if (links.length === 0) {
    checks.push(
      createCheck(
        'link-allowed-host',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'No links found in the plain-text body.',
      ),
    )
  } else if (allowedHosts.length === 0) {
    checks.push(
      createCheck(
        'link-allowed-host',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'Add at least one allowed host to check link destinations.',
      ),
    )
  } else if (validLinks.length === 0) {
    checks.push(
      createCheck(
        'link-allowed-host',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'No valid http(s) links found to check hosts.',
      ),
    )
  } else {
    let disallowedCount = 0
    for (const link of validLinks) {
      const hostname = normalizeHost(link.parsed.url.hostname)
      if (allowedHosts.includes(hostname)) continue
      disallowedCount += 1
      findings.push(
        createFinding({
          ruleId: PREFLIGHT_RULE_IDS.LINK_DISALLOWED_HOST,
          checkId: 'link-allowed-host',
          location: `Body link ${link.index}`,
          evidence: `${link.destination} (host ${hostname || '(missing)'})`,
          message: `Link ${link.index} uses host ${hostname || '(missing)'}, which is not in the allowed hosts policy.`,
          fix: `Use an approved host (${allowedHosts.join(', ')}) or update the allowed hosts policy.`,
        }),
      )
    }
    if (disallowedCount > 0) {
      const linkVerb = validLinks.length === 1 ? 'uses' : 'use'
      checks.push(
        createCheck(
          'link-allowed-host',
          PREFLIGHT_CHECK_STATUSES.FAILED,
          `${disallowedCount} of ${validLinks.length} valid link${validLinks.length === 1 ? '' : 's'} ${linkVerb} a disallowed host.`,
        ),
      )
    } else {
      checks.push(
        createCheck(
          'link-allowed-host',
          PREFLIGHT_CHECK_STATUSES.PASSED,
          `Checked ${validLinks.length} valid link${validLinks.length === 1 ? '' : 's'} against ${allowedHosts.length} allowed host${allowedHosts.length === 1 ? '' : 's'}.`,
        ),
      )
    }
  }

  if (bodyIsBlank) {
    checks.push(
      createCheck(
        'utm-required',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'Plain-text body is empty; links cannot be extracted.',
      ),
    )
  } else if (links.length === 0) {
    checks.push(
      createCheck(
        'utm-required',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'No links found in the plain-text body.',
      ),
    )
  } else if (requiredUtmTags.length === 0) {
    checks.push(
      createCheck(
        'utm-required',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'Add at least one required UTM tag to check tracking.',
      ),
    )
  } else if (validLinks.length === 0) {
    checks.push(
      createCheck(
        'utm-required',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'No valid http(s) links found to check UTM parameters.',
      ),
    )
  } else {
    let missingCount = 0
    for (const link of validLinks) {
      for (const tag of requiredUtmTags) {
        const value = link.parsed.url.searchParams.get(tag)
        if (value !== null && value.trim() !== '') continue
        missingCount += 1
        findings.push(
          createFinding({
            ruleId: PREFLIGHT_RULE_IDS.UTM_MISSING,
            checkId: 'utm-required',
            location: `Body link ${link.index}`,
            evidence:
              value === null
                ? `Missing ${tag} on ${link.destination}`
                : `Blank ${tag} on ${link.destination}`,
            message: `Link ${link.index} is missing a nonblank ${tag} parameter.`,
            fix: `Add a nonblank ${tag} parameter to this link.`,
          }),
        )
      }
    }
    if (missingCount > 0) {
      checks.push(
        createCheck(
          'utm-required',
          PREFLIGHT_CHECK_STATUSES.FAILED,
          `${missingCount} required UTM value${missingCount === 1 ? '' : 's'} missing or blank across ${validLinks.length} valid link${validLinks.length === 1 ? '' : 's'}.`,
        ),
      )
    } else {
      const linkPhrase =
        validLinks.length === 1
          ? 'the valid link includes'
          : `all ${validLinks.length} valid links include`
      checks.push(
        createCheck(
          'utm-required',
          PREFLIGHT_CHECK_STATUSES.PASSED,
          `${linkPhrase[0].toUpperCase()}${linkPhrase.slice(1)} every required UTM tag.`,
        ),
      )
    }
  }

  if (campaignTrackingId === '') {
    checks.push(
      createCheck(
        'utm-campaign-match',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'Enter a campaign tracking ID to compare utm_campaign.',
      ),
    )
  } else if (bodyIsBlank) {
    checks.push(
      createCheck(
        'utm-campaign-match',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'Plain-text body is empty; links cannot be extracted.',
      ),
    )
  } else if (links.length === 0) {
    checks.push(
      createCheck(
        'utm-campaign-match',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'No links found in the plain-text body.',
      ),
    )
  } else if (validLinks.length === 0) {
    checks.push(
      createCheck(
        'utm-campaign-match',
        PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
        'No valid http(s) links found to compare utm_campaign.',
      ),
    )
  } else {
    const linksWithCampaignValue = validLinks.filter((link) =>
      link.parsed.url.searchParams.getAll('utm_campaign').length > 0,
    )
    if (linksWithCampaignValue.length === 0) {
      checks.push(
        createCheck(
          'utm-campaign-match',
          PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
          'No valid link has a utm_campaign value to compare with the tracking ID.',
        ),
      )
    } else {
      let mismatchValueCount = 0
      let totalCampaignValues = 0
      const mismatchedLinkIndexes = new Set()
      for (const link of linksWithCampaignValue) {
        const values = link.parsed.url.searchParams.getAll('utm_campaign')
        for (const value of values) {
          totalCampaignValues += 1
          if (value === campaignTrackingId) continue
          mismatchValueCount += 1
          mismatchedLinkIndexes.add(link.index)
          const displayValue = value === '' ? '(blank)' : value
          findings.push(
            createFinding({
              ruleId: PREFLIGHT_RULE_IDS.UTM_CAMPAIGN_MISMATCH,
              checkId: 'utm-campaign-match',
              location: `Body link ${link.index}`,
              evidence: `Found utm_campaign=${displayValue}; expected ${campaignTrackingId} on ${link.destination}`,
              message: `Link ${link.index} has utm_campaign ${displayValue} instead of campaign tracking ID ${campaignTrackingId}.`,
              fix: `Set utm_campaign to the campaign tracking ID "${campaignTrackingId}".`,
            }),
          )
        }
      }
      if (mismatchValueCount > 0) {
        const valueVerb = mismatchValueCount === 1 ? 'does' : 'do'
        checks.push(
          createCheck(
            'utm-campaign-match',
            PREFLIGHT_CHECK_STATUSES.FAILED,
            `${mismatchValueCount} utm_campaign value${mismatchValueCount === 1 ? '' : 's'} on ${mismatchedLinkIndexes.size} link${mismatchedLinkIndexes.size === 1 ? '' : 's'} ${valueVerb} not match ${campaignTrackingId}.`,
          ),
        )
      } else {
        checks.push(
          createCheck(
            'utm-campaign-match',
            PREFLIGHT_CHECK_STATUSES.PASSED,
            `Checked ${totalCampaignValues} utm_campaign value${totalCampaignValues === 1 ? '' : 's'} across ${linksWithCampaignValue.length} link${linksWithCampaignValue.length === 1 ? '' : 's'}; all match ${campaignTrackingId}.`,
          ),
        )
      }
    }
  }

  const passedChecks = checks.filter(
    (check) => check.status === PREFLIGHT_CHECK_STATUSES.PASSED,
  ).length
  const failedChecks = checks.filter(
    (check) => check.status === PREFLIGHT_CHECK_STATUSES.FAILED,
  ).length
  const notCheckedChecks = checks.filter(
    (check) => check.status === PREFLIGHT_CHECK_STATUSES.NOT_CHECKED,
  ).length

  return {
    findings,
    checks,
    summary: {
      findingCount: findings.length,
      passedChecks,
      failedChecks,
      notCheckedChecks,
      complete: notCheckedChecks === 0,
      ok: findings.length === 0 && notCheckedChecks === 0,
    },
    inputSnapshot: {
      subject: content.subject,
      previewText: content.previewText,
      body: content.body,
      allowedHosts: [...allowedHosts],
      requiredUtmTags: [...requiredUtmTags],
      campaignTrackingId,
    },
  }
}

function sameNormalizedValues(left, right) {
  const leftValues = left ?? []
  const rightValues = right ?? []
  if (leftValues.length !== rightValues.length) return false
  const rightSet = new Set(rightValues)
  return leftValues.every((value) => rightSet.has(value))
}

export function isPreflightResultStale(result, input = {}) {
  if (!result?.inputSnapshot) return false
  const allowedHosts = normalizeAllowedHosts(input.policy?.allowedHosts)
  const requiredUtmTags = normalizeRequiredUtmTags(input.policy?.requiredUtmTags)
  const snapshot = result.inputSnapshot
  return (
    snapshot.subject !== String(input.content?.subject ?? '') ||
    snapshot.previewText !== String(input.content?.previewText ?? '') ||
    snapshot.body !== String(input.content?.body ?? '') ||
    !sameNormalizedValues(snapshot.allowedHosts, allowedHosts) ||
    !sameNormalizedValues(snapshot.requiredUtmTags, requiredUtmTags) ||
    snapshot.campaignTrackingId !== String(input.campaignTrackingId ?? '').trim()
  )
}
