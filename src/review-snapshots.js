import {
  normalizeAllowedHosts,
  normalizeRequiredUtmTags,
} from './content-preflight.js'

export const VERSIONED_CAMPAIGN_FIELDS = [
  'name',
  'objective',
  'loanProduct',
  'audienceType',
  'plannedSendDate',
  'trackingId',
]

export const SNAPSHOT_FIELD_LABELS = {
  name: 'Campaign name',
  objective: 'Objective',
  loanProduct: 'Loan product',
  audienceType: 'Audience type',
  plannedSendDate: 'Planned send date',
  trackingId: 'Campaign tracking ID',
  importReference: 'Accepted audience import',
  audienceRevision: 'Effective audience revision',
  total: 'Accepted records',
  eligible: 'Eligible contacts',
  excluded: 'Excluded contacts',
  suppression: 'Suppression list',
  rulesetVersion: 'Effective ruleset',
  contentSubject: 'Content subject',
  contentPreviewText: 'Preview text',
  contentBody: 'Plain-text body',
  contentAllowedHosts: 'Allowed hosts policy',
  contentRequiredUtmTags: 'Required UTM tags policy',
  contentRequireSuppressionList: 'Require suppression list',
}

const NOT_AVAILABLE = 'Not available'
const NOT_SET = '(not set)'
const NO_AUDIENCE = 'Not available (no audience attached)'

export function createReviewHistory() {
  return { nextVersionNumber: 1, versions: [] }
}

export function getCurrentReviewVersion(history) {
  const versions = history?.versions ?? []
  return versions.length > 0 ? versions[versions.length - 1] : null
}

export function getPriorReviewVersions(history, currentVersionId = null) {
  const versions = history?.versions ?? []
  const current = currentVersionId
    ? versions.find((version) => version.versionId === currentVersionId)
    : getCurrentReviewVersion(history)
  if (!current) return []
  const index = versions.indexOf(current)
  return index > 0 ? versions.slice(0, index) : []
}

export function formatImportReferenceValue(reference) {
  if (!reference) return NO_AUDIENCE
  const origin =
    reference.source === 'demo'
      ? 'demo dataset'
      : reference.source === 'sample'
        ? 'sample dataset'
        : reference.fileName || 'file'
  return `${reference.importId} · ${origin} · schema ${reference.schemaVersion}`
}

export function formatSuppressionSnapshot(suppression) {
  if (!suppression || suppression.state === 'none') {
    return 'No suppression list'
  }
  const version = suppression.version ?? '?'
  return suppression.state === 'empty'
    ? `v${version} (empty)`
    : `v${version} (active)`
}

export function formatMetadataSnapshotValue(value) {
  const text = String(value ?? '').trim()
  return text === '' ? NOT_SET : text
}

function formatAudienceSnapshotValue(value) {
  return value === null || value === undefined ? NOT_AVAILABLE : String(value)
}

function formatContentSnapshotValue(value) {
  const text = String(value ?? '')
  return text === '' ? '(blank)' : text
}

function formatListSnapshotValue(value) {
  const values = Array.isArray(value) ? value : []
  return values.length > 0 ? values.join(', ') : '(none)'
}

function formatBooleanSnapshotValue(value) {
  return value ? 'On' : 'Off'
}

export function normalizeReviewContent(content = {}) {
  const allowedHosts = normalizeAllowedHosts(
    content.allowedHosts ?? content.allowedHostsInput,
  ).sort((left, right) => left.localeCompare(right))
  const requiredUtmTags = normalizeRequiredUtmTags(
    content.requiredUtmTags ?? content.requiredUtmTagsInput,
  ).sort((left, right) => left.localeCompare(right))
  return {
    subject: String(content.subject ?? ''),
    previewText: String(content.previewText ?? ''),
    body: String(content.body ?? ''),
    allowedHosts,
    requiredUtmTags,
    requireSuppressionList: Boolean(content.requireSuppressionList),
  }
}

function copyImportReference(metadata) {
  if (!metadata) return null
  return {
    importId: String(metadata.importId ?? ''),
    source: String(metadata.source ?? 'file'),
    fileName: metadata.fileName ? String(metadata.fileName) : null,
    schemaVersion: String(metadata.schemaVersion ?? ''),
  }
}

function toNonNegativeInteger(value) {
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : 0
}

