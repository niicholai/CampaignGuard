import { ISSUE } from './validation.js'

export const RULE_IDS = {
  REQUIRED_EMAIL: 'required-email',
  REQUIRED_FIRST_NAME: 'required-first-name',
  MARKETING_CONSENT: 'marketing-consent',
  DUPLICATE_EMAIL: 'duplicate-email',
  SUPPRESSION_LIST: 'suppression-list',
  ACQUISITION_SOURCE: 'acquisition-source-required',
}

export const RULESET_VERSIONS = {
  DEFAULT: 'ruleset-v1',
  SOURCE_REQUIRED: 'ruleset-v2',
}

export const RULE_CATALOG = [
  {
    id: RULE_IDS.REQUIRED_EMAIL,
    label: 'Required email',
    description: 'Email must be present and syntactically valid.',
    severity: 'exclusion',
    applicability: 'All accepted audience rows',
    version: 1,
  },
  {
    id: RULE_IDS.REQUIRED_FIRST_NAME,
    label: 'Required first name',
    description: 'First name must be nonblank.',
    severity: 'exclusion',
    applicability: 'All accepted audience rows',
    version: 1,
  },
  {
    id: RULE_IDS.MARKETING_CONSENT,
    label: 'Marketing consent',
    description: 'Marketing consent must be affirmative (yes).',
    severity: 'exclusion',
    applicability: 'All accepted audience rows',
    version: 1,
  },
  {
    id: RULE_IDS.DUPLICATE_EMAIL,
    label: 'Duplicate email',
    description: 'Duplicate normalized email addresses are flagged unless explicitly reviewed.',
    severity: 'exclusion',
    applicability: 'All accepted audience rows',
    version: 1,
  },
  {
    id: RULE_IDS.SUPPRESSION_LIST,
    label: 'Suppression list',
    description: 'Contacts matching the applied suppression list are excluded.',
    severity: 'exclusion',
    applicability: 'When a suppression list is applied',
    version: 1,
  },
  {
    id: RULE_IDS.ACQUISITION_SOURCE,
    label: 'Acquisition source',
    description: 'Acquisition source must be nonblank when Require acquisition source is enabled.',
    severity: 'exclusion',
    applicability: 'When Require acquisition source is enabled',
    version: 1,
  },
]

export const RULE_STATUSES = {
  PASSED: 'passed',
  FAILED: 'failed',
  NOT_CHECKED: 'not_checked',
  NOT_APPLICABLE: 'not_applicable',
}

export const RULE_STATUS_LABELS = {
  passed: 'Passed',
  failed: 'Failed',
  not_checked: 'Not checked',
  not_applicable: 'Not applicable',
}

export function getRulesetVersion(options = {}) {
  return options.requireSource
    ? RULESET_VERSIONS.SOURCE_REQUIRED
    : RULESET_VERSIONS.DEFAULT
}

export function getEffectiveRuleset(options = {}) {
  return {
    version: getRulesetVersion(options),
    requireSource: Boolean(options.requireSource),
    rules: RULE_CATALOG.map((rule) => ({
      id: rule.id,
      version: rule.version,
    })),
  }
}

function buildRuleResult(catalogRule, total, failedCount, status) {
  return {
    ...catalogRule,
    status,
    passedCount: status === RULE_STATUSES.PASSED || status === RULE_STATUSES.FAILED
      ? total - failedCount
      : 0,
    failedCount:
      status === RULE_STATUSES.PASSED || status === RULE_STATUSES.FAILED
        ? failedCount
        : 0,
  }
}

function countRecordsWithAnyIssue(records, issueLabels) {
  return records.filter((record) =>
    issueLabels.some((label) => (record.issues ?? []).includes(label)),
  ).length
}

export function evaluateRuleStatuses(records, options = {}) {
  const requireSource = Boolean(options.requireSource)
  const suppressionState = options.suppressionState ?? 'none'
  const total = records.length
  const results = []

  for (const rule of RULE_CATALOG) {
    let status
    let failedCount = 0

    if (rule.id === RULE_IDS.ACQUISITION_SOURCE) {
      if (!requireSource) {
        status = RULE_STATUSES.NOT_APPLICABLE
      } else {
        failedCount = countRecordsWithAnyIssue(records, [
          ISSUE.MISSING_ACQUISITION_SOURCE,
        ])
        status =
          failedCount > 0 ? RULE_STATUSES.FAILED : RULE_STATUSES.PASSED
      }
    } else if (rule.id === RULE_IDS.SUPPRESSION_LIST) {
      if (suppressionState === 'none') {
        status = RULE_STATUSES.NOT_CHECKED
      } else {
        failedCount = countRecordsWithAnyIssue(records, [ISSUE.SUPPRESSED])
        status =
          failedCount > 0 ? RULE_STATUSES.FAILED : RULE_STATUSES.PASSED
      }
    } else {
      const labelsByRule = {
        [RULE_IDS.REQUIRED_EMAIL]: [
          ISSUE.MISSING_EMAIL,
          ISSUE.INVALID_EMAIL,
        ],
        [RULE_IDS.REQUIRED_FIRST_NAME]: [ISSUE.MISSING_FIRST_NAME],
        [RULE_IDS.MARKETING_CONSENT]: [ISSUE.CONSENT_NOT_CONFIRMED],
        [RULE_IDS.DUPLICATE_EMAIL]: [ISSUE.DUPLICATE_EMAIL],
      }
      failedCount = countRecordsWithAnyIssue(records, labelsByRule[rule.id])
      status =
        failedCount > 0 ? RULE_STATUSES.FAILED : RULE_STATUSES.PASSED
    }

    results.push(buildRuleResult(rule, total, failedCount, status))
  }

  return {
    version: getRulesetVersion({ requireSource }),
    requireSource,
    totalRecords: total,
    rules: results,
  }
}
