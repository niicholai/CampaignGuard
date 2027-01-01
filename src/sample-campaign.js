import { analyzeCsv } from './pipeline.js'

export const SAMPLE_CAMPAIGN_NAME = 'CampaignGuard Sample — Bridge Outreach'
export const SAMPLE_TRACKING_ID = 'SAMPLE-BRIDGE'
export const SAMPLE_BLOCKER_TOKEN = '{{first_name}}'
export const SAMPLE_BLOCKER_FIX = '{{first_name|Friend}}'

export const SAMPLE_AUDIENCE_CSV = `email,first_name,marketing_consent,loan_interest,source,contact_id
ava.sample@example.test,Ava,yes,bridge,event,SAMPLE-001
ben.sample@example.test,Ben,yes,bridge,event,SAMPLE-002
cy.sample@example.test,Cy,yes,rental,web,SAMPLE-003
dee.sample@example.test,Dee,yes,bridge,web,SAMPLE-004
eve.sample@example.test,Eve,yes,construction,partner,SAMPLE-005
`

export function createSampleCampaignInput() {
  return {
    name: SAMPLE_CAMPAIGN_NAME,
    ownerLabel: 'Sample guide (synthetic)',
    objective: 'Guided synthetic walkthrough for bridge outreach',
    loanProduct: 'Bridge',
    audienceType: 'Synthetic contacts',
    plannedSendDate: '2027-03-15',
    trackingId: SAMPLE_TRACKING_ID,
    notes: `Guided synthetic sample. Open Campaign preflight to see one intentional blocker: the subject uses ${SAMPLE_BLOCKER_TOKEN} without a fallback. Replace it with ${SAMPLE_BLOCKER_FIX}, rerun preflight checks, then approve this version and download its review summary. Editing the destination URL later creates a new review version that needs fresh approval. Reset demo clears only this sample campaign and its demo state.`,
  }
}

export function createSampleContentDraft() {
  return {
    subject: `Bridge options for ${SAMPLE_BLOCKER_TOKEN}`,
    previewText: 'Synthetic preview for {{first_name|Neighbor}}',
    body: `Hi {{first_name|Neighbor}},\n\nReview synthetic bridge options: https://apply.example.test/bridge?utm_source=email&utm_medium=email&utm_campaign=${SAMPLE_TRACKING_ID}\n\nThis is a synthetic sample campaign.`,
    allowedHostsInput: 'apply.example.test',
    requiredUtmTagsInput: 'utm_source, utm_medium, utm_campaign',
  }
}

export function analyzeSampleAudience() {
  return analyzeCsv(SAMPLE_AUDIENCE_CSV)
}

function positiveCounter(value) {
  const number = Number(value)
  return Number.isFinite(number) && number >= 1 ? Math.trunc(number) : 1
}

export function createSampleIdentityCounters() {
  return { nextVersionNumber: 1, nextApprovalNumber: 1 }
}

export function createSampleHistorySeeds(counters = {}) {
  return {
    reviewHistory: {
      nextVersionNumber: positiveCounter(counters.nextVersionNumber),
      versions: [],
    },
    approvalHistory: {
      nextApprovalNumber: positiveCounter(counters.nextApprovalNumber),
      approvals: [],
    },
  }
}

export function captureSampleIdentityCounters(counters = {}, state = {}) {
  return {
    nextVersionNumber: Math.max(
      positiveCounter(counters.nextVersionNumber),
      positiveCounter(state?.reviewHistory?.nextVersionNumber),
    ),
    nextApprovalNumber: Math.max(
      positiveCounter(counters.nextApprovalNumber),
      positiveCounter(state?.approvalHistory?.nextApprovalNumber),
    ),
  }
}
