import { describe, expect, it } from 'vitest'
import { recordVersionApproval } from '../src/approvals.js'
import { evaluateContentPreflight } from '../src/content-preflight.js'
import {
  createReviewSummaryReport,
  getReviewSummaryFilename,
} from '../src/review-export.js'
import { appendReviewSnapshot } from '../src/review-snapshots.js'
import {
  SAMPLE_BLOCKER_FIX,
  SAMPLE_BLOCKER_TOKEN,
  SAMPLE_CAMPAIGN_NAME,
  SAMPLE_TRACKING_ID,
  analyzeSampleAudience,
  captureSampleIdentityCounters,
  createSampleCampaignInput,
  createSampleContentDraft,
  createSampleHistorySeeds,
  createSampleIdentityCounters,
} from '../src/sample-campaign.js'
import {
  SAMPLE_CAMPAIGN_ID,
  archiveCampaign,
  createCampaign,
  createWorkspace,
  getActiveCampaigns,
  getArchivedCampaigns,
  getCampaign,
  loadSampleCampaign,
  resetSampleCampaign,
} from '../src/workspace.js'

function sampleReadiness(draft) {
  return evaluateContentPreflight({
    content: {
      subject: draft.subject,
      previewText: draft.previewText,
      body: draft.body,
    },
    policy: {
      allowedHosts: draft.allowedHostsInput,
      requiredUtmTags: draft.requiredUtmTagsInput,
    },
    campaignTrackingId: SAMPLE_TRACKING_ID,
  })
}

