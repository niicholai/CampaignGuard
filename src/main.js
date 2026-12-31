import './style.css'
import demoCsv from './demo.csv?raw'
import { analyzeCsv } from './pipeline.js'
import { serializeEligibleCsv, serializeValidationReport } from './export.js'
import {
  ALL_ISSUES,
  ISSUE_FILTER_OPTIONS,
  filterFlaggedRecords,
} from './filters.js'
import { PAGE_SIZE, paginateRecords } from './pagination.js'
import {
  ALL_SOURCES,
  filterCampaignContacts,
  getCampaignSources,
} from './campaign.js'

const SEGMENT_LABELS = [
  ['bridge', 'Bridge'],
  ['rental', 'Rental'],
  ['construction', 'Construction'],
  ['unsegmented', 'Unsegmented'],
]

const statusEl = document.querySelector('#import-status')
const errorEl = document.querySelector('#import-error')
const initialStateEl = document.querySelector('#initial-state')
const dashboardEl = document.querySelector('#dashboard-content')
const loadDemoButton = document.querySelector('#load-demo')
const importButton = document.querySelector('#import-csv')
const fileInput = document.querySelector('#csv-file')
const exportButton = document.querySelector('#export-csv')
const reportButton = document.querySelector('#download-report')
const loanInterestSelect = document.querySelector('#loan-interest')
const sourceFilterSelect = document.querySelector('#source-filter')
const segmentExportButton = document.querySelector('#export-segment')
const campaignMatchCount = document.querySelector('#campaign-match-count')
const campaignZeroMatch = document.querySelector('#campaign-zero-match')
const emptyDatasetMessage = document.querySelector('#empty-dataset-message')
const noIssuesMessage = document.querySelector('#no-issues-message')
const noMatchMessage = document.querySelector('#no-match-message')
const issuesTableWrap = document.querySelector('#issues-table-wrap')
const issuesBody = document.querySelector('#issues-body')
const issueFilterSelect = document.querySelector('#issue-filter')
const issueSearchInput = document.querySelector('#issue-search')
const issueMatchCount = document.querySelector('#issue-match-count')
const issuesPagination = document.querySelector('#issues-pagination')
const prevPageButton = document.querySelector('#prev-page')
const nextPageButton = document.querySelector('#next-page')
const pageStatus = document.querySelector('#page-status')
const segmentsList = document.querySelector('#segments-list')
const exportUnavailableMessage = document.querySelector(
  '#export-unavailable-message',
)

let currentAnalysis = null
let currentCampaignRecords = []
let currentMatchingRecords = []
let importToken = 0
let selectedIssueFilter = ALL_ISSUES
let searchQuery = ''
let currentPage = 1

function setStatus(message) {
  statusEl.textContent = message
}

function showError(message) {
  currentAnalysis = null
  errorEl.textContent = message
  errorEl.hidden = false
  setStatus('Import failed.')
  dashboardEl.hidden = true
  initialStateEl.hidden = false
  currentMatchingRecords = []
  currentCampaignRecords = []
  exportButton.disabled = true
  issueFilterSelect.disabled = true
  issueSearchInput.disabled = true
  reportButton.disabled = true
  prevPageButton.disabled = true
  nextPageButton.disabled = true
  issuesPagination.hidden = true
  loanInterestSelect.disabled = true
  sourceFilterSelect.disabled = true
  segmentExportButton.disabled = true
  campaignZeroMatch.hidden = true
}

function clearError() {
  errorEl.textContent = ''
  errorEl.hidden = true
}

for (const filterValue of ISSUE_FILTER_OPTIONS) {
  if (filterValue === ALL_ISSUES) continue
  const option = document.createElement('option')
  option.value = filterValue
  option.textContent = filterValue
  issueFilterSelect.append(option)
}

function resetIssueFilter() {
  selectedIssueFilter = ALL_ISSUES
  issueFilterSelect.value = ALL_ISSUES
  searchQuery = ''
  issueSearchInput.value = ''
  currentPage = 1
}

function renderSummary(metrics) {
  document.querySelector('#metric-total').textContent = String(metrics.total)
  document.querySelector('#metric-eligible').textContent = String(
    metrics.eligible,
  )
  document.querySelector('#metric-flagged').textContent = String(
    metrics.flagged,
  )
  document.querySelector('#metric-readiness').textContent =
    `${metrics.readiness}%`

  const readinessTrack = document.querySelector('#readiness-track')
  readinessTrack.setAttribute('aria-valuenow', String(metrics.readiness))
  document.querySelector('#readiness-fill').style.width =
    `${metrics.readiness}%`
}

