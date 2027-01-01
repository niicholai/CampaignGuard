import { describe, expect, it } from 'vitest'
import {
  createApprovalHistory,
  evaluateApprovalReadiness,
  getApprovalForVersion,
  recordVersionApproval,
} from '../src/approvals.js'
import { evaluateContentPreflight } from '../src/content-preflight.js'
import { evaluatePreflightGates } from '../src/preflight-gates.js'
import { createReviewSnapshot } from '../src/review-snapshots.js'

const campaign = { id: 'campaign-1', trackingId: 'TRK-001' }

function draft(overrides = {}) {
  return {
    subject: 'Bridge offer for {{first_name|Friend}}',
    previewText: 'Hi {{first_name|Neighbor}}',
    body: 'Apply: https://example.test/apply?utm_source=email&utm_campaign=TRK-001',
    allowedHostsInput: 'example.test',
    requiredUtmTagsInput: 'utm_source, utm_campaign',
    ...overrides,
  }
}

function contentPreflightFor(draftValue, reviewVersionId = 'campaign-1-v2') {
  const result = evaluateContentPreflight({
    content: {
      subject: draftValue.subject,
      previewText: draftValue.previewText,
      body: draftValue.body,
    },
    policy: {
      allowedHosts: draftValue.allowedHostsInput,
      requiredUtmTags: draftValue.requiredUtmTagsInput,
    },
    campaignTrackingId: campaign.trackingId,
  })
  return { ...result, reviewVersionId }
}

function gateResultFor({
  requireSuppressionList = false,
  currentAnalysis = { metrics: { total: 3, eligible: 2, flagged: 1 } },
  audienceReplacementPending = false,
  suppressionReplacementPending = false,
} = {}) {
  return evaluatePreflightGates({
    currentAnalysis,
    activeSuppressionList: null,
    activeSuppressionSummary: null,
    requireSuppressionList,
    audienceReplacementPending,
    suppressionReplacementPending,
  })
}

function versionSnapshot(content = draft(), overrides = {}) {
  return createReviewSnapshot({
    campaignId: 'campaign-1',
    versionNumber: 2,
    capturedAt: '2027-01-01T12:00:00.000Z',
    campaign: { name: 'Spring Bridge', trackingId: 'TRK-001' },
    audience: {
      attached: true,
      importMetadata: {
        importId: 'import-3',
        source: 'file',
        fileName: 'audience.csv',
        schemaVersion: '1.0',
      },
      revision: 2,
      metrics: { total: 3, eligible: 2, flagged: 1 },
    },
    suppression: { state: 'empty', version: 1 },
    rulesetVersion: 'ruleset-v1',
    content: {
      subject: content.subject,
      previewText: content.previewText,
      body: content.body,
      allowedHosts: content.allowedHostsInput,
      requiredUtmTags: content.requiredUtmTagsInput,
      requireSuppressionList: false,
    },
    ...overrides,
  })
}

function readinessInput(overrides = {}) {
  const contentDraft = overrides.contentDraft ?? draft()
  const currentVersion =
    overrides.currentVersion ?? versionSnapshot(contentDraft)
  return {
    campaign,
    currentVersion,
    contentDraft,
    requireSuppressionList: false,
    contentPreflight: contentPreflightFor(
      contentDraft,
      currentVersion.versionId,
    ),
    gateResult: gateResultFor(),
    audienceReplacementPending: false,
    suppressionReplacementPending: false,
    reviewerLabel: 'Avery',
    existingApproval: null,
    ...overrides,
  }
}

