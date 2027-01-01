import { describe, expect, it } from 'vitest'
import {
  DEFAULT_REQUIRE_SUPPRESSION_LIST,
  GATE_CHECK_STATUSES,
  GATE_RULE_IDS,
  evaluatePreflightGates,
} from '../src/preflight-gates.js'

function analysis(total = 10, eligible = 4) {
  return { metrics: { total, eligible } }
}

function suppressionList(rows = 1, version = 1) {
  return {
    version,
    rows: Array.from({ length: rows }, (_, index) => ({ number: index + 1 })),
  }
}

function suppressionSummary(conflictSourceRowCount = 0, matches = []) {
  return { conflictSourceRowCount, matches }
}

function checkStatus(result, id) {
  return result.checks.find((check) => check.id === id)?.status
}

function checkMessage(result, id) {
  return result.checks.find((check) => check.id === id)?.message ?? ''
}

describe('Audience and suppression preflight gates', () => {
  it('defaults the suppression-list requirement off', () => {
    expect(DEFAULT_REQUIRE_SUPPRESSION_LIST).toBe(false)
  })

  it('reports Not checked and Not applicable without a current evaluated audience', () => {
    const historicalEvidence = {
      versionId: 'campaign-1-v2',
      total: 100,
      eligible: 80,
      excluded: 20,
      suppression: { state: 'active', version: 1 },
    }
    const result = evaluatePreflightGates({
      currentAnalysis: null,
      activeSuppressionList: null,
      activeSuppressionSummary: null,
      requireSuppressionList: false,
      historicalEvidence,
    })

    expect(checkStatus(result, GATE_RULE_IDS.AUDIENCE_ELIGIBLE)).toBe(
      GATE_CHECK_STATUSES.NOT_CHECKED,
    )
    expect(checkMessage(result, GATE_RULE_IDS.AUDIENCE_ELIGIBLE)).toContain(
      'No current evaluated audience',
    )
    expect(checkStatus(result, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toBe(
      GATE_CHECK_STATUSES.NOT_CHECKED,
    )
    expect(
      checkStatus(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toBe(GATE_CHECK_STATUSES.NOT_APPLICABLE)
    expect(result.findings).toEqual([])
    expect(result.summary).toEqual({
      findingCount: 0,
      passedChecks: 0,
      failedChecks: 0,
      notCheckedChecks: 2,
      notApplicableChecks: 1,
      complete: false,
      ok: false,
      blocked: false,
    })
    expect(result.historicalEvidence).toEqual(historicalEvidence)
  })

  it('blocks a current audience with zero eligible contacts and reports no-list conflicts as Not checked', () => {
    const result = evaluatePreflightGates({
      currentAnalysis: analysis(5, 0),
      activeSuppressionList: null,
      activeSuppressionSummary: null,
      requireSuppressionList: false,
    })

    expect(checkStatus(result, GATE_RULE_IDS.AUDIENCE_ELIGIBLE)).toBe(
      GATE_CHECK_STATUSES.FAILED,
    )
    expect(result.findings).toHaveLength(1)
    expect(result.findings[0]).toMatchObject({
      ruleId: GATE_RULE_IDS.AUDIENCE_ELIGIBLE,
      severity: 'blocking',
      location: 'Current audience',
      status: GATE_CHECK_STATUSES.FAILED,
    })
    expect(result.findings[0].evidence).toBe('0 eligible of 5 accepted')
    expect(result.findings[0].fix).toContain('eligible')
    expect(checkStatus(result, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toBe(
      GATE_CHECK_STATUSES.NOT_APPLICABLE,
    )
    expect(checkMessage(result, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toContain(
      'Require suppression list is off',
    )
    expect(
      checkStatus(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toBe(GATE_CHECK_STATUSES.NOT_APPLICABLE)
    expect(result.summary).toMatchObject({
      findingCount: 1,
      failedChecks: 1,
      notCheckedChecks: 0,
      notApplicableChecks: 2,
      blocked: true,
    })
  })

  it('passes applicable gates when optional suppression is off and no list is applied', () => {
    const result = evaluatePreflightGates({
      currentAnalysis: analysis(10, 4),
      activeSuppressionList: null,
      activeSuppressionSummary: null,
      requireSuppressionList: false,
    })

    expect(checkStatus(result, GATE_RULE_IDS.AUDIENCE_ELIGIBLE)).toBe(
      GATE_CHECK_STATUSES.PASSED,
    )
    expect(checkStatus(result, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toBe(
      GATE_CHECK_STATUSES.NOT_APPLICABLE,
    )
    expect(
      checkStatus(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toBe(GATE_CHECK_STATUSES.NOT_APPLICABLE)
    expect(result.findings).toEqual([])
    expect(result.summary).toEqual({
      findingCount: 0,
      passedChecks: 1,
      failedChecks: 0,
      notCheckedChecks: 0,
      notApplicableChecks: 2,
      complete: true,
      ok: true,
      blocked: false,
    })
  })

  it('blocks an unresolved suppression conflict and names the conflicting source rows', () => {
    const result = evaluatePreflightGates({
      currentAnalysis: analysis(10, 5),
      activeSuppressionList: suppressionList(2, 3),
      activeSuppressionSummary: suppressionSummary(1, [
        { number: 1, status: 'matched' },
        { number: 2, status: 'conflict', conflict: true },
      ]),
      requireSuppressionList: true,
    })

    expect(checkStatus(result, GATE_RULE_IDS.AUDIENCE_ELIGIBLE)).toBe(
      GATE_CHECK_STATUSES.PASSED,
    )
    expect(checkStatus(result, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toBe(
      GATE_CHECK_STATUSES.FAILED,
    )
    expect(
      checkStatus(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toBe(GATE_CHECK_STATUSES.PASSED)
    expect(result.findings).toHaveLength(1)
    expect(result.findings[0]).toMatchObject({
      ruleId: GATE_RULE_IDS.SUPPRESSION_CONFLICT,
      location: 'suppression list v3 (active)',
    })
    expect(result.findings[0].evidence).toContain('2')
    expect(result.findings[0].fix).toContain('source rows 2')
    expect(result.findings[0].fix).toContain('reapply')
    expect(result.summary.blocked).toBe(true)
  })

  it('fails the requirement when a required suppression list is missing', () => {
    const result = evaluatePreflightGates({
      currentAnalysis: analysis(10, 4),
      activeSuppressionList: null,
      activeSuppressionSummary: null,
      requireSuppressionList: true,
    })

    expect(
      checkStatus(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toBe(GATE_CHECK_STATUSES.FAILED)
    expect(result.findings).toHaveLength(1)
    expect(result.findings[0]).toMatchObject({
      ruleId: GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED,
      location: 'Campaign suppression policy',
      evidence: 'No active suppression list',
    })
    expect(result.findings[0].fix).toContain('header-only')
    expect(result.findings[0].fix).toContain('turn off')
    expect(checkStatus(result, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toBe(
      GATE_CHECK_STATUSES.NOT_CHECKED,
    )
    expect(result.summary.blocked).toBe(true)
  })

  it('keeps a required list pending when the current suppression evaluation is missing', () => {
    const emptyList = evaluatePreflightGates({
      currentAnalysis: analysis(10, 4),
      activeSuppressionList: suppressionList(0, 2),
      activeSuppressionSummary: null,
      requireSuppressionList: true,
    })
    expect(
      checkStatus(emptyList, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toBe(GATE_CHECK_STATUSES.NOT_CHECKED)
    expect(
      checkMessage(emptyList, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toContain(
      'Applied empty suppression list v2 is applied but awaiting current evaluation results',
    )
    expect(checkStatus(emptyList, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toBe(
      GATE_CHECK_STATUSES.NOT_CHECKED,
    )
    expect(emptyList.findings).toEqual([])

    const nonemptyList = evaluatePreflightGates({
      currentAnalysis: analysis(10, 4),
      activeSuppressionList: suppressionList(2, 3),
      activeSuppressionSummary: null,
      requireSuppressionList: true,
    })
    expect(
      checkStatus(nonemptyList, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toBe(GATE_CHECK_STATUSES.NOT_CHECKED)
    expect(
      checkMessage(nonemptyList, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toContain(
      'Suppression list v3 is applied but awaiting current evaluation results',
    )
    expect(checkStatus(nonemptyList, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toBe(
      GATE_CHECK_STATUSES.NOT_CHECKED,
    )
    expect(nonemptyList.findings).toEqual([])
  })

  it('shows affected gates Not checked while an audience replacement is pending', () => {
    const result = evaluatePreflightGates({
      currentAnalysis: analysis(10, 4),
      activeSuppressionList: suppressionList(2, 3),
      activeSuppressionSummary: suppressionSummary(0, []),
      requireSuppressionList: true,
      audienceReplacementPending: true,
    })

    expect(checkStatus(result, GATE_RULE_IDS.AUDIENCE_ELIGIBLE)).toBe(
      GATE_CHECK_STATUSES.NOT_CHECKED,
    )
    expect(checkMessage(result, GATE_RULE_IDS.AUDIENCE_ELIGIBLE)).toContain(
      'An audience replacement is pending',
    )
    expect(checkStatus(result, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toBe(
      GATE_CHECK_STATUSES.NOT_CHECKED,
    )
    expect(
      checkStatus(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toBe(GATE_CHECK_STATUSES.NOT_CHECKED)
    expect(
      checkMessage(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toContain('pending audience replacement')
    expect(result.findings).toEqual([])
    expect(result.summary).toMatchObject({
      findingCount: 0,
      failedChecks: 0,
      notCheckedChecks: 3,
      ok: false,
      blocked: false,
    })
  })

  it('shows affected gates Not checked while a suppression replacement is pending', () => {
    const result = evaluatePreflightGates({
      currentAnalysis: analysis(10, 4),
      activeSuppressionList: suppressionList(2, 3),
      activeSuppressionSummary: suppressionSummary(0, []),
      requireSuppressionList: true,
      suppressionReplacementPending: true,
    })

    expect(checkStatus(result, GATE_RULE_IDS.AUDIENCE_ELIGIBLE)).toBe(
      GATE_CHECK_STATUSES.NOT_CHECKED,
    )
    expect(checkMessage(result, GATE_RULE_IDS.AUDIENCE_ELIGIBLE)).toContain(
      'A suppression list replacement is pending',
    )
    expect(checkStatus(result, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toBe(
      GATE_CHECK_STATUSES.NOT_CHECKED,
    )
    expect(
      checkStatus(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toBe(GATE_CHECK_STATUSES.NOT_CHECKED)
    expect(
      checkMessage(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toContain('pending suppression list replacement')
    expect(result.findings).toEqual([])
    expect(result.summary.notCheckedChecks).toBe(3)

    const resolved = evaluatePreflightGates({
      currentAnalysis: analysis(10, 4),
      activeSuppressionList: suppressionList(2, 3),
      activeSuppressionSummary: suppressionSummary(0, []),
      requireSuppressionList: true,
      suppressionReplacementPending: false,
    })
    expect(resolved.summary).toMatchObject({
      passedChecks: 3,
      notCheckedChecks: 0,
      complete: true,
      ok: true,
    })
  })

  it('keeps the missing-list finding while a replacement is pending', () => {
    const result = evaluatePreflightGates({
      currentAnalysis: analysis(10, 4),
      activeSuppressionList: null,
      activeSuppressionSummary: null,
      requireSuppressionList: true,
      audienceReplacementPending: true,
    })
    expect(
      checkStatus(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toBe(GATE_CHECK_STATUSES.FAILED)
    expect(result.findings.map((finding) => finding.ruleId)).toEqual([
      GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED,
    ])
    expect(checkStatus(result, GATE_RULE_IDS.AUDIENCE_ELIGIBLE)).toBe(
      GATE_CHECK_STATUSES.NOT_CHECKED,
    )
    expect(result.summary.blocked).toBe(true)
  })

  it('passes an applied empty list when evaluated against a current audience', () => {
    const result = evaluatePreflightGates({
      currentAnalysis: analysis(10, 4),
      activeSuppressionList: suppressionList(0, 2),
      activeSuppressionSummary: suppressionSummary(0, []),
      requireSuppressionList: true,
    })

    expect(checkStatus(result, GATE_RULE_IDS.AUDIENCE_ELIGIBLE)).toBe(
      GATE_CHECK_STATUSES.PASSED,
    )
    expect(checkStatus(result, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toBe(
      GATE_CHECK_STATUSES.PASSED,
    )
    expect(
      checkStatus(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toBe(GATE_CHECK_STATUSES.PASSED)
    expect(checkMessage(result, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toContain(
      'Applied empty suppression list v2 has no conflicts',
    )
    expect(
      checkMessage(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toContain('Applied empty suppression list v2 satisfies the requirement')
    expect(result.findings).toEqual([])
    expect(result.summary).toEqual({
      findingCount: 0,
      passedChecks: 3,
      failedChecks: 0,
      notCheckedChecks: 0,
      notApplicableChecks: 0,
      complete: true,
      ok: true,
      blocked: false,
    })
  })

  it('reports an applied empty list without a current audience as awaiting reevaluation', () => {
    const result = evaluatePreflightGates({
      currentAnalysis: null,
      activeSuppressionList: suppressionList(0, 2),
      activeSuppressionSummary: null,
      requireSuppressionList: true,
    })

    expect(
      checkStatus(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toBe(GATE_CHECK_STATUSES.NOT_CHECKED)
    expect(
      checkMessage(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toContain('Applied empty suppression list v2 is awaiting reevaluation')
    expect(checkStatus(result, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toBe(
      GATE_CHECK_STATUSES.NOT_CHECKED,
    )
    expect(result.findings).toEqual([])
    expect(result.summary).toMatchObject({
      findingCount: 0,
      notCheckedChecks: 3,
      complete: false,
      ok: false,
    })
  })

  it('keeps gates Not checked with historical evidence after a cancelled or rejected replacement', () => {
    const historicalEvidence = {
      versionId: 'campaign-2-v3',
      total: 10,
      eligible: 4,
      excluded: 6,
      suppression: { state: 'active', version: 2 },
    }
    const result = evaluatePreflightGates({
      currentAnalysis: null,
      activeSuppressionList: suppressionList(3, 4),
      activeSuppressionSummary: suppressionSummary(2, [
        { number: 1, status: 'conflict', conflict: true },
      ]),
      requireSuppressionList: true,
      historicalEvidence,
    })

    expect(checkStatus(result, GATE_RULE_IDS.AUDIENCE_ELIGIBLE)).toBe(
      GATE_CHECK_STATUSES.NOT_CHECKED,
    )
    expect(checkStatus(result, GATE_RULE_IDS.SUPPRESSION_CONFLICT)).toBe(
      GATE_CHECK_STATUSES.NOT_CHECKED,
    )
    expect(
      checkStatus(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toBe(GATE_CHECK_STATUSES.NOT_CHECKED)
    expect(
      checkMessage(result, GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED),
    ).toContain('Suppression list v4 is awaiting reevaluation')
    expect(result.findings).toEqual([])
    expect(result.summary.blocked).toBe(false)
    expect(result.summary.notCheckedChecks).toBe(3)
    expect(result.historicalEvidence).toEqual(historicalEvidence)
  })

  it('recovers gates after a valid import reevaluates the campaign audience', () => {
    const activeSuppressionList = suppressionList(2, 3)
    const beforeImport = evaluatePreflightGates({
      currentAnalysis: null,
      activeSuppressionList,
      activeSuppressionSummary: null,
      requireSuppressionList: true,
    })
    expect(beforeImport.findings).toEqual([])
    expect(beforeImport.summary.notCheckedChecks).toBe(3)

    const afterValidImport = evaluatePreflightGates({
      currentAnalysis: analysis(10, 6),
      activeSuppressionList,
      activeSuppressionSummary: suppressionSummary(0, [
        { number: 1, status: 'matched' },
      ]),
      requireSuppressionList: true,
    })
    expect(afterValidImport.findings).toEqual([])
    expect(afterValidImport.checks.every((check) => check.status === 'passed')).toBe(
      true,
    )
    expect(afterValidImport.summary).toMatchObject({
      passedChecks: 3,
      failedChecks: 0,
      notCheckedChecks: 0,
      complete: true,
      ok: true,
      blocked: false,
    })
  })

  it('can block both zero eligible contacts and an unresolved suppression conflict together', () => {
    const result = evaluatePreflightGates({
      currentAnalysis: analysis(3, 0),
      activeSuppressionList: suppressionList(1, 1),
      activeSuppressionSummary: suppressionSummary(1, [
        { number: 1, status: 'conflict', conflict: true },
      ]),
      requireSuppressionList: true,
    })
    expect(result.findings.map((finding) => finding.ruleId)).toEqual([
      GATE_RULE_IDS.AUDIENCE_ELIGIBLE,
      GATE_RULE_IDS.SUPPRESSION_CONFLICT,
    ])
    expect(result.summary.failedChecks).toBe(2)
    expect(result.summary.blocked).toBe(true)
  })
})