describe('Guided sample campaign', () => {
  it('provides synthetic metadata, content guidance, and audience with one blocker', () => {
    const input = createSampleCampaignInput()
    expect(input.name).toBe(SAMPLE_CAMPAIGN_NAME)
    expect(input.trackingId).toBe(SAMPLE_TRACKING_ID)
    expect(input.notes).toContain(SAMPLE_BLOCKER_TOKEN)
    expect(input.notes).toContain(SAMPLE_BLOCKER_FIX)
    expect(input.notes.toLowerCase()).toContain('approve')
    expect(input.notes.toLowerCase()).toContain('review summary')

    const draft = createSampleContentDraft()
    const result = sampleReadiness(draft)
    expect(result.findings).toHaveLength(1)
    expect(result.findings[0]).toMatchObject({
      ruleId: 'merge-fallback',
      location: 'Subject',
      evidence: SAMPLE_BLOCKER_TOKEN,
    })
    expect(result.findings[0].fix).toContain(SAMPLE_BLOCKER_FIX)
    expect(result.summary).toMatchObject({
      findingCount: 1,
      failedChecks: 1,
      notCheckedChecks: 0,
    })
    expect(result.checks.find((check) => check.id === 'merge-fallback').status).toBe(
      'failed',
    )
    expect(
      result.checks
        .filter((check) => check.id !== 'merge-fallback')
        .every((check) => check.status === 'passed'),
    ).toBe(true)
  })

  it('passes existing content checks once the missing fallback is corrected', () => {
    const fixedDraft = {
      ...createSampleContentDraft(),
      subject: createSampleContentDraft().subject.replace(
        SAMPLE_BLOCKER_TOKEN,
        SAMPLE_BLOCKER_FIX,
      ),
    }
    const result = sampleReadiness(fixedDraft)
    expect(result.findings).toEqual([])
    expect(result.summary).toMatchObject({
      findingCount: 0,
      passedChecks: 6,
      failedChecks: 0,
      notCheckedChecks: 0,
      complete: true,
      ok: true,
    })
    expect(result.checks.every((check) => check.status === 'passed')).toBe(true)
  })

  it('provides a synthetic audience with eligible contacts across segments', () => {
    const analysis = analyzeSampleAudience()
    expect(analysis.ok).toBe(true)
    expect(analysis.headers).toEqual([
      'email',
      'first_name',
      'marketing_consent',
      'loan_interest',
      'source',
      'contact_id',
    ])
    expect(analysis.metrics).toMatchObject({
      total: 5,
      eligible: 5,
      flagged: 0,
      readiness: 100,
    })
    expect(analysis.segments).toEqual({
      bridge: 3,
      rental: 1,
      construction: 1,
      unsegmented: 0,
    })
    expect(analysis.records.map((record) => record.values.email)).toEqual([
      'ava.sample@example.test',
      'ben.sample@example.test',
      'cy.sample@example.test',
      'dee.sample@example.test',
      'eve.sample@example.test',
    ])
  })

  it('loads one reusable sample campaign without consuming user campaign IDs', () => {
    let workspace = createWorkspace()
    const first = loadSampleCampaign(workspace, createSampleCampaignInput())
    expect(first.ok).toBe(true)
    expect(first.created).toBe(true)
    expect(first.campaign.id).toBe(SAMPLE_CAMPAIGN_ID)
    expect(first.workspace.nextId).toBe(1)
    workspace = first.workspace

    const repeated = loadSampleCampaign(workspace, createSampleCampaignInput())
    expect(repeated.ok).toBe(true)
    expect(repeated.created).toBe(false)
    expect(repeated.campaign.id).toBe(SAMPLE_CAMPAIGN_ID)
    expect(repeated.workspace).toBe(workspace)
    expect(
      repeated.workspace.campaigns.filter(
        (campaign) => campaign.id === SAMPLE_CAMPAIGN_ID,
      ),
    ).toHaveLength(1)

    const userCampaign = createCampaign(workspace, createSampleCampaignInput())
    expect(userCampaign.campaign.id).toBe('campaign-1')
    expect(userCampaign.campaign.name).toBe(SAMPLE_CAMPAIGN_NAME)
    workspace = userCampaign.workspace
    expect(
      workspace.campaigns.filter(
        (campaign) => campaign.name === SAMPLE_CAMPAIGN_NAME,
      ),
    ).toHaveLength(2)
  })

  it('restores an archived sample on load and resets only sample state', () => {
    let workspace = loadSampleCampaign(
      createWorkspace(),
      createSampleCampaignInput(),
    ).workspace
    const userCampaign = createCampaign(workspace, createSampleCampaignInput())
    workspace = userCampaign.workspace

    const archived = archiveCampaign(workspace, SAMPLE_CAMPAIGN_ID)
    expect(archived.ok).toBe(true)
    const restored = loadSampleCampaign(
      archived.workspace,
      createSampleCampaignInput(),
    )
    expect(restored.ok).toBe(true)
    expect(restored.created).toBe(false)
    expect(restored.restoredFromArchive).toBe(true)
    expect(restored.campaign.archived).toBe(false)
    workspace = restored.workspace

    const reset = resetSampleCampaign(workspace)
    expect(reset.ok).toBe(true)
    expect(reset.removed).toBe(true)
    expect(getCampaign(reset.workspace, SAMPLE_CAMPAIGN_ID)).toBeNull()
    expect(getCampaign(reset.workspace, 'campaign-1')).toMatchObject({
      name: SAMPLE_CAMPAIGN_NAME,
      trackingId: SAMPLE_TRACKING_ID,
      archived: false,
    })
    expect(getActiveCampaigns(reset.workspace)).toHaveLength(1)
    expect(getArchivedCampaigns(reset.workspace)).toHaveLength(0)

    const reloaded = loadSampleCampaign(
      reset.workspace,
      createSampleCampaignInput(),
    )
    expect(reloaded.created).toBe(true)
    expect(reloaded.campaign.id).toBe(SAMPLE_CAMPAIGN_ID)
    expect(reloaded.workspace.campaigns).toHaveLength(2)

    const noSample = resetSampleCampaign(reloaded.workspace)
    const secondReset = resetSampleCampaign(
      resetSampleCampaign(noSample.workspace).workspace,
    )
    expect(secondReset.removed).toBe(false)
  })

  it('keeps sample version IDs, approval IDs, and export filenames unique across reset', () => {
    function runSampleCycle(counters, reviewerLabel, capturedAt) {
      const campaign = {
        id: SAMPLE_CAMPAIGN_ID,
        ...createSampleCampaignInput(),
      }
      const draft = createSampleContentDraft()
      const fixedDraft = {
        ...draft,
        subject: draft.subject.replace(SAMPLE_BLOCKER_TOKEN, SAMPLE_BLOCKER_FIX),
      }
      const snapshotBase = {
        campaignId: SAMPLE_CAMPAIGN_ID,
        campaign,
        audience: {
          attached: true,
          importMetadata: {
            importId: 'sample-import',
            source: 'sample',
            fileName: null,
            schemaVersion: '1.0',
          },
          revision: 0,
          metrics: { total: 5, eligible: 5, flagged: 0 },
        },
        suppression: { state: 'none', version: null },
        rulesetVersion: 'ruleset-v1',
      }
      const contentFor = (value) => ({
        subject: value.subject,
        previewText: value.previewText,
        body: value.body,
        allowedHosts: value.allowedHostsInput,
        requiredUtmTags: value.requiredUtmTagsInput,
        requireSuppressionList: false,
      })
      const seeds = createSampleHistorySeeds(counters)
      const firstVersion = appendReviewSnapshot(seeds.reviewHistory, {
        ...snapshotBase,
        versionNumber: seeds.reviewHistory.nextVersionNumber,
        capturedAt,
        content: contentFor(draft),
      })
      const fixedVersion = appendReviewSnapshot(firstVersion.history, {
        ...snapshotBase,
        versionNumber: firstVersion.history.nextVersionNumber,
        capturedAt: `${capturedAt}-fixed`,
        content: contentFor(fixedDraft),
      })
      const approval = recordVersionApproval(seeds.approvalHistory, {
        campaignId: SAMPLE_CAMPAIGN_ID,
        reviewerLabel,
        approvedAt: `${capturedAt}-approved`,
        versionSnapshot: fixedVersion.snapshot,
        checkOutcomes: [],
      })
      const state = {
        reviewHistory: fixedVersion.history,
        approvalHistory: approval.history,
      }
      return {
        versionId: fixedVersion.snapshot.versionId,
        approvalId: approval.approval.approvalId,
        filename: getReviewSummaryFilename(approval.approval),
        report: createReviewSummaryReport(approval.approval),
        counters: captureSampleIdentityCounters(counters, state),
      }
    }

    const initialCounters = createSampleIdentityCounters()
    const first = runSampleCycle(
      initialCounters,
      'Sample Reviewer',
      '2027-01-01T10:00:00.000Z',
    )
    expect(first.versionId).toBe('campaign-sample-v2')
    expect(first.approvalId).toBe('campaign-sample-approval-1')
    expect(first.filename).toBe(
      'campaignguard-review-summary-campaign-sample-campaign-sample-v2-campaign-sample-approval-1.json',
    )
    expect(first.counters).toEqual({
      nextVersionNumber: 3,
      nextApprovalNumber: 2,
    })

    const second = runSampleCycle(
      first.counters,
      'Sample Reviewer',
      '2027-01-01T11:00:00.000Z',
    )
    expect(second.versionId).toBe('campaign-sample-v4')
    expect(second.approvalId).toBe('campaign-sample-approval-2')
    expect(second.filename).toBe(
      'campaignguard-review-summary-campaign-sample-campaign-sample-v4-campaign-sample-approval-2.json',
    )
    expect(second.versionId).not.toBe(first.versionId)
    expect(second.approvalId).not.toBe(first.approvalId)
    expect(second.filename).not.toBe(first.filename)
    expect(second.report.versionId).toBe(second.versionId)
    expect(second.report.approvalId).toBe(second.approvalId)
    expect(second.counters).toEqual({
      nextVersionNumber: 5,
      nextApprovalNumber: 3,
    })
    const freshSeed = createSampleHistorySeeds(second.counters)
    expect(freshSeed.reviewHistory).toEqual({
      nextVersionNumber: 5,
      versions: [],
    })
    expect(freshSeed.approvalHistory).toEqual({
      nextApprovalNumber: 3,
      approvals: [],
    })
  })
})