function deepFreeze(value) {
  if (
    value &&
    typeof value === 'object' &&
    !Object.isFrozen(value)
  ) {
    Object.freeze(value)
    for (const child of Object.values(value)) {
      deepFreeze(child)
    }
  }
  return value
}

function normalizeSuppressionSnapshot(suppression) {
  const state =
    suppression?.state === 'empty' || suppression?.state === 'active'
      ? suppression.state
      : 'none'
  return {
    state,
    version:
      state === 'none' ? null : toNonNegativeInteger(suppression?.version),
  }
}

export function createAcceptedAudienceEvidence({
  importMetadata,
  revision,
  metrics,
  suppression,
  rulesetVersion = '',
} = {}) {
  const copiedMetadata = copyImportReference(importMetadata)
  if (!copiedMetadata || !metrics) return null
  const total = toNonNegativeInteger(metrics.total)
  const eligible = toNonNegativeInteger(metrics.eligible)
  const excluded = toNonNegativeInteger(metrics.flagged ?? total - eligible)
  return deepFreeze({
    importMetadata: copiedMetadata,
    revision: toNonNegativeInteger(revision),
    metrics: { total, eligible, flagged: excluded },
    suppression: normalizeSuppressionSnapshot(suppression),
    rulesetVersion: String(rulesetVersion ?? ''),
  })
}

export function getPendingPolicyChanges({
  lastAcceptedAudience,
  liveAnalysisAvailable = false,
  suppression,
  rulesetVersion = '',
} = {}) {
  if (!lastAcceptedAudience || liveAnalysisAvailable) return []
  const changes = []
  const evaluatedRuleset = String(lastAcceptedAudience.rulesetVersion ?? '')
  const currentRuleset = String(rulesetVersion ?? '')
  if (evaluatedRuleset !== currentRuleset) {
    changes.push({
      key: 'rulesetVersion',
      label: SNAPSHOT_FIELD_LABELS.rulesetVersion,
      before: evaluatedRuleset || NOT_AVAILABLE,
      after: currentRuleset || NOT_AVAILABLE,
    })
  }
  const evaluatedSuppression = normalizeSuppressionSnapshot(
    lastAcceptedAudience.suppression,
  )
  const currentSuppression = normalizeSuppressionSnapshot(suppression)
  if (
    evaluatedSuppression.state !== currentSuppression.state ||
    evaluatedSuppression.version !== currentSuppression.version
  ) {
    changes.push({
      key: 'suppression',
      label: SNAPSHOT_FIELD_LABELS.suppression,
      before: formatSuppressionSnapshot(evaluatedSuppression),
      after: formatSuppressionSnapshot(currentSuppression),
    })
  }
  return changes
}

export function createReviewSnapshot({
  campaignId,
  versionNumber,
  capturedAt = new Date().toISOString(),
  campaign,
  audience,
  suppression,
  rulesetVersion,
  content,
}) {
  const fields = {}
  for (const field of VERSIONED_CAMPAIGN_FIELDS) {
    fields[field] = String(campaign?.[field] ?? '').trim()
  }

  const attached = Boolean(
    audience?.attached && audience?.importMetadata && audience?.metrics,
  )
  const total = attached ? toNonNegativeInteger(audience.metrics.total) : null
  const eligible = attached
    ? toNonNegativeInteger(audience.metrics.eligible)
    : null
  const excluded = attached
    ? toNonNegativeInteger(
        audience.metrics.flagged ?? total - eligible,
      )
    : null

  const rawSuppression = suppression ?? { state: 'none', version: null }
  const normalizedSuppression = normalizeSuppressionSnapshot(rawSuppression)

  const snapshot = {
    versionId: `${campaignId}-v${versionNumber}`,
    campaignId: String(campaignId),
    versionNumber: toNonNegativeInteger(versionNumber),
    capturedAt: String(capturedAt),
    fields,
    audience: {
      importReference: attached
        ? copyImportReference(audience.importMetadata)
        : null,
      revision: attached ? toNonNegativeInteger(audience.revision) : null,
      total,
      eligible,
      excluded,
    },
    suppression: normalizedSuppression,
    rulesetVersion: String(rulesetVersion ?? ''),
    content: normalizeReviewContent(content),
  }

  return deepFreeze(snapshot)
}

