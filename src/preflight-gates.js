export const GATE_CHECK_STATUSES = {
  PASSED: 'passed',
  FAILED: 'failed',
  NOT_CHECKED: 'not_checked',
  NOT_APPLICABLE: 'not_applicable',
}

export const GATE_RULE_IDS = {
  AUDIENCE_ELIGIBLE: 'audience-eligible',
  SUPPRESSION_CONFLICT: 'suppression-conflict',
  SUPPRESSION_LIST_REQUIRED: 'suppression-list-required',
}

export const GATE_CHECK_LABELS = {
  'audience-eligible': 'Audience eligibility',
  'suppression-conflict': 'Suppression conflicts',
  'suppression-list-required': 'Suppression list requirement',
}

export const GATE_RULE_LABELS = {
  'audience-eligible': 'Audience has no eligible contacts',
  'suppression-conflict': 'Unresolved suppression conflict',
  'suppression-list-required': 'Suppression list required',
}

export const GATE_SEVERITY_LABELS = {
  blocking: 'Blocking',
}

export const DEFAULT_REQUIRE_SUPPRESSION_LIST = false

function plural(count, singular, pluralForm = `${singular}s`) {
  return count === 1 ? singular : pluralForm
}

function createGateFinding({
  ruleId,
  location,
  evidence,
  message,
  fix,
}) {
  return {
    ruleId,
    ruleLabel: GATE_RULE_LABELS[ruleId],
    checkId: ruleId,
    checkLabel: GATE_CHECK_LABELS[ruleId],
    severity: 'blocking',
    severityLabel: GATE_SEVERITY_LABELS.blocking,
    status: GATE_CHECK_STATUSES.FAILED,
    location,
    evidence,
    message,
    fix,
  }
}

function createGateCheck(id, status, message) {
  return {
    id,
    label: GATE_CHECK_LABELS[id],
    status,
    message,
  }
}

function describeSuppressionList(list) {
  if (!list) return 'no suppression list'
  const version = list.version ?? '?'
  return list.rows?.length === 0
    ? `suppression list v${version} (empty)`
    : `suppression list v${version} (active)`
}

function getConflictSourceRows(summary) {
  return (summary?.matches ?? [])
    .filter(
      (match) =>
        match.conflict || match.ambiguousId || match.status === 'conflict',
    )
    .map((match) => match.number)
    .filter((number) => Number.isFinite(Number(number)))
}

function formatPendingReplacementReason({
  gateLabel,
  audienceReplacementPending,
  suppressionReplacementPending,
}) {
  if (audienceReplacementPending && suppressionReplacementPending) {
    return `An audience replacement and a suppression list replacement are pending; resolve them before evaluating ${gateLabel}.`
  }
  if (audienceReplacementPending) {
    return `An audience replacement is pending; wait for it to finish or cancel it before evaluating ${gateLabel}.`
  }
  return `A suppression list replacement is pending; apply or discard it before evaluating ${gateLabel}.`
}

function formatListEvaluationPendingState(list, version) {
  return list?.rows?.length === 0
    ? `Applied empty suppression list v${version} is applied but awaiting`
    : `Suppression list v${version} is applied but awaiting`
}

