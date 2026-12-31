import { ISSUE } from './validation.js'

export const ALL_ISSUES = 'all'

export const ISSUE_FILTER_OPTIONS = [ALL_ISSUES, ...Object.values(ISSUE)]

export function filterFlaggedRecords(
  records,
  issueFilter = ALL_ISSUES,
  searchQuery = '',
) {
  const requiresIssue =
    typeof issueFilter === 'string' &&
    issueFilter !== '' &&
    issueFilter !== ALL_ISSUES
  const query = String(searchQuery ?? '').trim().toLowerCase()

  return records.filter((record) => {
    if (!record.issues || record.issues.length === 0) return false
    if (requiresIssue && !record.issues.includes(issueFilter)) return false
    if (query === '') return true

    const email = String(record.values?.email ?? '').toLowerCase()
    const firstName = String(record.values?.first_name ?? '').toLowerCase()
    return (
      email.includes(query) ||
      firstName.includes(query) ||
      String(record.number) === query
    )
  })
}
