import { describe, expect, it } from 'vitest'
import {
  VERSIONED_CAMPAIGN_FIELDS,
  appendReviewSnapshot,
  areReviewSnapshotsEquivalent,
  createAcceptedAudienceEvidence,
  createReviewHistory,
  createReviewSnapshot,
  diffReviewSnapshots,
  formatImportReferenceValue,
  formatMetadataSnapshotValue,
  formatSuppressionSnapshot,
  getCurrentReviewVersion,
  getPendingPolicyChanges,
  getPriorReviewVersions,
  normalizeReviewContent,
} from '../src/review-snapshots.js'

function campaign(overrides = {}) {
  return {
    id: 'campaign-1',
    name: 'Spring Refi',
    ownerLabel: 'Avery',
    objective: 'Promote refinance outreach',
    loanProduct: 'Refinance',
    audienceType: 'Existing customers',
    plannedSendDate: '2027-03-15',
    trackingId: 'TRK-001',
    notes: 'Use plain text only',
    archived: false,
    ...overrides,
  }
}

function audience(overrides = {}) {
  return {
    attached: true,
    importMetadata: {
      importId: 'import-1',
      source: 'file',
      fileName: 'audience.csv',
      schemaVersion: '1.0',
      acceptedAt: '2026-12-30T10:00:00.000Z',
      headers: ['email', 'first_name'],
      mappingApplied: false,
      mapping: null,
      recordCount: 3,
    },
    revision: 1,
    metrics: { total: 3, eligible: 2, flagged: 1, readiness: 67 },
    ...overrides,
  }
}

const suppressionNone = { state: 'none', version: null }

function snapshotOptions(overrides = {}) {
  return {
    campaignId: 'campaign-1',
    capturedAt: '2026-12-31T12:00:00.000Z',
    campaign: campaign(),
    audience: audience(),
    suppression: suppressionNone,
    rulesetVersion: 'ruleset-v1',
    ...overrides,
  }
}

