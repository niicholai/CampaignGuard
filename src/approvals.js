import {
  PREFLIGHT_CHECK_LABELS,
  isPreflightResultStale,
} from './content-preflight.js'
import { GATE_CHECK_LABELS } from './preflight-gates.js'
import { normalizeReviewContent } from './review-snapshots.js'

export const SIMULATED_APPROVAL_LABEL = 'Simulated approval'

export const APPROVAL_CHECK_STATUSES = {
  PASSED: 'passed',
  FAILED: 'failed',
  NOT_CHECKED: 'not_checked',
  NOT_APPLICABLE: 'not_applicable',
}

const EXPECTED_CONTENT_CHECK_IDS = Object.keys(PREFLIGHT_CHECK_LABELS)
const EXPECTED_GATE_CHECK_IDS = Object.keys(GATE_CHECK_LABELS)
const APPROVABLE_CHECK_STATUSES = new Set([
  APPROVAL_CHECK_STATUSES.PASSED,
  APPROVAL_CHECK_STATUSES.NOT_APPLICABLE,
])

function collectCheckOutcomeReasons(scope, checks, expectedIds, reasons) {
  const checkList = Array.isArray(checks) ? checks : []
  const byId = new Map()
  for (const check of checkList) {
    if (check?.id && !byId.has(check.id)) byId.set(check.id, check)
  }
  const missingIds = expectedIds.filter((id) => !byId.has(id))
  if (missingIds.length > 0) {
    const sourceLabel =
      scope === 'gate' ? 'Audience and suppression gate' : 'Content preflight'
    reasons.push(
      `${sourceLabel} results are incomplete: missing ${missingIds.join(', ')}.`,
    )
  }
  for (const check of checkList) {
    const label = String(check?.label ?? check?.id ?? 'Unknown check')
    if (check?.status === APPROVAL_CHECK_STATUSES.FAILED) {
      reasons.push(
        `Failed mandatory ${scope} check: ${label} — ${check?.message ?? ''}`,
      )
    } else if (check?.status === APPROVAL_CHECK_STATUSES.NOT_CHECKED) {
      reasons.push(
        `Mandatory ${scope} check is Not checked: ${label} — ${check?.message ?? ''}`,
      )
    } else if (!APPROVABLE_CHECK_STATUSES.has(check?.status)) {
      reasons.push(
        `Mandatory ${scope} check ${label} is neither passed nor Not applicable (status: ${String(check?.status ?? 'missing')}).`,
      )
    }
  }
}

export function createApprovalHistory() {
  return { nextApprovalNumber: 1, approvals: [] }
}

export function getApprovalForVersion(history, versionId) {
  return (
    (history?.approvals ?? []).find(
      (approval) => approval.versionId === versionId,
    ) ?? null
  )
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const child of Object.values(value)) {
      deepFreeze(child)
    }
  }
  return value
}

function copyCheckOutcome(check = {}) {
  return {
    id: String(check.id ?? ''),
    scope: check.scope === 'gate' ? 'gate' : 'content',
    label: String(check.label ?? ''),
    status: String(check.status ?? ''),
    message: String(check.message ?? ''),
  }
}

function normalizeSuppressionReference(suppression) {
  const state =
    suppression?.state === 'empty' || suppression?.state === 'active'
      ? suppression.state
      : 'none'
  return {
    state,
    version:
      state === 'none'
        ? null
        : Number.isFinite(Number(suppression?.version))
          ? Number(suppression.version)
          : 0,
  }
}

function formatReadiness(total, eligible) {
  if (total === null || total === undefined) return null
  if (total === 0) return 0
  return Math.round((Number(eligible ?? 0) / Number(total)) * 100)
}