function renderIssues(records, total) {
  issuesBody.replaceChildren()
  const flagged = records.filter((record) => !record.eligible)
  const matching = filterFlaggedRecords(
    records,
    selectedIssueFilter,
    searchQuery,
  )
  currentMatchingRecords = matching
  reportButton.disabled = issueFilterSelect.disabled || matching.length === 0
  issueMatchCount.textContent = `${matching.length} of ${flagged.length} flagged records`
  emptyDatasetMessage.hidden = true
  noIssuesMessage.hidden = true
  noMatchMessage.hidden = true
  issuesPagination.hidden = true
  prevPageButton.disabled = true
  nextPageButton.disabled = true
  pageStatus.textContent = ''

  if (total === 0) {
    emptyDatasetMessage.hidden = false
    issuesTableWrap.hidden = true
    return
  }

  if (flagged.length === 0) {
    noIssuesMessage.hidden = false
    issuesTableWrap.hidden = true
    return
  }

  if (matching.length === 0) {
    noMatchMessage.hidden = false
    issuesTableWrap.hidden = true
    return
  }

  const pageData = paginateRecords(matching, currentPage, PAGE_SIZE)
  currentPage = pageData.page
  issuesTableWrap.hidden = false

  for (const record of pageData.items) {
    const row = document.createElement('tr')

    const recordCell = document.createElement('td')
    recordCell.className = 'record-number'
    recordCell.textContent = String(record.number)
    row.append(recordCell)

    const emailCell = document.createElement('td')
    emailCell.className = 'email-cell'
    emailCell.textContent = record.values.email || '—'
    row.append(emailCell)

    const issuesCell = document.createElement('td')
    const issueList = document.createElement('div')
    issueList.className = 'issue-list'
    for (const issue of record.issues) {
      const chip = document.createElement('span')
      chip.className = 'issue-chip'
      chip.textContent = issue
      issueList.append(chip)
    }
    issuesCell.append(issueList)
    row.append(issuesCell)

    issuesBody.append(row)
  }

  if (pageData.totalPages > 1) {
    const controlsLocked =
      issueFilterSelect.disabled || issueSearchInput.disabled
    issuesPagination.hidden = false
    pageStatus.textContent = `Page ${pageData.page} of ${pageData.totalPages} · Showing ${pageData.startIndex + 1}–${pageData.endIndex} of ${pageData.totalItems} matches.`
    prevPageButton.disabled = controlsLocked || !pageData.hasPrevious
    nextPageButton.disabled = controlsLocked || !pageData.hasNext
  }
}

function renderSegments(segments, eligible) {
  segmentsList.replaceChildren()

  for (const [key, label] of SEGMENT_LABELS) {
    const count = segments[key]
    const share = eligible === 0 ? 0 : (count / eligible) * 100

    const item = document.createElement('li')
    item.className = 'segment-item'

    const header = document.createElement('div')
    header.className = 'segment-header'

    const name = document.createElement('span')
    name.textContent = label

    const countEl = document.createElement('span')
    countEl.className = 'segment-count'
    countEl.textContent = String(count)

    header.append(name, countEl)

    const track = document.createElement('div')
    track.className = 'bar-track'
    track.setAttribute('role', 'img')
    track.setAttribute(
      'aria-label',
      `${label}: ${count} of ${eligible} eligible records`,
    )

    const fill = document.createElement('div')
    fill.className = 'bar-fill'
    fill.style.width = `${share}%`
    track.append(fill)

    item.append(header, track)
    segmentsList.append(item)
  }

  exportUnavailableMessage.hidden = eligible > 0
}

function createOption(value, label) {
  const option = document.createElement('option')
  option.value = value
  option.textContent = label
  return option
}

function populateSourceOptions() {
  const previous = sourceFilterSelect.value
  const options = currentAnalysis
    ? getCampaignSources(currentAnalysis.records)
    : []
  sourceFilterSelect.replaceChildren(
    createOption(ALL_SOURCES, 'All sources'),
  )
  for (const option of options) {
    sourceFilterSelect.append(createOption(option.value, option.label))
  }
  const keepPrevious = options.some((option) => option.value === previous)
  sourceFilterSelect.value = keepPrevious ? previous : ALL_SOURCES
}

function updateCampaignSelection() {
  if (!currentAnalysis) {
    currentCampaignRecords = []
    campaignMatchCount.textContent = ''
    campaignZeroMatch.hidden = true
    segmentExportButton.disabled = true
    return
  }

  const loanInterest = loanInterestSelect.value
  if (!loanInterest) {
    currentCampaignRecords = []
    campaignMatchCount.textContent =
      'Select a loan interest to view matching eligible contacts.'
    campaignZeroMatch.hidden = true
    segmentExportButton.disabled = true
    return
  }

  const matches = filterCampaignContacts(
    currentAnalysis.records,
    loanInterest,
    sourceFilterSelect.value,
  )
  currentCampaignRecords = matches
  campaignMatchCount.textContent =
    matches.length === 1
      ? '1 matching eligible contact'
      : `${matches.length} matching eligible contacts`
  campaignZeroMatch.hidden = matches.length !== 0
  segmentExportButton.disabled =
    loanInterestSelect.disabled ||
    sourceFilterSelect.disabled ||
    matches.length === 0
}