describe('Review snapshots and diffs', () => {
  it('captures only the approved review fields and copied aggregate evidence', () => {
    const sourceCampaign = campaign()
    const sourceAudience = audience()
    const snapshot = createReviewSnapshot({
      ...snapshotOptions(),
      versionNumber: 1,
      campaign: sourceCampaign,
      audience: sourceAudience,
    })

    expect(snapshot.versionId).toBe('campaign-1-v1')
    expect(snapshot.campaignId).toBe('campaign-1')
    expect(snapshot.versionNumber).toBe(1)
    expect(snapshot.capturedAt).toBe('2026-12-31T12:00:00.000Z')
    expect(Object.keys(snapshot.fields).sort()).toEqual(
      [...VERSIONED_CAMPAIGN_FIELDS].sort(),
    )
    expect(snapshot.fields).toEqual({
      name: 'Spring Refi',
      objective: 'Promote refinance outreach',
      loanProduct: 'Refinance',
      audienceType: 'Existing customers',
      plannedSendDate: '2027-03-15',
      trackingId: 'TRK-001',
    })
    expect(snapshot.fields).not.toHaveProperty('ownerLabel')
    expect(snapshot.fields).not.toHaveProperty('notes')
    expect(snapshot.fields).not.toHaveProperty('archived')
    expect(snapshot.audience).toEqual({
      importReference: {
        importId: 'import-1',
        source: 'file',
        fileName: 'audience.csv',
        schemaVersion: '1.0',
      },
      revision: 1,
      total: 3,
      eligible: 2,
      excluded: 1,
    })
    expect(snapshot.suppression).toEqual({ state: 'none', version: null })
    expect(snapshot.rulesetVersion).toBe('ruleset-v1')
    expect(snapshot).not.toHaveProperty('records')
    expect(snapshot.audience).not.toHaveProperty('records')

    sourceCampaign.name = 'Changed after capture'
    sourceCampaign.ownerLabel = 'Changed owner'
    sourceAudience.importMetadata.importId = 'import-99'
    sourceAudience.importMetadata.fileName = 'other.csv'
    sourceAudience.metrics.eligible = 0
    sourceAudience.revision = 9

    expect(snapshot.fields.name).toBe('Spring Refi')
    expect(snapshot.audience.importReference.importId).toBe('import-1')
    expect(snapshot.audience.importReference.fileName).toBe('audience.csv')
    expect(snapshot.audience.eligible).toBe(2)
    expect(snapshot.audience.revision).toBe(1)
    expect(Object.isFrozen(snapshot)).toBe(true)
    expect(Object.isFrozen(snapshot.fields)).toBe(true)
    expect(Object.isFrozen(snapshot.audience)).toBe(true)
  })

  it('keeps raw recipient, suppression, and correction values out of snapshots', () => {
    const snapshot = createReviewSnapshot({
      ...snapshotOptions({
        campaign: {
          ...campaign(),
          name: 'Owner contact owner@example.test',
        },
        audience: {
          ...audience(),
          records: [
            {
              email: 'recipient@example.test',
              first_name: 'SecretName',
              contact_id: 'CRM-001',
            },
          ],
          metrics: { total: 1, eligible: 0, flagged: 1 },
        },
        suppression: {
          state: 'active',
          version: 1,
          rows: [{ email: 'suppressed@example.test', reason: 'Asked twice' }],
          fileName: 'suppression.csv',
        },
        corrections: { '1': { email: 'corrected@example.test' } },
      }),
      versionNumber: 1,
    })

    const serialized = JSON.stringify(snapshot)
    expect(serialized).not.toContain('recipient@example.test')
    expect(serialized).not.toContain('SecretName')
    expect(serialized).not.toContain('CRM-001')
    expect(serialized).not.toContain('suppressed@example.test')
    expect(serialized).not.toContain('Asked twice')
    expect(serialized).not.toContain('corrected@example.test')
    expect(serialized).not.toContain('suppression.csv')
    expect(snapshot.suppression).toEqual({ state: 'active', version: 1 })
  })

  it('keeps copied last-accepted audience evidence separate from live analysis', () => {
    const importMetadata = {
      importId: 'import-7',
      source: 'file',
      fileName: 'accepted.csv',
      schemaVersion: '1.0',
      headers: ['email', 'raw-header'],
      mapping: { email: 'email' },
      recordCount: 5,
    }
    const metrics = { total: 5, eligible: 3, flagged: 2, readiness: 60 }
    const evidence = createAcceptedAudienceEvidence({
      importMetadata,
      revision: 4,
      metrics,
      suppression: { state: 'active', version: 2 },
      rulesetVersion: 'ruleset-v2',
    })

    expect(evidence).toEqual({
      importMetadata: {
        importId: 'import-7',
        source: 'file',
        fileName: 'accepted.csv',
        schemaVersion: '1.0',
      },
      revision: 4,
      metrics: { total: 5, eligible: 3, flagged: 2 },
      suppression: { state: 'active', version: 2 },
      rulesetVersion: 'ruleset-v2',
    })
    expect(JSON.stringify(evidence)).not.toContain('raw-header')
    expect(evidence.importMetadata).not.toHaveProperty('headers')
    expect(evidence.importMetadata).not.toHaveProperty('mapping')
    expect(Object.isFrozen(evidence)).toBe(true)

    importMetadata.importId = 'import-changed'
    importMetadata.fileName = 'changed.csv'
    metrics.eligible = 0
    expect(evidence.importMetadata.importId).toBe('import-7')
    expect(evidence.importMetadata.fileName).toBe('accepted.csv')
    expect(evidence.metrics.eligible).toBe(3)
    expect(evidence.suppression).toEqual({ state: 'active', version: 2 })
    expect(evidence.rulesetVersion).toBe('ruleset-v2')
    expect(createAcceptedAudienceEvidence({ importMetadata: null })).toBeNull()
  })

  it('flags configuration changes as pending when no live analysis exists', () => {
    const lastAcceptedAudience = createAcceptedAudienceEvidence({
      importMetadata: audience().importMetadata,
      revision: 1,
      metrics: { total: 10, eligible: 8, flagged: 2 },
      suppression: { state: 'active', version: 1 },
      rulesetVersion: 'ruleset-v1',
    })

    expect(
      getPendingPolicyChanges({
        lastAcceptedAudience,
        liveAnalysisAvailable: false,
        suppression: { state: 'active', version: 1 },
        rulesetVersion: 'ruleset-v1',
      }),
    ).toEqual([])
    expect(
      getPendingPolicyChanges({
        lastAcceptedAudience,
        liveAnalysisAvailable: true,
        suppression: { state: 'active', version: 2 },
        rulesetVersion: 'ruleset-v2',
      }),
    ).toEqual([])
    expect(
      getPendingPolicyChanges({
        lastAcceptedAudience,
        liveAnalysisAvailable: false,
        suppression: { state: 'active', version: 2 },
        rulesetVersion: 'ruleset-v2',
      }),
    ).toEqual([
      {
        key: 'rulesetVersion',
        label: 'Effective ruleset',
        before: 'ruleset-v1',
        after: 'ruleset-v2',
      },
      {
        key: 'suppression',
        label: 'Suppression list',
        before: 'v1 (active)',
        after: 'v2 (active)',
      },
    ])
    expect(
      getPendingPolicyChanges({
        lastAcceptedAudience: null,
        liveAnalysisAvailable: false,
        suppression: { state: 'none', version: null },
        rulesetVersion: 'ruleset-v1',
      }),
    ).toEqual([])
  })

  it('labels unavailable audience evidence before an audience is attached', () => {
    const snapshot = createReviewSnapshot({
      ...snapshotOptions({
        audience: { attached: false },
        suppression: { state: 'none', version: null },
      }),
      versionNumber: 1,
    })
    expect(snapshot.audience).toEqual({
      importReference: null,
      revision: null,
      total: null,
      eligible: null,
      excluded: null,
    })
    expect(formatImportReferenceValue(snapshot.audience.importReference)).toBe(
      'Not available (no audience attached)',
    )
    expect(formatSuppressionSnapshot(snapshot.suppression)).toBe(
      'No suppression list',
    )

    const attached = createReviewSnapshot({
      ...snapshotOptions(),
      versionNumber: 2,
    })
    expect(diffReviewSnapshots(snapshot, attached)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: 'importReference',
          before: 'Not available (no audience attached)',
          after: 'import-1 · audience.csv · schema 1.0',
        }),
        expect.objectContaining({
          key: 'audienceRevision',
          before: 'Not available',
          after: '1',
        }),
        expect.objectContaining({
          key: 'total',
          before: 'Not available',
          after: '3',
        }),
        expect.objectContaining({
          key: 'eligible',
          before: 'Not available',
          after: '2',
        }),
        expect.objectContaining({
          key: 'excluded',
          before: 'Not available',
          after: '1',
        }),
      ]),
    )
  })

  it('creates stable campaign-scoped version IDs, capture times, and immutable earlier snapshots', () => {
    let history = createReviewHistory()
    const first = appendReviewSnapshot(
      history,
      snapshotOptions({
        campaign: campaign(),
        audience: { attached: false },
        capturedAt: '2026-12-31T12:00:00.000Z',
      }),
    )
    expect(first.appended).toBe(true)
    expect(first.snapshot.versionId).toBe('campaign-1-v1')
    expect(first.snapshot.capturedAt).toBe('2026-12-31T12:00:00.000Z')
    history = first.history

    const second = appendReviewSnapshot(
      history,
      snapshotOptions({
        campaign: campaign({ name: 'Spring Refi Updated' }),
        audience: { attached: false },
        capturedAt: '2026-12-31T13:00:00.000Z',
      }),
    )
    expect(second.appended).toBe(true)
    expect(second.snapshot.versionId).toBe('campaign-1-v2')
    expect(second.snapshot.versionNumber).toBe(2)
    expect(history.versions).toHaveLength(1)
    expect(history.versions[0].fields.name).toBe('Spring Refi')
    expect(second.history.versions).toHaveLength(2)
    expect(second.history.versions[0]).toBe(history.versions[0])
    expect(second.history.versions[0]).toBe(first.snapshot)
    expect(second.history.versions[0].fields.name).toBe('Spring Refi')
    expect(getCurrentReviewVersion(second.history).versionId).toBe(
      'campaign-1-v2',
    )
    expect(getPriorReviewVersions(second.history).map((v) => v.versionId)).toEqual(
      ['campaign-1-v1'],
    )
  })

  it('keeps histories separate for different campaigns', () => {
    const campaignOne = appendReviewSnapshot(
      createReviewHistory(),
      snapshotOptions({ campaignId: 'campaign-1' }),
    )
    const campaignTwo = appendReviewSnapshot(
      createReviewHistory(),
      snapshotOptions({
        campaignId: 'campaign-2',
        campaign: campaign({ id: 'campaign-2', name: 'Rental Push' }),
      }),
    )
    expect(campaignOne.snapshot.versionId).toBe('campaign-1-v1')
    expect(campaignTwo.snapshot.versionId).toBe('campaign-2-v1')
    expect(campaignOne.history.versions).toHaveLength(1)
    expect(campaignTwo.history.versions).toHaveLength(1)
    expect(campaignOne.history.versions[0].fields.name).toBe('Spring Refi')
    expect(campaignTwo.history.versions[0].fields.name).toBe('Rental Push')
  })

  it('does not append redundant snapshots or unversioned metadata changes', () => {
    const first = appendReviewSnapshot(createReviewHistory(), snapshotOptions())
    const unchanged = appendReviewSnapshot(first.history, snapshotOptions())
    expect(unchanged.appended).toBe(false)
    expect(unchanged.history).toBe(first.history)
    expect(unchanged.history.versions).toHaveLength(1)

    const ownerOnly = appendReviewSnapshot(
      first.history,
      snapshotOptions({
        campaign: campaign({
          ownerLabel: 'Different owner',
          notes: 'Different notes',
          archived: true,
        }),
      }),
    )
    expect(ownerOnly.appended).toBe(false)
    expect(ownerOnly.history.versions).toHaveLength(1)
    expect(areReviewSnapshotsEquivalent(first.snapshot, ownerOnly.snapshot)).toBe(
      true,
    )
  })

  it('shows same-count corrections through the effective audience revision and policy references', () => {
    const first = appendReviewSnapshot(createReviewHistory(), snapshotOptions())
    const revisionTwo = appendReviewSnapshot(
      first.history,
      snapshotOptions({
        audience: audience({ revision: 2 }),
        capturedAt: '2026-12-31T12:05:00.000Z',
      }),
    )
    expect(revisionTwo.appended).toBe(true)
    const revisionDiff = diffReviewSnapshots(
      first.snapshot,
      revisionTwo.snapshot,
    )
    expect(revisionDiff).toEqual([
      {
        key: 'audienceRevision',
        label: 'Effective audience revision',
        before: '1',
        after: '2',
      },
    ])

    const suppressionAndRules = appendReviewSnapshot(
      revisionTwo.history,
      snapshotOptions({
        audience: audience({ revision: 3 }),
        suppression: { state: 'active', version: 2 },
        rulesetVersion: 'ruleset-v2',
      }),
    )
    const policyDiff = diffReviewSnapshots(
      revisionTwo.snapshot,
      suppressionAndRules.snapshot,
    )
    expect(policyDiff).toEqual([
      {
        key: 'audienceRevision',
        label: 'Effective audience revision',
        before: '2',
        after: '3',
      },
      {
        key: 'suppression',
        label: 'Suppression list',
        before: 'No suppression list',
        after: 'v2 (active)',
      },
      {
        key: 'rulesetVersion',
        label: 'Effective ruleset',
        before: 'ruleset-v1',
        after: 'ruleset-v2',
      },
    ])
  })

  it('reports metadata, import, and count differences with readable values', () => {
    const first = createReviewSnapshot({
      ...snapshotOptions({ audience: { attached: false } }),
      versionNumber: 1,
    })
    const second = createReviewSnapshot({
      ...snapshotOptions({
        campaign: campaign({
          name: 'Spring Refi v2',
          objective: '   ',
          loanProduct: 'Construction',
          audienceType: 'New prospects',
          plannedSendDate: '2027-04-01',
          trackingId: 'TRK-002',
        }),
        audience: audience({
          revision: 5,
          importMetadata: {
            importId: 'import-2',
            source: 'demo',
            fileName: null,
            schemaVersion: '1.0',
          },
          metrics: { total: 4, eligible: 3, flagged: 1 },
        }),
        suppression: { state: 'empty', version: 1 },
      }),
      versionNumber: 2,
    })

    const differences = diffReviewSnapshots(first, second)
    expect(differences).toEqual(
      expect.arrayContaining([
        {
          key: 'name',
          label: 'Campaign name',
          before: 'Spring Refi',
          after: 'Spring Refi v2',
        },
        {
          key: 'objective',
          label: 'Objective',
          before: 'Promote refinance outreach',
          after: '(not set)',
        },
        {
          key: 'loanProduct',
          label: 'Loan product',
          before: 'Refinance',
          after: 'Construction',
        },
        {
          key: 'audienceType',
          label: 'Audience type',
          before: 'Existing customers',
          after: 'New prospects',
        },
        {
          key: 'plannedSendDate',
          label: 'Planned send date',
          before: '2027-03-15',
          after: '2027-04-01',
        },
        {
          key: 'trackingId',
          label: 'Campaign tracking ID',
          before: 'TRK-001',
          after: 'TRK-002',
        },
        {
          key: 'importReference',
          label: 'Accepted audience import',
          before: 'Not available (no audience attached)',
          after: 'import-2 · demo dataset · schema 1.0',
        },
        {
          key: 'suppression',
          label: 'Suppression list',
          before: 'No suppression list',
          after: 'v1 (empty)',
        },
      ]),
    )
    expect(formatMetadataSnapshotValue('   ')).toBe('(not set)')
    expect(diffReviewSnapshots(second, second)).toEqual([])
  })

  it('versions content and review policy changes while ignoring policy order', () => {
    const content = {
      subject: 'Bridge offer',
      previewText: 'Preview',
      body: 'Apply: https://example.test/apply',
      allowedHosts: 'links.example.test, example.test...',
      requiredUtmTags: 'utm_source, utm_campaign',
      requireSuppressionList: false,
    }
    const first = appendReviewSnapshot(
      createReviewHistory(),
      snapshotOptions({ content, capturedAt: '2027-01-01T10:00:00.000Z' }),
    )
    expect(first.appended).toBe(true)
    expect(first.snapshot.content).toEqual({
      subject: 'Bridge offer',
      previewText: 'Preview',
      body: 'Apply: https://example.test/apply',
      allowedHosts: ['example.test', 'links.example.test'],
      requiredUtmTags: ['utm_campaign', 'utm_source'],
      requireSuppressionList: false,
    })
    expect(Object.isFrozen(first.snapshot.content)).toBe(true)
    expect(Object.isFrozen(first.snapshot.content.allowedHosts)).toBe(true)
    expect(
      normalizeReviewContent({
        subject: 'Bridge offer',
        previewText: 'Preview',
        body: 'Apply: https://example.test/apply',
        allowedHostsInput: 'example.test, links.example.test',
        requiredUtmTagsInput: 'utm_campaign, utm_source',
        requireSuppressionList: false,
      }),
    ).toEqual(first.snapshot.content)

    const reordered = appendReviewSnapshot(
      first.history,
      snapshotOptions({
        content: {
          ...content,
          allowedHosts: 'example.test, links.example.test',
          requiredUtmTags: 'utm_campaign, utm_source',
        },
        capturedAt: '2027-01-01T10:05:00.000Z',
      }),
    )
    expect(reordered.appended).toBe(false)
    expect(reordered.history).toBe(first.history)

    const bodyChanged = appendReviewSnapshot(
      first.history,
      snapshotOptions({
        content: {
          ...content,
          body: 'Apply: https://example.test/new-destination',
        },
        capturedAt: '2027-01-01T10:10:00.000Z',
      }),
    )
    expect(bodyChanged.appended).toBe(true)
    expect(bodyChanged.snapshot.versionId).toBe('campaign-1-v2')
    expect(
      diffReviewSnapshots(first.snapshot, bodyChanged.snapshot),
    ).toContainEqual({
      key: 'contentBody',
      label: 'Plain-text body',
      before: 'Apply: https://example.test/apply',
      after: 'Apply: https://example.test/new-destination',
    })

    const policyChanged = appendReviewSnapshot(
      bodyChanged.history,
      snapshotOptions({
        content: {
          ...content,
          body: 'Apply: https://example.test/new-destination',
          allowedHosts: 'example.test, other.example.test',
          requiredUtmTags: 'utm_source',
          requireSuppressionList: true,
        },
        capturedAt: '2027-01-01T10:15:00.000Z',
      }),
    )
    expect(policyChanged.appended).toBe(true)
    expect(policyChanged.snapshot.versionId).toBe('campaign-1-v3')
    const policyDiff = diffReviewSnapshots(
      bodyChanged.snapshot,
      policyChanged.snapshot,
    )
    expect(policyDiff).toEqual(
      expect.arrayContaining([
        {
          key: 'contentAllowedHosts',
          label: 'Allowed hosts policy',
          before: 'example.test, links.example.test',
          after: 'example.test, other.example.test',
        },
        {
          key: 'contentRequiredUtmTags',
          label: 'Required UTM tags policy',
          before: 'utm_campaign, utm_source',
          after: 'utm_source',
        },
        {
          key: 'contentRequireSuppressionList',
          label: 'Require suppression list',
          before: 'Off',
          after: 'On',
        },
      ]),
    )
  })
})
