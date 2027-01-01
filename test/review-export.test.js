import { describe, expect, it } from 'vitest'
import {
  createApprovalHistory,
  recordVersionApproval,
} from '../src/approvals.js'
import {
  REVIEW_SUMMARY_ALLOWLIST,
  REVIEW_SUMMARY_REPORT_TYPE,
  REVIEW_SUMMARY_SCHEMA_VERSION,
  createReviewSummaryReport,
  getReviewSummaryFilename,
  serializeReviewSummaryReport,
} from '../src/review-export.js'
import { createReviewSnapshot } from '../src/review-snapshots.js'

function versionSnapshot(overrides = {}) {
  return createReviewSnapshot({
    campaignId: 'campaign-1',
    versionNumber: 1,
    capturedAt: '2027-01-01T10:00:00.000Z',
    campaign: {
      name: 'Spring Bridge',
      trackingId: 'TRK-001',
    },
    audience: {
      attached: true,
      importMetadata: {
        importId: 'import-3',
        source: 'file',
        fileName: 'source-audience.csv',
        schemaVersion: '1.0',
      },
      revision: 2,
      metrics: { total: 10, eligible: 4, flagged: 6 },
    },
    suppression: { state: 'empty', version: 1 },
    rulesetVersion: 'ruleset-v1',
    content: {
      subject: 'Bridge offer',
      previewText: 'Preview',
      body: 'Apply: https://example.test/private-offer',
      allowedHosts: 'example.test',
      requiredUtmTags: 'utm_source',
      requireSuppressionList: false,
    },
    ...overrides,
  })
}

function approvalFixture(overrides = {}) {
  return {
    approvalId: 'campaign-1-approval-1',
    campaignId: 'campaign-1',
    versionId: 'campaign-1-v1',
    reviewerLabel: '  Avery  ',
    approvedAt: '2027-01-01T13:00:00.000Z',
    simulated: true,
    simulatedLabel: 'Simulated approval',
    audienceCounts: {
      total: 10,
      eligible: 4,
      excluded: 6,
      readiness: 40,
    },
    audienceRevision: 2,
    rulesetVersion: 'ruleset-v1',
    suppression: {
      state: 'empty',
      version: 1,
      rows: [{ email: 'suppressed@example.test', reason: 'Asked twice' }],
      fileName: 'suppression-entries.csv',
    },
    checkOutcomes: [
      {
        id: 'subject-required',
        scope: 'content',
        label: 'Required subject',
        status: 'passed',
        message: 'Checked https://example.test/private-offer for recipient@example.test',
        evidence: 'free-text check evidence SecretName',
      },
      {
        id: 'suppression-conflict',
        scope: 'gate',
        label: 'Suppression conflicts',
        status: 'not_applicable',
        message: 'Suppressed contact suppressed@example.test',
      },
    ],
    records: [
      {
        email: 'recipient@example.test',
        first_name: 'SecretName',
        contact_id: 'CRM-001',
      },
    ],
    sourceFileName: 'source-audience.csv',
    corrections: { '1': { email: 'corrected@example.test' } },
    emailCopy: 'Follow up at recipient@example.test',
    destinationUrls: ['https://example.test/private-offer'],
    notes: 'Free-text notes',
    ...overrides,
  }
}

