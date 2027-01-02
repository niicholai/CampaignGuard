import { describe, expect, it } from 'vitest'
import {
  STANDALONE_CONTEXT_KEY,
  createAudienceContextState,
  createContextStore,
  ensureContext,
  getContext,
  setContext,
} from '../src/contexts.js'
import { ALL_ISSUES } from '../src/filters.js'
import { ALL_SOURCES } from '../src/campaign.js'

describe('Audience context isolation', () => {
  it('creates a standalone context and independent empty campaign contexts', () => {
    const store = createContextStore()
    expect(Array.from(store.contexts.keys())).toEqual([STANDALONE_CONTEXT_KEY])
    const standalone = getContext(store, STANDALONE_CONTEXT_KEY)
    expect(standalone).toEqual({
      currentBaseAnalysis: null,
      currentAnalysis: null,
      activeSuppressionSummary: null,
      statusMessage: 'No dataset loaded.',
      activeSuppressionList: null,
      suppressionVersion: 0,
      audienceRevision: 0,
      reviewHistory: { nextVersionNumber: 1, versions: [] },
      lastAcceptedAudience: null,
      requireAcquisitionSource: false,
      requireSuppressionList: false,
      sessionMappingPreset: null,
      comparisonBaseline: null,
      corrections: {},
      correctionLog: [],
      duplicateDecisions: {},
      duplicateDecisionNotice: '',
      selectedIssueFilter: ALL_ISSUES,
      searchQuery: '',
      currentPage: 1,
      campaignLoanInterest: '',
      campaignSource: ALL_SOURCES,
      contentDraft: {
        subject: '',
        previewText: '',
        body: '',
        allowedHostsInput: '',
        requiredUtmTagsInput: '',
      },
      contentPreflight: null,
      htmlPreview: '',
      approvalHistory: { nextApprovalNumber: 1, approvals: [] },
      approvalReviewerLabel: '',
    })

    const campaignOne = ensureContext(store, 'campaign-1')
    const campaignTwo = ensureContext(store, 'campaign-2')
    expect(campaignOne).not.toBe(campaignTwo)
    expect(campaignOne).not.toBe(standalone)
    expect(campaignOne.currentAnalysis).toBeNull()
    expect(campaignOne.activeSuppressionList).toBeNull()
  })

  it('keeps policy, overlay, baseline, and selection state isolated by context', () => {
    const store = createContextStore()
    const campaign = ensureContext(store, 'campaign-1')
    campaign.requireAcquisitionSource = true
    campaign.requireSuppressionList = true
    campaign.activeSuppressionList = { version: 1, rows: [] }
    campaign.corrections = { '1': { first_name: 'Ada' } }
    campaign.correctionLog = [
      { recordNumber: 1, field: 'first_name', before: '', after: 'Ada' },
    ]
    campaign.duplicateDecisions = {
      'dup@example.test': { action: 'exclude' },
    }
    campaign.comparisonBaseline = { importRef: { importId: 'campaign-import' } }
    campaign.lastAcceptedAudience = {
      importMetadata: { importId: 'import-1' },
      revision: 2,
      metrics: { total: 3, eligible: 2, flagged: 1 },
    }
    campaign.selectedIssueFilter = 'Duplicate email'
    campaign.searchQuery = 'ada'
    campaign.currentPage = 2
    campaign.campaignLoanInterest = 'bridge'
    campaign.campaignSource = 'event'
    campaign.contentDraft = {
      subject: 'Bridge offer',
      previewText: 'Preview',
      body: 'Body',
      allowedHostsInput: 'example.test',
      requiredUtmTagsInput: 'utm_source',
    }
    campaign.contentPreflight = {
      findings: [{ ruleId: 'subject-required' }],
      checks: [],
      summary: { findingCount: 1 },
    }
    campaign.htmlPreview = '<p>Bridge offer</p>'
    campaign.approvalHistory = {
      nextApprovalNumber: 2,
      approvals: [{ approvalId: 'campaign-1-approval-1', versionId: 'campaign-1-v1' }],
    }
    campaign.approvalReviewerLabel = 'Avery'
    setContext(store, 'campaign-1', campaign)

    const standalone = getContext(store, STANDALONE_CONTEXT_KEY)
    const other = ensureContext(store, 'campaign-2')
    expect(standalone.requireAcquisitionSource).toBe(false)
    expect(standalone.requireSuppressionList).toBe(false)
    expect(standalone.activeSuppressionList).toBeNull()
    expect(standalone.corrections).toEqual({})
    expect(standalone.duplicateDecisions).toEqual({})
    expect(standalone.comparisonBaseline).toBeNull()
    expect(standalone.selectedIssueFilter).toBe(ALL_ISSUES)
    expect(standalone.searchQuery).toBe('')
    expect(standalone.currentPage).toBe(1)
    expect(standalone.reviewHistory).toEqual({ nextVersionNumber: 1, versions: [] })
    expect(standalone.audienceRevision).toBe(0)
    expect(standalone.lastAcceptedAudience).toBeNull()
    expect(other.requireAcquisitionSource).toBe(false)
    expect(other.requireSuppressionList).toBe(false)
    expect(other.audienceRevision).toBe(0)
    expect(other.reviewHistory).toEqual({ nextVersionNumber: 1, versions: [] })
    expect(other.reviewHistory).not.toBe(standalone.reviewHistory)
    expect(other.lastAcceptedAudience).toBeNull()
    expect(other.campaignLoanInterest).toBe('')
    expect(other.campaignSource).toBe(ALL_SOURCES)
    expect(other.contentDraft).toEqual({
      subject: '',
      previewText: '',
      body: '',
      allowedHostsInput: '',
      requiredUtmTagsInput: '',
    })
    expect(other.contentPreflight).toBeNull()
    expect(other.htmlPreview).toBe('')
    expect(other.approvalHistory).toEqual({ nextApprovalNumber: 1, approvals: [] })
    expect(other.approvalReviewerLabel).toBe('')
    expect(getContext(store, 'campaign-1')).toMatchObject({
      requireAcquisitionSource: true,
      requireSuppressionList: true,
      audienceRevision: 0,
      lastAcceptedAudience: {
        importMetadata: { importId: 'import-1' },
        revision: 2,
      },
      selectedIssueFilter: 'Duplicate email',
      searchQuery: 'ada',
      currentPage: 2,
      campaignLoanInterest: 'bridge',
      campaignSource: 'event',
      contentDraft: {
        subject: 'Bridge offer',
        previewText: 'Preview',
        body: 'Body',
        allowedHostsInput: 'example.test',
        requiredUtmTagsInput: 'utm_source',
      },
      contentPreflight: {
        findings: [{ ruleId: 'subject-required' }],
      },
      htmlPreview: '<p>Bridge offer</p>',
      approvalHistory: {
        nextApprovalNumber: 2,
        approvals: [
          { approvalId: 'campaign-1-approval-1', versionId: 'campaign-1-v1' },
        ],
      },
      approvalReviewerLabel: 'Avery',
    })
  })

  it('creates fresh default states for every call', () => {
    const first = createAudienceContextState()
    const second = createAudienceContextState()
    first.corrections['1'] = { email: 'x@example.test' }
    first.correctionLog.push({ recordNumber: 1 })
    first.reviewHistory.versions.push({ versionId: 'campaign-1-v1' })
    first.audienceRevision = 4
    first.lastAcceptedAudience = { revision: 4 }
    first.contentDraft.subject = 'Changed'
    first.contentPreflight = { findings: [] }
    first.htmlPreview = '<p>Changed</p>'
    first.requireSuppressionList = true
    first.approvalHistory.approvals.push({ approvalId: 'campaign-1-approval-1' })
    first.approvalReviewerLabel = 'Avery'
    expect(second.corrections).toEqual({})
    expect(second.correctionLog).toEqual([])
    expect(second.reviewHistory).toEqual({ nextVersionNumber: 1, versions: [] })
    expect(second.audienceRevision).toBe(0)
    expect(second.lastAcceptedAudience).toBeNull()
    expect(second.contentDraft.subject).toBe('')
    expect(second.contentPreflight).toBeNull()
    expect(second.htmlPreview).toBe('')
    expect(second.requireSuppressionList).toBe(false)
    expect(second.approvalHistory).toEqual({ nextApprovalNumber: 1, approvals: [] })
    expect(second.approvalReviewerLabel).toBe('')
  })
})
