import {
  ISSUE,
  computeMetrics,
  normalizeEmail,
} from './validation.js'
import { countSegments } from './segments.js'

function hasAffirmativeConsent(record) {
  return (
    String(record.values?.marketing_consent ?? '').trim().toLowerCase() === 'yes'
  )
}

function isSuppressed(record) {
  return (record.issues ?? []).includes(ISSUE.SUPPRESSED)
}

function distinctNonblankContactIds(members) {
  const ids = new Set()
  for (const record of members) {
    const id = String(record.values?.contact_id ?? '').trim()
    if (id !== '') ids.add(id)
  }
  return [...ids]
}

export function buildDuplicateGroupFingerprint(group) {
  return JSON.stringify({
    normalizedEmail: group.normalizedEmail,
    members: [...group.members]
      .sort((left, right) => left.number - right.number)
      .map((record) => ({
        number: record.number,
        values: {
          email: record.values?.email ?? '',
          first_name: record.values?.first_name ?? '',
          marketing_consent: record.values?.marketing_consent ?? '',
          loan_interest: record.values?.loan_interest ?? '',
          source: record.values?.source ?? '',
          contact_id: record.values?.contact_id ?? '',
        },
        originalEmail:
          record.originalEmail ?? record.values?.email ?? null,
        issues: [...(record.issues ?? [])],
        eligible: Boolean(record.eligible),
      })),
  })
}

function evaluateCandidate(members, candidate) {
  const reasons = []
  const candidateIssues = candidate.issues ?? []
  const otherIssues = candidateIssues.filter(
    (issue) => issue !== ISSUE.DUPLICATE_EMAIL,
  )
  const hasDuplicate = candidateIssues.includes(ISSUE.DUPLICATE_EMAIL)
  if (!hasDuplicate || otherIssues.length > 0) {
    reasons.push(
      otherIssues.length > 0
        ? `Candidate has unresolved issues: ${otherIssues.join(', ')}.`
        : 'Candidate does not have Duplicate email as its only issue.',
    )
  }
  if (!members.every(hasAffirmativeConsent)) {
    reasons.push('All group members must have confirmed consent.')
  }
  if (members.some(isSuppressed)) {
    reasons.push('No group member may be suppressed.')
  }
  const ids = distinctNonblankContactIds(members)
  if (ids.length > 1) {
    reasons.push('Group has multiple distinct contact IDs.')
  }
  return { number: candidate.number, allowed: reasons.length === 0, reasons }
}

function buildGroup(normalizedEmail, members) {
  const sortedMembers = [...members].sort(
    (left, right) => left.number - right.number,
  )
  const group = {
    normalizedEmail,
    members: sortedMembers,
    candidates: sortedMembers.map((member) =>
      evaluateCandidate(sortedMembers, member),
    ),
    fingerprint: null,
  }
  group.fingerprint = buildDuplicateGroupFingerprint(group)
  return group
}

export function getDuplicateGroups(records) {
  const groupsByEmail = new Map()
  for (const record of records) {
    if (!(record.issues ?? []).includes(ISSUE.DUPLICATE_EMAIL)) continue
    const normalizedEmail = normalizeEmail(record.values?.email)
    if (normalizedEmail === '') continue
    if (!groupsByEmail.has(normalizedEmail)) {
      groupsByEmail.set(normalizedEmail, [])
    }
    groupsByEmail.get(normalizedEmail).push(record)
  }
  return [...groupsByEmail.entries()]
    .filter(([, members]) => members.length >= 2)
    .map(([normalizedEmail, members]) => buildGroup(normalizedEmail, members))
}

export function createDuplicateDecision(
  group,
  {
    importId,
    suppressionVersion,
    rulesetVersion = null,
    action,
    retainedRecordNumber = null,
  },
) {
  if (action === 'retain') {
    const candidate = group.candidates.find(
      (item) => item.number === retainedRecordNumber,
    )
    if (!candidate || !candidate.allowed) {
      return {
        ok: false,
        error: {
          code: 'RETAIN_NOT_ALLOWED',
          message:
            candidate?.reasons.join(' ') ??
            'Selected record is not eligible to be retained.',
        },
      }
    }
  } else if (action !== 'exclude') {
    return {
      ok: false,
      error: {
        code: 'INVALID_DECISION',
        message: 'Duplicate review decision must retain or exclude.',
      },
    }
  }

  return {
    ok: true,
    decision: {
      normalizedEmail: group.normalizedEmail,
      importId,
      suppressionVersion,
      rulesetVersion,
      memberNumbers: group.members.map((member) => member.number),
      fingerprint: buildDuplicateGroupFingerprint(group),
      action,
      ...(action === 'retain' ? { retainedRecordNumber } : {}),
    },
  }
}

export function reviewDuplicateDecisions(
  preDecisionAnalysis,
  decisions = {},
  context = {},
) {
  const groups = getDuplicateGroups(preDecisionAnalysis.records)
  const groupsByEmail = new Map(
    groups.map((group) => [group.normalizedEmail, group]),
  )
  const activeDecisions = {}
  const invalidated = []

  for (const [normalizedEmail, decision] of Object.entries(decisions ?? {})) {
    const group = groupsByEmail.get(normalizedEmail)
    if (!group) {
      invalidated.push({ normalizedEmail, reason: 'Group no longer exists' })
      continue
    }
    if (
      decision.importId !== (context.importId ?? null) ||
      decision.suppressionVersion !== (context.suppressionVersion ?? null) ||
      decision.rulesetVersion !== (context.rulesetVersion ?? null)
    ) {
      invalidated.push({ normalizedEmail, reason: 'Group context changed' })
      continue
    }
    if (decision.fingerprint !== buildDuplicateGroupFingerprint(group)) {
      invalidated.push({ normalizedEmail, reason: 'Group membership changed' })
      continue
    }
    if (decision.action === 'retain') {
      const candidate = group.candidates.find(
        (item) => item.number === decision.retainedRecordNumber,
      )
      if (!candidate || !candidate.allowed) {
        invalidated.push({
          normalizedEmail,
          reason: 'Retain is not allowed for this group',
        })
        continue
      }
    } else if (decision.action !== 'exclude') {
      invalidated.push({ normalizedEmail, reason: 'Invalid decision action' })
      continue
    }
    activeDecisions[normalizedEmail] = decision
  }

  const records = preDecisionAnalysis.records.map((record) => {
    const normalizedEmail = normalizeEmail(record.values?.email)
    const decision = activeDecisions[normalizedEmail]
    const issues = [...(record.issues ?? [])]

    if (!decision) {
      return { ...record, issues, eligible: record.eligible }
    }

    if (
      decision.action === 'retain' &&
      record.number === decision.retainedRecordNumber
    ) {
      const retainedIssues = issues.filter(
        (issue) => issue !== ISSUE.DUPLICATE_EMAIL,
      )
      return {
        ...record,
        issues: retainedIssues,
        eligible: retainedIssues.length === 0,
      }
    }

    if (!issues.includes(ISSUE.EXCLUDED_BY_DUPLICATE_REVIEW)) {
      issues.push(ISSUE.EXCLUDED_BY_DUPLICATE_REVIEW)
    }
    return { ...record, issues, eligible: false }
  })

  const analysis = {
    ...preDecisionAnalysis,
    records,
    metrics: computeMetrics(records),
    segments: countSegments(records),
  }

  return {
    analysis,
    groups,
    activeDecisions,
    invalidated,
  }
}
