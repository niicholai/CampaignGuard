import { describe, expect, it } from 'vitest'
import Papa from 'papaparse'
import { analyzeCsv } from '../src/pipeline.js'
import {
  revalidateAudienceCorrections,
} from '../src/corrections.js'
import { parseSuppressionList } from '../src/suppression.js'
import {
  createDuplicateDecision,
  getDuplicateGroups,
  reviewDuplicateDecisions,
} from '../src/duplicate-review.js'
import { reconcileRecords } from '../src/reconciliation.js'
import {
  serializeEligibleCsv,
  serializeValidationReport,
} from '../src/export.js'
import { filterFlaggedRecords } from '../src/filters.js'
import { ALL_SOURCES, filterCampaignContacts } from '../src/campaign.js'

const BASE_CSV =
  'email,first_name,marketing_consent,loan_interest,source,contact_id\n' +
  'dup@example.test,Ada,yes,bridge,event,ID-1\n' +
  'DUP@example.test,Ben,yes,rental,referral,ID-1\n' +
  'split@example.test,Cara,yes,bridge,event,ID-2\n' +
  'split@example.test,Dan,yes,rental,referral,ID-3\n' +
  'consent@example.test,Eva,yes,bridge,event,ID-4\n' +
  'consent@example.test,Frank,no,rental,referral,ID-4\n' +
  'suppressed@example.test,Gina,yes,bridge,event,ID-5\n' +
  'SUPPRESSED@example.test,Hugo,yes,rental,referral,ID-6\n' +
  'invalid@example.test,,yes,bridge,event,ID-7\n' +
  'invalid@example.test,Ivan,yes,rental,referral,ID-7\n'

const IMPORT_ID = 'import-1'
const NO_SUPPRESSION = 'none'

function preDecisionAudience() {
  const base = analyzeCsv(BASE_CSV)
  expect(base.ok).toBe(true)
  const suppression = parseSuppressionList(
    'contact_id,reason\nID-6,Opt out\n',
  )
  const suppressed = revalidateAudienceCorrections(base, {}, suppression)
  return { base, suppressed: suppressed.analysis }
}

function exportRows(records) {
  return Papa.parse(serializeEligibleCsv(records), {
    header: false,
    skipEmptyLines: true,
  }).data
}

