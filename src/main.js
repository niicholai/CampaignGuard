import './style.css'
import demoCsv from './demo.csv?raw'
import { analyzeCsv } from './pipeline.js'
import { serializeEligibleCsv } from './export.js'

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
const emptyDatasetMessage = document.querySelector('#empty-dataset-message')
const noIssuesMessage = document.querySelector('#no-issues-message')
const issuesTableWrap = document.querySelector('#issues-table-wrap')
const issuesBody = document.querySelector('#issues-body')
const segmentsList = document.querySelector('#segments-list')
const exportUnavailableMessage = document.querySelector(
  '#export-unavailable-message',
)

let currentAnalysis = null
let importToken = 0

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
  exportButton.disabled = true
}

function clearError() {
  errorEl.textContent = ''
  errorEl.hidden = true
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

  if (total === 0) {
    emptyDatasetMessage.hidden = false
    noIssuesMessage.hidden = true
    issuesTableWrap.hidden = true
    return
  }

  emptyDatasetMessage.hidden = true

  if (flagged.length === 0) {
    noIssuesMessage.hidden = false
    issuesTableWrap.hidden = true
    return
  }

  noIssuesMessage.hidden = true
  issuesTableWrap.hidden = false

  for (const record of flagged) {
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

function showAnalysis(result, statusMessage) {
  currentAnalysis = result
  clearError()
  setStatus(statusMessage)
  initialStateEl.hidden = true
  dashboardEl.hidden = false

  renderSummary(result.metrics)
  renderIssues(result.records, result.metrics.total)
  renderSegments(result.segments, result.metrics.eligible)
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

importButton.addEventListener('click', () => {
  fileInput.click()
})

fileInput.addEventListener('change', () => {
  const file = fileInput.files && fileInput.files[0]
  fileInput.value = ''
  if (file) handleFile(file)
})

exportButton.addEventListener('click', () => {
  if (!currentAnalysis || currentAnalysis.metrics.eligible === 0) return
  const csv = serializeEligibleCsv(currentAnalysis.records)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'campaignguard-eligible.csv'
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
})
