import { ALL_ISSUES } from './filters.js'
import { ALL_SOURCES } from './campaign.js'
import { createReviewHistory } from './review-snapshots.js'
import { createContentDraft } from './content-preflight.js'
import { createApprovalHistory } from './approvals.js'

export const STANDALONE_CONTEXT_KEY = 'standalone'

export function createAudienceContextState() {
  return {
    currentBaseAnalysis: null,
    currentAnalysis: null,
    activeSuppressionSummary: null,
    statusMessage: 'No dataset loaded.',
    activeSuppressionList: null,
    suppressionVersion: 0,
    audienceRevision: 0,
    reviewHistory: createReviewHistory(),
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
    contentDraft: createContentDraft(),
    contentPreflight: null,
    htmlPreview: '',
    approvalHistory: createApprovalHistory(),
    approvalReviewerLabel: '',
  }
}

export function createContextStore() {
  const contexts = new Map()
  contexts.set(STANDALONE_CONTEXT_KEY, createAudienceContextState())
  return { contexts }
}

export function ensureContext(store, key) {
  if (!store.contexts.has(key)) {
    store.contexts.set(key, createAudienceContextState())
  }
  return store.contexts.get(key)
}

export function getContext(store, key) {
  return store.contexts.get(key) ?? null
}

export function setContext(store, key, state) {
  store.contexts.set(key, state)
  return state
}