describe('Version-specific simulated approvals', () => {
  it('allows approval when content checks pass and not-applicable gates are ignored', () => {
    const readiness = evaluateApprovalReadiness(
      readinessInput({ reviewerLabel: '  Avery  ' }),
    )
    expect(readiness.available).toBe(true)
    expect(readiness.reasons).toEqual([])
    expect(readiness.reviewerLabel).toBe('Avery')
    expect(readiness.contentMatchesVersion).toBe(true)
    expect(readiness.trackingMatchesVersion).toBe(true)
    expect(readiness.checkOutcomes).toHaveLength(9)
    expect(
      readiness.checkOutcomes.some(
        (check) =>
          check.scope === 'gate' && check.status === 'not_applicable',
      ),
    ).toBe(true)
    expect(
      readiness.checkOutcomes.every((check) =>
        ['passed', 'not_applicable'].includes(check.status),
      ),
    ).toBe(true)
  })

  it('blocks approval without a reviewer label and explains why', () => {
    const readiness = evaluateApprovalReadiness(
      readinessInput({ reviewerLabel: '   ' }),
    )
    expect(readiness.available).toBe(false)
    expect(readiness.reasons).toContain(
      'Enter a reviewer label to approve this version.',
    )
  })

  it('blocks approval when content preflight is missing, stale, or for another version', () => {
    const missing = evaluateApprovalReadiness(
      readinessInput({ contentPreflight: null }),
    )
    expect(missing.available).toBe(false)
    expect(missing.reasons).toContain(
      'Run content preflight checks for the current version before approval.',
    )

    const oldDraft = draft({
      body: 'Apply: https://example.test/old?utm_source=email&utm_campaign=TRK-001',
    })
    const newDraft = draft()
    const stale = evaluateApprovalReadiness(
      readinessInput({
        contentDraft: newDraft,
        currentVersion: versionSnapshot(newDraft),
        contentPreflight: contentPreflightFor(oldDraft, 'campaign-1-v2'),
      }),
    )
    expect(stale.available).toBe(false)
    expect(
      stale.reasons.some((reason) => reason.includes('stale')),
    ).toBe(true)

    const versionMismatch = evaluateApprovalReadiness(
      readinessInput({
        contentDraft: newDraft,
        currentVersion: versionSnapshot(oldDraft),
        contentPreflight: contentPreflightFor(newDraft, 'campaign-1-v2'),
      }),
    )
    expect(versionMismatch.available).toBe(false)
    expect(
      versionMismatch.reasons.some((reason) =>
        reason.includes('changed since this review version was recorded'),
      ),
    ).toBe(true)
    expect(versionMismatch.contentMatchesVersion).toBe(false)

    const trackingMismatch = evaluateApprovalReadiness(
      readinessInput({
        campaign: { id: 'campaign-1', trackingId: 'TRK-NEW' },
        currentVersion: versionSnapshot(newDraft),
      }),
    )
    expect(trackingMismatch.available).toBe(false)
    expect(trackingMismatch.trackingMatchesVersion).toBe(false)
    expect(
      trackingMismatch.reasons.some((reason) =>
        reason.includes('tracking ID'),
      ),
    ).toBe(true)
  })

  it('blocks failed or not-checked mandatory checks while allowing Not applicable gates', () => {
    const failedContent = evaluateApprovalReadiness(
      readinessInput({
        contentDraft: draft({ subject: '' }),
        currentVersion: versionSnapshot(draft({ subject: '' })),
        contentPreflight: contentPreflightFor(
          draft({ subject: '' }),
          'campaign-1-v2',
        ),
      }),
    )
    expect(failedContent.available).toBe(false)
    expect(
      failedContent.reasons.some((reason) =>
        reason.includes('Failed mandatory content check: Required subject'),
      ),
    ).toBe(true)

    const notCheckedGate = evaluateApprovalReadiness(
      readinessInput({
        gateResult: evaluatePreflightGates({
          currentAnalysis: null,
          activeSuppressionList: null,
          activeSuppressionSummary: null,
          requireSuppressionList: false,
        }),
      }),
    )
    expect(notCheckedGate.available).toBe(false)
    expect(
      notCheckedGate.reasons.some((reason) =>
        reason.includes('Mandatory gate check is Not checked: Audience eligibility'),
      ),
    ).toBe(true)
  })

  it('blocks pending replacements and existing approvals', () => {
    const pendingAudience = evaluateApprovalReadiness(
      readinessInput({
        audienceReplacementPending: true,
        gateResult: gateResultFor({ audienceReplacementPending: true }),
      }),
    )
    expect(pendingAudience.available).toBe(false)
    expect(
      pendingAudience.reasons.some((reason) =>
        reason.includes('An audience replacement is pending'),
      ),
    ).toBe(true)

    const pendingSuppression = evaluateApprovalReadiness(
      readinessInput({
        suppressionReplacementPending: true,
        gateResult: gateResultFor({ suppressionReplacementPending: true }),
      }),
    )
    expect(pendingSuppression.available).toBe(false)
    expect(
      pendingSuppression.reasons.some((reason) =>
        reason.includes('A suppression list replacement is pending'),
      ),
    ).toBe(true)

    const alreadyApproved = evaluateApprovalReadiness(
      readinessInput({
        existingApproval: {
          reviewerLabel: 'Avery',
          versionId: 'campaign-1-v2',
        },
      }),
    )
    expect(alreadyApproved.available).toBe(false)
    expect(
      alreadyApproved.reasons.some((reason) =>
        reason.includes('already has a simulated approval'),
      ),
    ).toBe(true)
  })

  it('requires content preflight results bound to the current review version', () => {
    const oldVersionPreflight = evaluateApprovalReadiness(
      readinessInput({
        contentPreflight: contentPreflightFor(draft(), 'campaign-1-v1'),
      }),
    )
    expect(oldVersionPreflight.available).toBe(false)
    expect(
      oldVersionPreflight.reasons.some((reason) =>
        reason.includes(
          'Content preflight was run for review version campaign-1-v1, but the current version is campaign-1-v2',
        ),
      ),
    ).toBe(true)

    const unboundPreflight = evaluateApprovalReadiness(
      readinessInput({
        contentPreflight: evaluateContentPreflight({
          content: {
            subject: draft().subject,
            previewText: draft().previewText,
            body: draft().body,
          },
          policy: {
            allowedHosts: draft().allowedHostsInput,
            requiredUtmTags: draft().requiredUtmTagsInput,
          },
          campaignTrackingId: campaign.trackingId,
        }),
      }),
    )
    expect(unboundPreflight.available).toBe(false)
    expect(
      unboundPreflight.reasons.some((reason) =>
        reason.includes('not bound to a review version'),
      ),
    ).toBe(true)

    const boundPreflight = evaluateApprovalReadiness(
      readinessInput({
        contentPreflight: contentPreflightFor(draft(), 'campaign-1-v2'),
      }),
    )
    expect(boundPreflight.available).toBe(true)
  })

  it('requires complete expected content and gate check outcomes', () => {
    const missingGateResult = evaluateApprovalReadiness(
      readinessInput({ gateResult: null }),
    )
    expect(missingGateResult.available).toBe(false)
    expect(
      missingGateResult.reasons.some((reason) =>
        reason.includes(
          'Audience and suppression gate results are incomplete: missing audience-eligible, suppression-conflict, suppression-list-required',
        ),
      ),
    ).toBe(true)

    const partialGateChecks = gateResultFor()
    partialGateChecks.checks = partialGateChecks.checks.filter(
      (check) => check.id !== 'suppression-list-required',
    )
    const incompleteGateResult = evaluateApprovalReadiness(
      readinessInput({ gateResult: partialGateChecks }),
    )
    expect(incompleteGateResult.available).toBe(false)
    expect(
      incompleteGateResult.reasons.some((reason) =>
        reason.includes(
          'Audience and suppression gate results are incomplete: missing suppression-list-required',
        ),
      ),
    ).toBe(true)

    const partialContentPreflight = contentPreflightFor(
      draft(),
      'campaign-1-v2',
    )
    partialContentPreflight.checks = partialContentPreflight.checks.filter(
      (check) => check.id !== 'link-syntax',
    )
    const incompleteContent = evaluateApprovalReadiness(
      readinessInput({ contentPreflight: partialContentPreflight }),
    )
    expect(incompleteContent.available).toBe(false)
    expect(
      incompleteContent.reasons.some((reason) =>
        reason.includes(
          'Content preflight results are incomplete: missing link-syntax',
        ),
      ),
    ).toBe(true)

    const invalidStatusGate = gateResultFor()
    invalidStatusGate.checks[0].status = 'unknown'
    const invalidStatus = evaluateApprovalReadiness(
      readinessInput({ gateResult: invalidStatusGate }),
    )
    expect(invalidStatus.available).toBe(false)
    expect(
      invalidStatus.reasons.some((reason) =>
        reason.includes('is neither passed nor Not applicable'),
      ),
    ).toBe(true)
  })

  it('exposes prerequisite failures separately from an existing historical approval', () => {
    const existingApproval = {
      reviewerLabel: 'Avery',
      versionId: 'campaign-1-v2',
    }
    const cleanHistorical = evaluateApprovalReadiness(
      readinessInput({ existingApproval }),
    )
    expect(cleanHistorical.available).toBe(false)
    expect(cleanHistorical.prerequisitesSatisfied).toBe(true)
    expect(cleanHistorical.prerequisiteReasons).toEqual([])
    expect(
      cleanHistorical.reasons.some((reason) =>
        reason.includes('already has a simulated approval'),
      ),
    ).toBe(true)

    const pendingHistorical = evaluateApprovalReadiness(
      readinessInput({
        existingApproval,
        audienceReplacementPending: true,
        gateResult: gateResultFor({ audienceReplacementPending: true }),
      }),
    )
    expect(pendingHistorical.available).toBe(false)
    expect(pendingHistorical.prerequisitesSatisfied).toBe(false)
    expect(
      pendingHistorical.prerequisiteReasons.some((reason) =>
        reason.includes('An audience replacement is pending'),
      ),
    ).toBe(true)
    expect(
      pendingHistorical.reasons.some((reason) =>
        reason.includes('already has a simulated approval'),
      ),
    ).toBe(true)
  })

  it('records required approval evidence with aggregate audience and policy references', () => {
    const history = createApprovalHistory()
    const snapshot = versionSnapshot()
    const readiness = evaluateApprovalReadiness(readinessInput())
    const result = recordVersionApproval(history, {
      campaignId: 'campaign-1',
      reviewerLabel: '  Avery  ',
      approvedAt: '2027-01-01T13:00:00.000Z',
      versionSnapshot: snapshot,
      checkOutcomes: readiness.checkOutcomes,
    })

    expect(result.ok).toBe(true)
    expect(result.approval).toMatchObject({
      approvalId: 'campaign-1-approval-1',
      campaignId: 'campaign-1',
      versionId: 'campaign-1-v2',
      reviewerLabel: 'Avery',
      approvedAt: '2027-01-01T13:00:00.000Z',
      simulated: true,
      simulatedLabel: 'Simulated approval',
      audienceCounts: {
        total: 3,
        eligible: 2,
        excluded: 1,
        readiness: 67,
      },
      audienceRevision: 2,
      rulesetVersion: 'ruleset-v1',
      suppression: { state: 'empty', version: 1 },
    })
    expect(result.approval.checkOutcomes).toHaveLength(9)
    expect(result.approval.checkOutcomes[0]).toEqual({
      id: 'subject-required',
      scope: 'content',
      label: 'Required subject',
      status: 'passed',
      message: 'Subject line is present.',
    })
    expect(Object.isFrozen(result.approval)).toBe(true)
    expect(result.approval).not.toHaveProperty('records')
    expect(result.approval).not.toHaveProperty('rows')
    expect(history.approvals).toEqual([])
    expect(result.history.nextApprovalNumber).toBe(2)
    expect(getApprovalForVersion(result.history, 'campaign-1-v2')).toBe(
      result.approval,
    )
    expect(getApprovalForVersion(result.history, 'campaign-1-v1')).toBeNull()
  })

  it('keeps earlier approvals on their versions and rejects duplicate or invalid records', () => {
    const first = recordVersionApproval(createApprovalHistory(), {
      campaignId: 'campaign-1',
      reviewerLabel: 'Avery',
      approvedAt: '2027-01-01T13:00:00.000Z',
      versionSnapshot: versionSnapshot(),
      checkOutcomes: [],
    })
    expect(first.ok).toBe(true)

    const duplicate = recordVersionApproval(first.history, {
      campaignId: 'campaign-1',
      reviewerLabel: 'Blair',
      versionSnapshot: versionSnapshot(),
      checkOutcomes: [],
    })
    expect(duplicate.ok).toBe(false)
    expect(duplicate.error).toBe('This review version is already approved.')
    expect(duplicate.history).toBe(first.history)

    const missingLabel = recordVersionApproval(first.history, {
      campaignId: 'campaign-1',
      reviewerLabel: '   ',
      versionSnapshot: versionSnapshot({
        ...draft(),
      }, { versionNumber: 3 }),
      checkOutcomes: [],
    })
    expect(missingLabel.ok).toBe(false)
    expect(missingLabel.error).toBe('Reviewer label is required.')

    const missingVersion = recordVersionApproval(first.history, {
      campaignId: 'campaign-1',
      reviewerLabel: 'Blair',
      versionSnapshot: null,
      checkOutcomes: [],
    })
    expect(missingVersion.ok).toBe(false)
    expect(missingVersion.error).toBe('A current review version is required.')

    const second = recordVersionApproval(first.history, {
      campaignId: 'campaign-1',
      reviewerLabel: 'Blair',
      approvedAt: '2027-01-01T14:00:00.000Z',
      versionSnapshot: versionSnapshot(draft(), { versionNumber: 3 }),
      checkOutcomes: [],
    })
    expect(second.ok).toBe(true)
    expect(second.approval.approvalId).toBe('campaign-1-approval-2')
    expect(second.approval.versionId).toBe('campaign-1-v3')
    expect(second.history.approvals).toHaveLength(2)
    expect(getApprovalForVersion(second.history, 'campaign-1-v2')).toBe(
      first.approval,
    )
    expect(getApprovalForVersion(second.history, 'campaign-1-v3')).toBe(
      second.approval,
    )
  })
})
