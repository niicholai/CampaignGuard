import { describe, expect, it } from 'vitest'
import { analyzeCsv } from '../src/pipeline.js'
import { revalidateAudienceCorrections } from '../src/corrections.js'
import {
  RULE_CATALOG,
  RULE_IDS,
  RULE_STATUSES,
  RULE_STATUS_LABELS,
  evaluateRuleStatuses,
  getEffectiveRuleset,
  getRulesetVersion,
} from '../src/rules.js'
import { ISSUE } from '../src/validation.js'
import {
  createDuplicateDecision,
  getDuplicateGroups,
  reviewDuplicateDecisions,
} from '../src/duplicate-review.js'
import { reconcileRecords } from '../src/reconciliation.js'
import { serializeEligibleCsv } from '../src/export.js'

const SOURCE_FIXTURE =
  'email,first_name,marketing_consent,loan_interest,source,contact_id\n' +
  'ok@example.test,Ada,yes,bridge,event,ID-1\n' +
  'blank@example.test,Ben,yes,bridge,,ID-2\n' +
  'space@example.test,Cara,yes,rental,   ,ID-3\n' +
  'no-consent@example.test,Dan,no,rental,event,ID-4\n'

describe('Versioned rule configuration', () => {
  it('exposes stable rule IDs, catalog metadata, and effective ruleset versions', () => {
    expect(RULE_CATALOG.map((rule) => rule.id)).toEqual([
      RULE_IDS.REQUIRED_EMAIL,
      RULE_IDS.REQUIRED_FIRST_NAME,
      RULE_IDS.MARKETING_CONSENT,
      RULE_IDS.DUPLICATE_EMAIL,
      RULE_IDS.SUPPRESSION_LIST,
      RULE_IDS.ACQUISITION_SOURCE,
    ])
    for (const rule of RULE_CATALOG) {
      expect(rule.description).toBeTruthy()
      expect(rule.severity).toBe('exclusion')
      expect(rule.applicability).toBeTruthy()
      expect(rule.version).toBe(1)
    }
    expect(getRulesetVersion({ requireSource: false })).toBe('ruleset-v1')
    expect(getRulesetVersion({ requireSource: true })).toBe('ruleset-v2')
    expect(getEffectiveRuleset({ requireSource: true })).toMatchObject({
      version: 'ruleset-v2',
      requireSource: true,
    })
    expect(RULE_STATUS_LABELS).toEqual({
      passed: 'Passed',
      failed: 'Failed',
      not_checked: 'Not checked',
      not_applicable: 'Not applicable',
    })
  })

  it('keeps the 1,000-record sample unchanged at 800 eligible when the source rule is off and excludes all rows when on', async () => {
    const { default: sampleCsv } = await import(
      '../examples/campaignguard-synthetic-1000.csv?raw'
    )
    const off = analyzeCsv(sampleCsv, { requireSource: false })
    expect(off.metrics).toEqual({
      total: 1000,
      eligible: 800,
      flagged: 200,
      readiness: 80,
    })
    const offStatuses = evaluateRuleStatuses(off.records, {
      requireSource: false,
      suppressionState: 'none',
    })
    const offByRule = new Map(
      offStatuses.rules.map((rule) => [rule.id, rule]),
    )
    expect(offByRule.get(RULE_IDS.ACQUISITION_SOURCE).status).toBe(
      RULE_STATUSES.NOT_APPLICABLE,
    )
    expect(offByRule.get(RULE_IDS.SUPPRESSION_LIST).status).toBe(
      RULE_STATUSES.NOT_CHECKED,
    )

    const on = analyzeCsv(sampleCsv, { requireSource: true })
    expect(on.metrics).toEqual({
      total: 1000,
      eligible: 0,
      flagged: 1000,
      readiness: 0,
    })
    expect(
      on.records.filter((record) =>
        record.issues.includes(ISSUE.MISSING_ACQUISITION_SOURCE),
      ),
    ).toHaveLength(1000)
    const onStatuses = evaluateRuleStatuses(on.records, {
      requireSource: true,
      suppressionState: 'none',
    })
    const onByRule = new Map(
      onStatuses.rules.map((rule) => [rule.id, rule]),
    )
    expect(onByRule.get(RULE_IDS.ACQUISITION_SOURCE)).toMatchObject({
      status: RULE_STATUSES.FAILED,
      failedCount: 1000,
      passedCount: 0,
    })
    expect(
      onByRule.get(RULE_IDS.SUPPRESSION_LIST).status,
    ).toBe(RULE_STATUSES.NOT_CHECKED)
    expect(serializeEligibleCsv(on.records).trim().split(/\r?\n/)).toEqual([
      'email,first_name,marketing_consent,loan_interest',
    ])
    expect(
      reconcileRecords(on.records).totals.invalid_required_data,
    ).toBe(910)
  })

  it('requires nonblank source on a source-bearing fixture and restores eligibility when toggled back', () => {
    const base = analyzeCsv(SOURCE_FIXTURE)
    expect(base.metrics).toEqual({
      total: 4,
      eligible: 3,
      flagged: 1,
      readiness: 75,
    })

    const on = revalidateAudienceCorrections(base, {}, null, {
      requireSource: true,
    }).analysis
    expect(on.metrics).toEqual({
      total: 4,
      eligible: 1,
      flagged: 3,
      readiness: 25,
    })
    expect(on.records.map((record) => record.issues)).toEqual([
      [],
      [ISSUE.MISSING_ACQUISITION_SOURCE],
      [ISSUE.MISSING_ACQUISITION_SOURCE],
      [ISSUE.CONSENT_NOT_CONFIRMED],
    ])
    expect(reconcileRecords(on.records).totals).toMatchObject({
      eligible: 1,
      consent_not_confirmed: 1,
      invalid_required_data: 2,
    })

    const offAgain = revalidateAudienceCorrections(base, {}, null, {
      requireSource: false,
    }).analysis
    expect(offAgain.metrics).toEqual(base.metrics)
    expect(offAgain.records).toEqual(base.records)
  })

  it('reports Passed, Failed, Not checked, and Not applicable from evaluated outcomes', () => {
    const base = analyzeCsv(SOURCE_FIXTURE)
    const sourceOn = revalidateAudienceCorrections(base, {}, null, {
      requireSource: true,
    }).analysis
    const statuses = evaluateRuleStatuses(sourceOn.records, {
      requireSource: true,
      suppressionState: 'empty',
    })
    const byRule = new Map(statuses.rules.map((rule) => [rule.id, rule]))
    expect(byRule.get(RULE_IDS.REQUIRED_EMAIL)).toMatchObject({
      status: RULE_STATUSES.PASSED,
      passedCount: 4,
      failedCount: 0,
    })
    expect(byRule.get(RULE_IDS.MARKETING_CONSENT)).toMatchObject({
      status: RULE_STATUSES.FAILED,
      passedCount: 3,
      failedCount: 1,
    })
    expect(byRule.get(RULE_IDS.SUPPRESSION_LIST)).toMatchObject({
      status: RULE_STATUSES.PASSED,
      passedCount: 4,
      failedCount: 0,
    })
    expect(byRule.get(RULE_IDS.ACQUISITION_SOURCE)).toMatchObject({
      status: RULE_STATUSES.FAILED,
      passedCount: 2,
      failedCount: 2,
    })

    const sourceOffNone = evaluateRuleStatuses(base.records, {
      requireSource: false,
      suppressionState: 'none',
    })
    const offByRule = new Map(
      sourceOffNone.rules.map((rule) => [rule.id, rule]),
    )
    expect(offByRule.get(RULE_IDS.ACQUISITION_SOURCE).status).toBe(
      RULE_STATUSES.NOT_APPLICABLE,
    )
    expect(offByRule.get(RULE_IDS.SUPPRESSION_LIST).status).toBe(
      RULE_STATUSES.NOT_CHECKED,
    )

    const allPass = analyzeCsv(
      'email,first_name,marketing_consent,loan_interest,source\n' +
        'ok@example.test,Ada,yes,bridge,event\n',
    ).records
    const passed = evaluateRuleStatuses(allPass, {
      requireSource: true,
      suppressionState: 'empty',
    })
    expect(passed.rules.every((rule) => rule.status === 'passed')).toBe(true)

    expect(
      evaluateRuleStatuses(sourceOn.records, {
        requireSource: true,
        suppressionState: 'empty',
      }),
    ).toEqual(statuses)
    expect(
      analyzeCsv(SOURCE_FIXTURE, { requireSource: true }).metrics,
    ).toEqual(
      analyzeCsv(SOURCE_FIXTURE, { requireSource: true }).metrics,
    )
  })

  it('handles header-only imports without rows and keeps suppression states distinct', () => {
    const empty = analyzeCsv(
      'email,first_name,marketing_consent,loan_interest,source\n',
      { requireSource: true },
    )
    expect(empty.ok).toBe(true)
    expect(empty.metrics).toEqual({
      total: 0,
      eligible: 0,
      flagged: 0,
      readiness: 0,
    })
    const statuses = evaluateRuleStatuses(empty.records, {
      requireSource: true,
      suppressionState: 'none',
    })
    const byRule = new Map(statuses.rules.map((rule) => [rule.id, rule]))
    expect(byRule.get(RULE_IDS.ACQUISITION_SOURCE).status).toBe('passed')
    expect(byRule.get(RULE_IDS.SUPPRESSION_LIST).status).toBe('not_checked')
    expect(
      evaluateRuleStatuses(empty.records, {
        requireSource: false,
        suppressionState: 'empty',
      }).rules.find((rule) => rule.id === RULE_IDS.SUPPRESSION_LIST).status,
    ).toBe('passed')
  })

  it('invalidates duplicate decisions when the effective ruleset changes and does not restore stale decisions', () => {
    const base = analyzeCsv(
      'email,first_name,marketing_consent,loan_interest,source,contact_id\n' +
        'dup@example.test,Ada,yes,bridge,event,ID-1\n' +
        'DUP@example.test,Ben,yes,rental,referral,ID-1\n',
    )
    const offAnalysis = revalidateAudienceCorrections(base, {}, null, {
      requireSource: false,
    }).analysis
    const group = getDuplicateGroups(offAnalysis.records)[0]
    const created = createDuplicateDecision(group, {
      importId: 'import-1',
      suppressionVersion: 'none',
      rulesetVersion: 'ruleset-v1',
      action: 'retain',
      retainedRecordNumber: 1,
    })
    expect(created.ok).toBe(true)

    const applied = reviewDuplicateDecisions(
      offAnalysis,
      { 'dup@example.test': created.decision },
      {
        importId: 'import-1',
        suppressionVersion: 'none',
        rulesetVersion: 'ruleset-v1',
      },
    )
    expect(applied.analysis.records[0].eligible).toBe(true)

    const onAnalysis = revalidateAudienceCorrections(base, {}, null, {
      requireSource: true,
    }).analysis
    const changed = reviewDuplicateDecisions(
      onAnalysis,
      applied.activeDecisions,
      {
        importId: 'import-1',
        suppressionVersion: 'none',
        rulesetVersion: 'ruleset-v2',
      },
    )
    expect(changed.activeDecisions).toEqual({})
    expect(changed.invalidated).toHaveLength(1)
    expect(changed.analysis.metrics.eligible).toBe(0)

    const switchedBack = reviewDuplicateDecisions(
      offAnalysis,
      changed.activeDecisions,
      {
        importId: 'import-1',
        suppressionVersion: 'none',
        rulesetVersion: 'ruleset-v1',
      },
    )
    expect(switchedBack.activeDecisions).toEqual({})
    expect(switchedBack.analysis.records[0].eligible).toBe(false)
  })
})