describe('Duplicate-group review', () => {
  it('shows groups with retain availability and reasons', () => {
    const { suppressed } = preDecisionAudience()
    const groups = getDuplicateGroups(suppressed.records)
    expect(groups.map((group) => group.normalizedEmail)).toEqual([
      'dup@example.test',
      'split@example.test',
      'consent@example.test',
      'suppressed@example.test',
      'invalid@example.test',
    ])

    const byEmail = new Map(groups.map((group) => [group.normalizedEmail, group]))
    expect(byEmail.get('dup@example.test').candidates).toEqual([
      { number: 1, allowed: true, reasons: [] },
      { number: 2, allowed: true, reasons: [] },
    ])

    expect(byEmail.get('split@example.test').candidates[0]).toMatchObject({
      number: 3,
      allowed: false,
    })
    expect(byEmail.get('split@example.test').candidates[0].reasons).toContain(
      'Group has multiple distinct contact IDs.',
    )

    expect(byEmail.get('consent@example.test').candidates[0]).toMatchObject({
      number: 5,
      allowed: false,
    })
    expect(byEmail.get('consent@example.test').candidates[0].reasons).toContain(
      'All group members must have confirmed consent.',
    )

    expect(byEmail.get('suppressed@example.test').candidates[0]).toMatchObject({
      number: 7,
      allowed: false,
    })
    expect(
      byEmail.get('suppressed@example.test').candidates[0].reasons,
    ).toContain('No group member may be suppressed.')

    const invalidCandidates = byEmail.get('invalid@example.test').candidates
    expect(invalidCandidates[0].allowed).toBe(false)
    expect(invalidCandidates[0].reasons.join(' ')).toContain(
      'Missing first name',
    )
    expect(invalidCandidates[1]).toEqual({
      number: 10,
      allowed: true,
      reasons: [],
    })
  })

  it('retaining one record exports exactly that row and records exclusion evidence on other members', () => {
    const { suppressed } = preDecisionAudience()
    const group = getDuplicateGroups(suppressed.records).find(
      (item) => item.normalizedEmail === 'dup@example.test',
    )
    const created = createDuplicateDecision(group, {
      importId: IMPORT_ID,
      suppressionVersion: NO_SUPPRESSION,
      action: 'retain',
      retainedRecordNumber: 1,
    })
    expect(created.ok).toBe(true)

    const reviewed = reviewDuplicateDecisions(
      suppressed,
      { 'dup@example.test': created.decision },
      { importId: IMPORT_ID, suppressionVersion: NO_SUPPRESSION },
    )
    expect(reviewed.invalidated).toEqual([])
    const [retained, excluded] = reviewed.analysis.records
    expect(retained).toMatchObject({ number: 1, eligible: true, issues: [] })
    expect(excluded).toMatchObject({
      number: 2,
      eligible: false,
      issues: ['Duplicate email', 'Excluded by duplicate review'],
    })
    expect(reviewed.analysis.metrics).toMatchObject({
      total: 10,
      eligible: 1,
      flagged: 9,
    })

    expect(exportRows(reviewed.analysis.records)).toEqual([
      ['email', 'first_name', 'marketing_consent', 'loan_interest'],
      ['dup@example.test', 'Ada', 'yes', 'bridge'],
    ])
    const segment = filterCampaignContacts(
      reviewed.analysis.records,
      'bridge',
      ALL_SOURCES,
    )
    expect(segment.map((record) => record.number)).toEqual([1])
    expect(exportRows(segment)).toHaveLength(2)

    const report = Papa.parse(
      serializeValidationReport(
        filterFlaggedRecords(reviewed.analysis.records, 'all'),
      ),
      { header: false, skipEmptyLines: true },
    ).data
    const excludedRow = report.find((row) => row[0] === '2')
    expect(excludedRow[2]).toBe(
      'Duplicate email | Excluded by duplicate review',
    )
    expect(report.find((row) => row[0] === '1')).toBeUndefined()

    const dispositions = reconcileRecords(reviewed.analysis.records).totals
    expect(dispositions.excluded_by_duplicate_review).toBe(1)
    expect(dispositions.eligible).toBe(1)
  })

  it('exclude group exports none and undo restores the default duplicate exclusion', () => {
    const { suppressed } = preDecisionAudience()
    const group = getDuplicateGroups(suppressed.records).find(
      (item) => item.normalizedEmail === 'dup@example.test',
    )
    const created = createDuplicateDecision(group, {
      importId: IMPORT_ID,
      suppressionVersion: NO_SUPPRESSION,
      action: 'exclude',
    })
    expect(created.ok).toBe(true)

    const excluded = reviewDuplicateDecisions(
      suppressed,
      { 'dup@example.test': created.decision },
      { importId: IMPORT_ID, suppressionVersion: NO_SUPPRESSION },
    )
    expect(excluded.analysis.records[0].issues).toEqual([
      'Duplicate email',
      'Excluded by duplicate review',
    ])
    expect(excluded.analysis.records[1].issues).toEqual([
      'Duplicate email',
      'Excluded by duplicate review',
    ])
    expect(excluded.analysis.metrics.eligible).toBe(0)
    expect(exportRows(excluded.analysis.records)).toHaveLength(1)

    const undone = reviewDuplicateDecisions(
      suppressed,
      {},
      { importId: IMPORT_ID, suppressionVersion: NO_SUPPRESSION },
    )
    expect(undone.analysis.records[0].issues).toEqual(['Duplicate email'])
    expect(undone.analysis.records[1].issues).toEqual(['Duplicate email'])
    expect(
      undone.analysis.records.every((record) =>
        !record.issues.includes('Excluded by duplicate review'),
      ),
    ).toBe(true)
    expect(undone.analysis.metrics.eligible).toBe(0)
    expect(exportRows(undone.analysis.records)).toHaveLength(1)
  })

  it('rejects retain decisions that would bypass consent, suppression, IDs, or required data', () => {
    const { suppressed } = preDecisionAudience()
    const groups = getDuplicateGroups(suppressed.records)
    const byEmail = new Map(groups.map((group) => [group.normalizedEmail, group]))

    for (const [email, recordNumber] of [
      ['split@example.test', 3],
      ['consent@example.test', 5],
      ['suppressed@example.test', 7],
      ['invalid@example.test', 9],
    ]) {
      const group = byEmail.get(email)
      const created = createDuplicateDecision(group, {
        importId: IMPORT_ID,
        suppressionVersion: NO_SUPPRESSION,
        action: 'retain',
        retainedRecordNumber: recordNumber,
      })
      expect(created.ok).toBe(false)
      expect(created.error.code).toBe('RETAIN_NOT_ALLOWED')

      const forcedDecision = {
        normalizedEmail: email,
        importId: IMPORT_ID,
        suppressionVersion: NO_SUPPRESSION,
        memberNumbers: group.members.map((member) => member.number),
        fingerprint: group.fingerprint,
        action: 'retain',
        retainedRecordNumber: recordNumber,
      }
      const reviewed = reviewDuplicateDecisions(
        suppressed,
        { [email]: forcedDecision },
        { importId: IMPORT_ID, suppressionVersion: NO_SUPPRESSION },
      )
      expect(reviewed.activeDecisions).toEqual({})
      expect(reviewed.invalidated).toHaveLength(1)
      expect(
        reviewed.analysis.records.every(
          (record) =>
            record.eligible === false &&
            !record.issues.includes('Excluded by duplicate review'),
        ),
      ).toBe(true)
    }
  })

  it('invalidates decisions when a group changes or suppression is replaced, leaving unrelated groups intact', () => {
    const { base } = preDecisionAudience()
    const initial = revalidateAudienceCorrections(base, {}, null).analysis
    const groups = getDuplicateGroups(initial.records)
    const byEmail = new Map(groups.map((group) => [group.normalizedEmail, group]))
    const retainGroup1 = createDuplicateDecision(
      byEmail.get('dup@example.test'),
      {
        importId: IMPORT_ID,
        suppressionVersion: NO_SUPPRESSION,
        action: 'retain',
        retainedRecordNumber: 1,
      },
    ).decision
    const excludeGroup2 = createDuplicateDecision(
      byEmail.get('split@example.test'),
      {
        importId: IMPORT_ID,
        suppressionVersion: NO_SUPPRESSION,
        action: 'exclude',
      },
    ).decision
    const decisions = {
      'dup@example.test': retainGroup1,
      'split@example.test': excludeGroup2,
    }

    const corrected = revalidateAudienceCorrections(
      base,
      { '3': { first_name: 'Cara Updated' } },
      null,
    ).analysis
    const afterCorrection = reviewDuplicateDecisions(corrected, decisions, {
      importId: IMPORT_ID,
      suppressionVersion: NO_SUPPRESSION,
    })
    expect(Object.keys(afterCorrection.activeDecisions)).toEqual([
      'dup@example.test',
    ])
    expect(afterCorrection.invalidated).toEqual([
      expect.objectContaining({ normalizedEmail: 'split@example.test' }),
    ])
    expect(afterCorrection.analysis.records[0].eligible).toBe(true)
    expect(afterCorrection.analysis.records[2].issues).toEqual([
      'Duplicate email',
    ])

    const afterSuppressionReplacement = reviewDuplicateDecisions(
      corrected,
      decisions,
      { importId: IMPORT_ID, suppressionVersion: 'v2' },
    )
    expect(afterSuppressionReplacement.activeDecisions).toEqual({})
    expect(afterSuppressionReplacement.invalidated).toHaveLength(2)
    expect(afterSuppressionReplacement.analysis.records[0].eligible).toBe(false)
  })
})