describe('Privacy-aware review summary export', () => {
  it('exports only explicitly allowlisted fields with simulated and unverified labels', () => {
    const report = createReviewSummaryReport(approvalFixture())

    expect(Object.keys(report)).toEqual([...REVIEW_SUMMARY_ALLOWLIST.topLevel])
    expect(report).toEqual({
      reportType: REVIEW_SUMMARY_REPORT_TYPE,
      schemaVersion: REVIEW_SUMMARY_SCHEMA_VERSION,
      approvalId: 'campaign-1-approval-1',
      campaignId: 'campaign-1',
      versionId: 'campaign-1-v1',
      reviewerLabel: 'Avery',
      reviewerLabelStatus: 'unverified',
      approvedAt: '2027-01-01T13:00:00.000Z',
      simulated: true,
      simulatedLabel: 'Simulated approval',
      audienceCounts: {
        total: 10,
        eligible: 4,
        excluded: 6,
        readiness: 40,
      },
      rulesetVersion: 'ruleset-v1',
      suppression: { state: 'empty', version: 1 },
      checks: [
        { id: 'subject-required', scope: 'content', status: 'passed' },
        {
          id: 'suppression-conflict',
          scope: 'gate',
          status: 'not_applicable',
        },
      ],
    })
    expect(Object.keys(report.audienceCounts)).toEqual([
      ...REVIEW_SUMMARY_ALLOWLIST.audienceCounts,
    ])
    expect(Object.keys(report.suppression)).toEqual([
      ...REVIEW_SUMMARY_ALLOWLIST.suppression,
    ])
    for (const check of report.checks) {
      expect(Object.keys(check)).toEqual([...REVIEW_SUMMARY_ALLOWLIST.check])
    }
  })

  it('excludes recipient rows, filenames, suppression entries, corrections, content, URLs, and free-text evidence', () => {
    const serialized = serializeReviewSummaryReport(approvalFixture())
    const parsed = JSON.parse(serialized)
    expect(parsed.schemaVersion).toBe('1.0')

    for (const forbidden of [
      'recipient@example.test',
      'SecretName',
      'CRM-001',
      'source-audience.csv',
      'suppressed@example.test',
      'Asked twice',
      'suppression-entries.csv',
      'corrected@example.test',
      'private-offer',
      'Follow up at',
      'Free-text notes',
      'free-text check evidence',
      'Required subject',
      'Suppression conflicts',
    ]) {
      expect(serialized).not.toContain(forbidden)
    }
    expect(parsed).not.toHaveProperty('records')
    expect(parsed).not.toHaveProperty('sourceFileName')
    expect(parsed).not.toHaveProperty('corrections')
    expect(parsed).not.toHaveProperty('emailCopy')
    expect(parsed).not.toHaveProperty('destinationUrls')
    expect(parsed.checks[0]).not.toHaveProperty('message')
    expect(parsed.checks[0]).not.toHaveProperty('evidence')
  })

  it('binds each report to immutable version and approval evidence', () => {
    const first = recordVersionApproval(createApprovalHistory(), {
      campaignId: 'campaign-1',
      reviewerLabel: 'Avery',
      approvedAt: '2027-01-01T13:00:00.000Z',
      versionSnapshot: versionSnapshot(),
      checkOutcomes: approvalFixture().checkOutcomes,
    })
    const second = recordVersionApproval(first.history, {
      campaignId: 'campaign-1',
      reviewerLabel: 'Blair',
      approvedAt: '2027-01-01T14:00:00.000Z',
      versionSnapshot: versionSnapshot({
        versionNumber: 2,
        audience: {
          attached: true,
          importMetadata: {
            importId: 'import-3',
            source: 'file',
            fileName: 'source-audience.csv',
            schemaVersion: '1.0',
          },
          revision: 3,
          metrics: { total: 12, eligible: 7, flagged: 5 },
        },
        suppression: { state: 'active', version: 2 },
        rulesetVersion: 'ruleset-v2',
      }),
      checkOutcomes: approvalFixture().checkOutcomes,
    })

    const firstReport = createReviewSummaryReport(first.approval)
    const secondReport = createReviewSummaryReport(second.approval)
    expect(firstReport).toMatchObject({
      approvalId: 'campaign-1-approval-1',
      versionId: 'campaign-1-v1',
      reviewerLabel: 'Avery',
      audienceCounts: { total: 10, eligible: 4, excluded: 6, readiness: 40 },
      rulesetVersion: 'ruleset-v1',
      suppression: { state: 'empty', version: 1 },
    })
    expect(secondReport).toMatchObject({
      approvalId: 'campaign-1-approval-2',
      versionId: 'campaign-1-v2',
      reviewerLabel: 'Blair',
      audienceCounts: { total: 12, eligible: 7, excluded: 5, readiness: 58 },
      rulesetVersion: 'ruleset-v2',
      suppression: { state: 'active', version: 2 },
    })
    expect(firstReport.versionId).toBe('campaign-1-v1')
    expect(firstReport.approvalId).toBe('campaign-1-approval-1')
  })

  it('uses stable IDs in the download filename', () => {
    expect(getReviewSummaryFilename(approvalFixture())).toBe(
      'campaignguard-review-summary-campaign-1-campaign-1-v1-campaign-1-approval-1.json',
    )
    expect(
      getReviewSummaryFilename(
        approvalFixture({
          campaignId: 'campaign/../1',
          versionId: 'v 1',
          approvalId: 'approval:1',
        }),
      ),
    ).toBe(
      'campaignguard-review-summary-campaign____1-v_1-approval_1.json',
    )
    expect(getReviewSummaryFilename(null)).toBeNull()
  })

  it('does not build reports for missing, unapproved, or non-simulated records', () => {
    expect(createReviewSummaryReport(null)).toBeNull()
    expect(serializeReviewSummaryReport(null)).toBeNull()
    expect(createReviewSummaryReport(approvalFixture({ simulated: false }))).toBeNull()
    expect(createReviewSummaryReport(approvalFixture({ approvalId: '' }))).toBeNull()
    expect(createReviewSummaryReport(approvalFixture({ versionId: '  ' }))).toBeNull()
    expect(createReviewSummaryReport(approvalFixture({ reviewerLabel: '' }))).toBeNull()
  })
})