export function getReviewStateSignature(snapshot) {
  if (!snapshot) return ''
  const reference = snapshot.audience?.importReference
  return JSON.stringify({
    fields: VERSIONED_CAMPAIGN_FIELDS.map(
      (field) => snapshot.fields?.[field] ?? '',
    ),
    importReference: reference
      ? [
          reference.importId ?? '',
          reference.source ?? '',
          reference.fileName ?? '',
          reference.schemaVersion ?? '',
        ]
      : null,
    audienceRevision: snapshot.audience?.revision ?? null,
    total: snapshot.audience?.total ?? null,
    eligible: snapshot.audience?.eligible ?? null,
    excluded: snapshot.audience?.excluded ?? null,
    suppression: [
      snapshot.suppression?.state ?? 'none',
      snapshot.suppression?.version ?? null,
    ],
    rulesetVersion: snapshot.rulesetVersion ?? '',
    content: normalizeReviewContent(snapshot.content),
  })
}

export function areReviewSnapshotsEquivalent(left, right) {
  return getReviewStateSignature(left) === getReviewStateSignature(right)
}

export function appendReviewSnapshot(history, options) {
  const base = history ?? createReviewHistory()
  const versionNumber = toNonNegativeInteger(
    base.nextVersionNumber ?? (base.versions?.length ?? 0) + 1,
  )
  const snapshot = createReviewSnapshot({ ...options, versionNumber })
  const latest = getCurrentReviewVersion(base)
  if (latest && areReviewSnapshotsEquivalent(latest, snapshot)) {
    return { appended: false, history: base, snapshot: latest }
  }
  const nextHistory = {
    nextVersionNumber: versionNumber + 1,
    versions: [...(base.versions ?? []), snapshot],
  }
  return { appended: true, history: nextHistory, snapshot }
}
export function diffReviewSnapshots(prior, current) {
  if (!prior || !current) return []
  const differences = []
  const add = (key, before, after) => {
    if (before !== after) {
      differences.push({
        key,
        label: SNAPSHOT_FIELD_LABELS[key] ?? key,
        before,
        after,
      })
    }
  }

  for (const field of VERSIONED_CAMPAIGN_FIELDS) {
    add(
      field,
      formatMetadataSnapshotValue(prior.fields?.[field]),
      formatMetadataSnapshotValue(current.fields?.[field]),
    )
  }

  add(
    'importReference',
    formatImportReferenceValue(prior.audience?.importReference),
    formatImportReferenceValue(current.audience?.importReference),
  )
  add(
    'audienceRevision',
    formatAudienceSnapshotValue(prior.audience?.revision),
    formatAudienceSnapshotValue(current.audience?.revision),
  )
  add(
    'total',
    formatAudienceSnapshotValue(prior.audience?.total),
    formatAudienceSnapshotValue(current.audience?.total),
  )
  add(
    'eligible',
    formatAudienceSnapshotValue(prior.audience?.eligible),
    formatAudienceSnapshotValue(current.audience?.eligible),
  )
  add(
    'excluded',
    formatAudienceSnapshotValue(prior.audience?.excluded),
    formatAudienceSnapshotValue(current.audience?.excluded),
  )
  add(
    'suppression',
    formatSuppressionSnapshot(prior.suppression),
    formatSuppressionSnapshot(current.suppression),
  )
  add(
    'rulesetVersion',
    prior.rulesetVersion || NOT_AVAILABLE,
    current.rulesetVersion || NOT_AVAILABLE,
  )

  const priorContent = normalizeReviewContent(prior.content)
  const currentContent = normalizeReviewContent(current.content)
  add(
    'contentSubject',
    formatContentSnapshotValue(priorContent.subject),
    formatContentSnapshotValue(currentContent.subject),
  )
  add(
    'contentPreviewText',
    formatContentSnapshotValue(priorContent.previewText),
    formatContentSnapshotValue(currentContent.previewText),
  )
  add(
    'contentBody',
    formatContentSnapshotValue(priorContent.body),
    formatContentSnapshotValue(currentContent.body),
  )
  add(
    'contentAllowedHosts',
    formatListSnapshotValue(priorContent.allowedHosts),
    formatListSnapshotValue(currentContent.allowedHosts),
  )
  add(
    'contentRequiredUtmTags',
    formatListSnapshotValue(priorContent.requiredUtmTags),
    formatListSnapshotValue(currentContent.requiredUtmTags),
  )
  add(
    'contentRequireSuppressionList',
    formatBooleanSnapshotValue(priorContent.requireSuppressionList),
    formatBooleanSnapshotValue(currentContent.requireSuppressionList),
  )

  return differences
}