export function evaluateApprovalReadiness(input = {}) {
  const campaign = input.campaign ?? null
  const currentVersion = input.currentVersion ?? null
  const contentDraft = input.contentDraft ?? {}
  const contentPreflight = input.contentPreflight ?? null
  const gateResult = input.gateResult ?? null
  const reviewerLabel = String(input.reviewerLabel ?? '').trim()
  const prerequisiteReasons = []
  const reviewerReasons = []

  if (reviewerLabel === '') {
    reviewerReasons.push('Enter a reviewer label to approve this version.')
  }
  if (!currentVersion) {
    prerequisiteReasons.push(
      'Save the campaign to create a review version before approval.',
    )
  }

  const currentContent = normalizeReviewContent({
    subject: contentDraft.subject,
    previewText: contentDraft.previewText,
    body: contentDraft.body,
    allowedHosts: contentDraft.allowedHostsInput,
    requiredUtmTags: contentDraft.requiredUtmTagsInput,
    requireSuppressionList: Boolean(input.requireSuppressionList),
  })
  const versionContent = normalizeReviewContent(currentVersion?.content)
  const contentMatchesVersion =
    JSON.stringify(currentContent) === JSON.stringify(versionContent)
  const trackingMatchesVersion =
    String(currentVersion?.fields?.trackingId ?? '') ===
    String(campaign?.trackingId ?? '').trim()

  if (
    currentVersion &&
    (!contentMatchesVersion || !trackingMatchesVersion)
  ) {
    prerequisiteReasons.push(
      'Content, tracking ID, or review policy changed since this review version was recorded. Finish the change and rerun preflight for the new version.',
    )
  }

  const preflightReviewVersionId = String(
    contentPreflight?.reviewVersionId ?? '',
  )
  if (!contentPreflight) {
    prerequisiteReasons.push(
      'Run content preflight checks for the current version before approval.',
    )
  } else {
    if (preflightReviewVersionId === '') {
      prerequisiteReasons.push(
        'Content preflight results are not bound to a review version. Rerun checks for the current version before approval.',
      )
    } else if (
      currentVersion &&
      preflightReviewVersionId !== currentVersion.versionId
    ) {
      prerequisiteReasons.push(
        `Content preflight was run for review version ${preflightReviewVersionId}, but the current version is ${currentVersion.versionId}. Rerun checks for the current version before approval.`,
      )
    }
    if (
      isPreflightResultStale(contentPreflight, {
        content: {
          subject: contentDraft.subject,
          previewText: contentDraft.previewText,
          body: contentDraft.body,
        },
        policy: {
          allowedHosts: contentDraft.allowedHostsInput,
          requiredUtmTags: contentDraft.requiredUtmTagsInput,
        },
        campaignTrackingId: campaign?.trackingId ?? '',
      })
    ) {
      prerequisiteReasons.push(
        'Content preflight results are stale. Rerun checks for the current version before approval.',
      )
    }
  }

  const contentChecks = Array.isArray(contentPreflight?.checks)
    ? contentPreflight.checks.map((check) => ({
        ...check,
        scope: 'content',
      }))
    : []
  const gateChecks = Array.isArray(gateResult?.checks)
    ? gateResult.checks.map((check) => ({
        ...check,
        scope: 'gate',
      }))
    : []
  const checkOutcomes = [...contentChecks, ...gateChecks].map(
    copyCheckOutcome,
  )

  if (contentPreflight) {
    collectCheckOutcomeReasons(
      'content',
      contentChecks,
      EXPECTED_CONTENT_CHECK_IDS,
      prerequisiteReasons,
    )
  }
  collectCheckOutcomeReasons(
    'gate',
    gateChecks,
    EXPECTED_GATE_CHECK_IDS,
    prerequisiteReasons,
  )

  if (
    contentPreflight &&
    Number(contentPreflight.summary?.findingCount ?? 0) > 0 &&
    !contentChecks.some(
      (check) => check.status === APPROVAL_CHECK_STATUSES.FAILED,
    )
  ) {
    prerequisiteReasons.push('Content preflight has unresolved findings.')
  }

  if (input.audienceReplacementPending) {
    prerequisiteReasons.push(
      'An audience replacement is pending. Finish or cancel the replacement before approval.',
    )
  }
  if (input.suppressionReplacementPending) {
    prerequisiteReasons.push(
      'A suppression list replacement is pending. Apply or discard the preview before approval.',
    )
  }

  const existingApproval = input.existingApproval ?? null
  const reasons = [...reviewerReasons, ...prerequisiteReasons]
  if (existingApproval) {
    reasons.push(
      `Review version ${currentVersion?.versionId ?? ''} already has a simulated approval by ${existingApproval.reviewerLabel}.`,
    )
  }

  const uniquePrerequisiteReasons = [...new Set(prerequisiteReasons)]
  const uniqueReasons = [...new Set(reasons)]
  return {
    available: uniqueReasons.length === 0,
    reasons: uniqueReasons,
    prerequisitesSatisfied: uniquePrerequisiteReasons.length === 0,
    prerequisiteReasons: uniquePrerequisiteReasons,
    contentMatchesVersion,
    trackingMatchesVersion,
    reviewerLabel,
    checkOutcomes,
  }
}

export function createSimulatedApproval({
  campaignId,
  versionId,
  approvalNumber,
  reviewerLabel,
  approvedAt = new Date().toISOString(),
  versionSnapshot,
  checkOutcomes = [],
}) {
  const audience = versionSnapshot?.audience ?? {}
  const total =
    audience.total === null || audience.total === undefined
      ? null
      : Number(audience.total)
  const eligible =
    audience.eligible === null || audience.eligible === undefined
      ? null
      : Number(audience.eligible)
  const excluded =
    audience.excluded === null || audience.excluded === undefined
      ? null
      : Number(audience.excluded)
  const suppression = normalizeSuppressionReference(
    versionSnapshot?.suppression,
  )

  return deepFreeze({
    approvalId: `${String(campaignId)}-approval-${Number(approvalNumber)}`,
    campaignId: String(campaignId ?? ''),
    versionId: String(versionId ?? ''),
    reviewerLabel: String(reviewerLabel ?? '').trim(),
    approvedAt: String(approvedAt),
    simulated: true,
    simulatedLabel: SIMULATED_APPROVAL_LABEL,
    checkOutcomes: checkOutcomes.map(copyCheckOutcome),
    audienceCounts: {
      total,
      eligible,
      excluded,
      readiness: formatReadiness(total, eligible),
    },
    audienceRevision:
      audience.revision === null || audience.revision === undefined
        ? null
        : Number(audience.revision),
    rulesetVersion: String(versionSnapshot?.rulesetVersion ?? ''),
    suppression,
  })
}

export function recordVersionApproval(history, options = {}) {
  const base = history ?? createApprovalHistory()
  const reviewerLabel = String(options.reviewerLabel ?? '').trim()
  if (reviewerLabel === '') {
    return {
      ok: false,
      error: 'Reviewer label is required.',
      history: base,
    }
  }
  const versionSnapshot = options.versionSnapshot ?? null
  if (!versionSnapshot?.versionId) {
    return {
      ok: false,
      error: 'A current review version is required.',
      history: base,
    }
  }
  if (getApprovalForVersion(base, versionSnapshot.versionId)) {
    return {
      ok: false,
      error: 'This review version is already approved.',
      history: base,
    }
  }
  const approval = createSimulatedApproval({
    ...options,
    reviewerLabel,
    approvalNumber: base.nextApprovalNumber ?? 1,
    versionId: versionSnapshot.versionId,
  })
  return {
    ok: true,
    approval,
    history: {
      nextApprovalNumber: Number(base.nextApprovalNumber ?? 1) + 1,
      approvals: [...(base.approvals ?? []), approval],
    },
  }
}