export function evaluatePreflightGates(input = {}) {
  const currentAnalysis = input.currentAnalysis ?? null
  const hasCurrentAudience = Boolean(currentAnalysis)
  const total = Number(currentAnalysis?.metrics?.total ?? 0)
  const eligible = Number(currentAnalysis?.metrics?.eligible ?? 0)
  const activeSuppressionList = input.activeSuppressionList ?? null
  const activeSuppressionSummary = input.activeSuppressionSummary ?? null
  const requireSuppressionList = Boolean(input.requireSuppressionList)
  const audienceReplacementPending = Boolean(
    input.audienceReplacementPending,
  )
  const suppressionReplacementPending = Boolean(
    input.suppressionReplacementPending,
  )
  const anyReplacementPending =
    audienceReplacementPending || suppressionReplacementPending
  const historicalEvidence = input.historicalEvidence
    ? { ...input.historicalEvidence }
    : null
  const findings = []
  const checks = []

  if (anyReplacementPending) {
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.AUDIENCE_ELIGIBLE,
        GATE_CHECK_STATUSES.NOT_CHECKED,
        formatPendingReplacementReason({
          gateLabel: 'audience eligibility',
          audienceReplacementPending,
          suppressionReplacementPending,
        }),
      ),
    )
  } else if (!hasCurrentAudience) {
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.AUDIENCE_ELIGIBLE,
        GATE_CHECK_STATUSES.NOT_CHECKED,
        'No current evaluated audience. Import an audience or resolve the failed replacement to evaluate eligibility.',
      ),
    )
  } else if (eligible > 0) {
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.AUDIENCE_ELIGIBLE,
        GATE_CHECK_STATUSES.PASSED,
        `Current audience has ${eligible} eligible ${plural(eligible, 'contact')} of ${total} accepted.`,
      ),
    )
  } else {
    findings.push(
      createGateFinding({
        ruleId: GATE_RULE_IDS.AUDIENCE_ELIGIBLE,
        location: 'Current audience',
        evidence: `${eligible} eligible of ${total} accepted`,
        message: `Current evaluated audience has zero eligible contacts (${eligible} of ${total} accepted).`,
        fix: 'Resolve validation, suppression, or duplicate-review exclusions until at least one contact is eligible, or import a corrected audience.',
      }),
    )
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.AUDIENCE_ELIGIBLE,
        GATE_CHECK_STATUSES.FAILED,
        `Current audience has zero eligible contacts (${eligible} of ${total} accepted).`,
      ),
    )
  }

  const suppressionListLabel = describeSuppressionList(activeSuppressionList)
  if (anyReplacementPending) {
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.SUPPRESSION_CONFLICT,
        GATE_CHECK_STATUSES.NOT_CHECKED,
        formatPendingReplacementReason({
          gateLabel: 'suppression conflicts',
          audienceReplacementPending,
          suppressionReplacementPending,
        }),
      ),
    )
  } else if (!hasCurrentAudience) {
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.SUPPRESSION_CONFLICT,
        GATE_CHECK_STATUSES.NOT_CHECKED,
        'No current evaluated audience. Import an audience or resolve the failed replacement to evaluate suppression conflicts.',
      ),
    )
  } else if (!activeSuppressionList) {
    if (!requireSuppressionList) {
      checks.push(
        createGateCheck(
          GATE_RULE_IDS.SUPPRESSION_CONFLICT,
          GATE_CHECK_STATUSES.NOT_APPLICABLE,
          'No suppression list is applied and Require suppression list is off; conflict checks are not applicable.',
        ),
      )
    } else {
      checks.push(
        createGateCheck(
          GATE_RULE_IDS.SUPPRESSION_CONFLICT,
          GATE_CHECK_STATUSES.NOT_CHECKED,
          'No suppression list is applied; conflicts cannot be evaluated.',
        ),
      )
    }
  } else if (!activeSuppressionSummary) {
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.SUPPRESSION_CONFLICT,
        GATE_CHECK_STATUSES.NOT_CHECKED,
        `${suppressionListLabel} results are unavailable for the current audience.`,
      ),
    )
  } else {
    const conflictRows = getConflictSourceRows(activeSuppressionSummary)
    const summaryConflictCount = Number(
      activeSuppressionSummary.conflictSourceRowCount,
    )
    const conflictCount = Number.isFinite(summaryConflictCount)
      ? summaryConflictCount
      : conflictRows.length
    if (conflictCount > 0) {
      const rowEvidence =
        conflictRows.length > 0
          ? `Conflict source ${plural(conflictRows.length, 'row')}: ${conflictRows.join(', ')}`
          : `${conflictCount} conflict source ${plural(conflictCount, 'row')}`
      const rowsForFix =
        conflictRows.length > 0 ? ` (source rows ${conflictRows.join(', ')})` : ''
      findings.push(
        createGateFinding({
          ruleId: GATE_RULE_IDS.SUPPRESSION_CONFLICT,
          location: suppressionListLabel,
          evidence: rowEvidence,
          message: `${suppressionListLabel} has ${conflictCount} unresolved conflict source ${plural(conflictCount, 'row')} against the current audience.`,
          fix: `Resolve conflicting email/contact_id matches in the suppression list${rowsForFix}, then reapply the corrected list.`,
        }),
      )
      checks.push(
        createGateCheck(
          GATE_RULE_IDS.SUPPRESSION_CONFLICT,
          GATE_CHECK_STATUSES.FAILED,
          `${suppressionListLabel} has ${conflictCount} unresolved conflict source ${plural(conflictCount, 'row')} against the current audience.`,
        ),
      )
    } else if (activeSuppressionList.rows?.length === 0) {
      checks.push(
        createGateCheck(
          GATE_RULE_IDS.SUPPRESSION_CONFLICT,
          GATE_CHECK_STATUSES.PASSED,
          `Applied empty suppression list v${activeSuppressionList.version ?? '?'} has no conflicts.`,
        ),
      )
    } else {
      checks.push(
        createGateCheck(
          GATE_RULE_IDS.SUPPRESSION_CONFLICT,
          GATE_CHECK_STATUSES.PASSED,
          `${suppressionListLabel} evaluated against the current audience with no conflicts.`,
        ),
      )
    }
  }

  if (!requireSuppressionList) {
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED,
        GATE_CHECK_STATUSES.NOT_APPLICABLE,
        'Require suppression list is off for this campaign (default policy); no list is required.',
      ),
    )
  } else if (!activeSuppressionList) {
    findings.push(
      createGateFinding({
        ruleId: GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED,
        location: 'Campaign suppression policy',
        evidence: 'No active suppression list',
        message: 'Suppression list is required for this campaign, but none is applied.',
        fix: 'Import and apply a suppression list, or turn off Require suppression list for this campaign. A header-only suppression CSV is a valid applied empty list.',
      }),
    )
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED,
        GATE_CHECK_STATUSES.FAILED,
        'Suppression list is required for this campaign, but none is applied.',
      ),
    )
  } else if (audienceReplacementPending) {
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED,
        GATE_CHECK_STATUSES.NOT_CHECKED,
        `${formatListEvaluationPendingState(activeSuppressionList, activeSuppressionList.version ?? '?')} evaluation against the pending audience replacement.`,
      ),
    )
  } else if (suppressionReplacementPending) {
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED,
        GATE_CHECK_STATUSES.NOT_CHECKED,
        `${formatListEvaluationPendingState(activeSuppressionList, activeSuppressionList.version ?? '?')} resolution of the pending suppression list replacement.`,
      ),
    )
  } else if (!hasCurrentAudience) {
    const listState =
      activeSuppressionList.rows?.length === 0
        ? `Applied empty suppression list v${activeSuppressionList.version ?? '?'}`
        : `Suppression list v${activeSuppressionList.version ?? '?'}`
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED,
        GATE_CHECK_STATUSES.NOT_CHECKED,
        `${listState} is awaiting reevaluation against a current audience.`,
      ),
    )
  } else if (!activeSuppressionSummary) {
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED,
        GATE_CHECK_STATUSES.NOT_CHECKED,
        `${formatListEvaluationPendingState(activeSuppressionList, activeSuppressionList.version ?? '?')} current evaluation results for the current audience.`,
      ),
    )
  } else if (activeSuppressionList.rows?.length === 0) {
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED,
        GATE_CHECK_STATUSES.PASSED,
        `Applied empty suppression list v${activeSuppressionList.version ?? '?'} satisfies the requirement.`,
      ),
    )
  } else {
    checks.push(
      createGateCheck(
        GATE_RULE_IDS.SUPPRESSION_LIST_REQUIRED,
        GATE_CHECK_STATUSES.PASSED,
        `Suppression list v${activeSuppressionList.version ?? '?'} is applied and evaluated against the current audience.`,
      ),
    )
  }

  const passedChecks = checks.filter(
    (check) => check.status === GATE_CHECK_STATUSES.PASSED,
  ).length
  const failedChecks = checks.filter(
    (check) => check.status === GATE_CHECK_STATUSES.FAILED,
  ).length
  const notCheckedChecks = checks.filter(
    (check) => check.status === GATE_CHECK_STATUSES.NOT_CHECKED,
  ).length
  const notApplicableChecks = checks.filter(
    (check) => check.status === GATE_CHECK_STATUSES.NOT_APPLICABLE,
  ).length

  return {
    findings,
    checks,
    summary: {
      findingCount: findings.length,
      passedChecks,
      failedChecks,
      notCheckedChecks,
      notApplicableChecks,
      complete: notCheckedChecks === 0,
      ok: findings.length === 0 && notCheckedChecks === 0,
      blocked: findings.length > 0,
    },
    policy: { requireSuppressionList },
    historicalEvidence,
  }
}