function showAnalysis(result, statusMessage) {
  currentAnalysis = result
  clearError()
  setStatus(statusMessage)
  initialStateEl.hidden = true
  dashboardEl.hidden = false

  resetIssueFilter()
  issueFilterSelect.disabled = false
  issueSearchInput.disabled = false
  loanInterestSelect.value = ''
  sourceFilterSelect.value = ALL_SOURCES
  populateSourceOptions()
  loanInterestSelect.disabled = false
  sourceFilterSelect.disabled = false
  renderSummary(result.metrics)
  renderIssues(result.records, result.metrics.total)
  renderSegments(result.segments, result.metrics.eligible)
  updateCampaignSelection()
  exportButton.disabled = result.metrics.eligible === 0
}

function processText(text, statusMessage) {
  const result = analyzeCsv(text)
  if (!result.ok) {
    showError(`Import failed: ${result.error.message} Fix the CSV and try again.`)
    return
  }
  showAnalysis(result, statusMessage)
}

async function handleFile(file) {
  const token = (importToken += 1)
  exportButton.disabled = true
  issueFilterSelect.disabled = true
  issueSearchInput.disabled = true
  reportButton.disabled = true
  prevPageButton.disabled = true
  nextPageButton.disabled = true
  loanInterestSelect.disabled = true
  sourceFilterSelect.disabled = true
  segmentExportButton.disabled = true
  resetIssueFilter()
  if (currentAnalysis) {
    renderIssues(currentAnalysis.records, currentAnalysis.metrics.total)
  }
  setStatus(`Reading ${file.name}…`)
  try {
    const text = await file.text()
    if (token !== importToken) return
    processText(text, `Imported ${file.name}.`)
  } catch {
    if (token !== importToken) return
    showError(
      'Could not read the selected file. Choose the file again and check that it is available.',
    )
  }
}

loadDemoButton.addEventListener('click', () => {
  importToken += 1
  processText(demoCsv, 'Demo dataset loaded.')
})

issueFilterSelect.addEventListener('change', () => {
  selectedIssueFilter = issueFilterSelect.value
  currentPage = 1
  if (!currentAnalysis) return
  renderIssues(currentAnalysis.records, currentAnalysis.metrics.total)
})

issueSearchInput.addEventListener('input', () => {
  searchQuery = issueSearchInput.value
  currentPage = 1
  if (!currentAnalysis) return
  renderIssues(currentAnalysis.records, currentAnalysis.metrics.total)
})

prevPageButton.addEventListener('click', () => {
  if (prevPageButton.disabled || !currentAnalysis) return
  currentPage -= 1
  renderIssues(currentAnalysis.records, currentAnalysis.metrics.total)
})

nextPageButton.addEventListener('click', () => {
  if (nextPageButton.disabled || !currentAnalysis) return
  currentPage += 1
  renderIssues(currentAnalysis.records, currentAnalysis.metrics.total)
})

loanInterestSelect.addEventListener('change', () => {
  updateCampaignSelection()
})

sourceFilterSelect.addEventListener('change', () => {
  updateCampaignSelection()
})

importButton.addEventListener('click', () => {
  fileInput.click()
})

fileInput.addEventListener('change', () => {
  const file = fileInput.files && fileInput.files[0]
  fileInput.value = ''
  if (file) handleFile(file)
})

function downloadCsv(csv, filename) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

exportButton.addEventListener('click', () => {
  if (!currentAnalysis || currentAnalysis.metrics.eligible === 0) return
  const csv = serializeEligibleCsv(currentAnalysis.records)
  downloadCsv(csv, 'campaignguard-eligible.csv')
})

reportButton.addEventListener('click', () => {
  if (reportButton.disabled || currentMatchingRecords.length === 0) return
  const csv = serializeValidationReport(currentMatchingRecords)
  downloadCsv(csv, 'campaignguard-validation-report.csv')
})

segmentExportButton.addEventListener('click', () => {
  if (segmentExportButton.disabled || currentCampaignRecords.length === 0) {
    return
  }
  const csv = serializeEligibleCsv(currentCampaignRecords)
  downloadCsv(csv, 'campaignguard-segment.csv')
})
