import { ISSUE } from './validation.js'

export const ALL_ISSUES = 'all'

export const ISSUE_FILTER_OPTIONS = [ALL_ISSUES, ...Object.values(ISSUE)]

export function filterFlaggedRecords(records, issueFilter = ALL_ISSUES) {
  const requiresIssue =
    typeof issueFilter === 'string' &&
    issueFilter !== '' &&
    issueFilter !== ALL_ISSUES

  return records.filter((record) => {
    if (!record.issues || record.issues.length === 0) return false
    if (!requiresIssue) return true
    return record.issues.includes(issueFilter)
  })
}
