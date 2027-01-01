export const SAMPLE_CAMPAIGN_ID = 'campaign-sample'

export const WORKSPACE_FIELDS = [
  'name',
  'ownerLabel',
  'objective',
  'loanProduct',
  'audienceType',
  'plannedSendDate',
  'trackingId',
  'notes',
]

export function createWorkspace() {
  return { campaigns: [], nextId: 1 }
}

export function getActiveCampaigns(workspace) {
  return workspace.campaigns.filter((campaign) => !campaign.archived)
}

export function getArchivedCampaigns(workspace) {
  return workspace.campaigns.filter((campaign) => campaign.archived)
}

export function getCampaign(workspace, id) {
  return workspace.campaigns.find((campaign) => campaign.id === id) ?? null
}

function normalizeInput(input = {}) {
  const normalized = {}
  for (const field of WORKSPACE_FIELDS) {
    normalized[field] = String(input[field] ?? '').trim()
  }
  return normalized
}

export function validateCampaignInput(input = {}) {
  const values = normalizeInput(input)
  const errors = []
  if (values.name === '') {
    errors.push({
      field: 'name',
      code: 'REQUIRED_NAME',
      message: 'Campaign name is required.',
    })
  }
  if (
    values.plannedSendDate !== '' &&
    !/^\d{4}-\d{2}-\d{2}$/.test(values.plannedSendDate)
  ) {
    errors.push({
      field: 'plannedSendDate',
      code: 'INVALID_DATE',
      message: 'Planned send date must be a date value (YYYY-MM-DD).',
    })
  }
  return { ok: errors.length === 0, errors, values }
}

export function createCampaign(workspace, input) {
  const validation = validateCampaignInput(input)
  if (!validation.ok) {
    return { ok: false, errors: validation.errors, workspace }
  }
  const id = `campaign-${workspace.nextId}`
  const campaign = {
    id,
    ...validation.values,
    archived: false,
  }
  return {
    ok: true,
    campaign,
    workspace: {
      ...workspace,
      campaigns: [...workspace.campaigns, campaign],
      nextId: workspace.nextId + 1,
    },
  }
}

export function updateCampaign(workspace, id, input) {
  const current = getCampaign(workspace, id)
  if (!current) {
    return {
      ok: false,
      errors: [{ field: null, code: 'NOT_FOUND', message: 'Campaign not found.' }],
      workspace,
    }
  }
  const validation = validateCampaignInput(input)
  if (!validation.ok) {
    return { ok: false, errors: validation.errors, workspace }
  }
  const updated = {
    ...validation.values,
    id: current.id,
    archived: current.archived,
  }
  return {
    ok: true,
    campaign: updated,
    workspace: {
      ...workspace,
      campaigns: workspace.campaigns.map((campaign) =>
        campaign.id === id ? updated : campaign,
      ),
    },
  }
}

export function duplicateCampaign(workspace, id) {
  const source = getCampaign(workspace, id)
  if (!source) {
    return {
      ok: false,
      errors: [{ field: null, code: 'NOT_FOUND', message: 'Campaign not found.' }],
      workspace,
    }
  }
  const newId = `campaign-${workspace.nextId}`
  const duplicate = {
    id: newId,
    name: `${source.name} (copy)`,
    ownerLabel: source.ownerLabel,
    objective: source.objective,
    loanProduct: source.loanProduct,
    audienceType: source.audienceType,
    plannedSendDate: source.plannedSendDate,
    trackingId: '',
    notes: source.notes,
    archived: false,
  }
  return {
    ok: true,
    campaign: duplicate,
    workspace: {
      ...workspace,
      campaigns: [...workspace.campaigns, duplicate],
      nextId: workspace.nextId + 1,
    },
  }
}

export function archiveCampaign(workspace, id) {
  const current = getCampaign(workspace, id)
  if (!current) {
    return {
      ok: false,
      errors: [{ field: null, code: 'NOT_FOUND', message: 'Campaign not found.' }],
      workspace,
    }
  }
  const archived = { ...current, archived: true }
  return {
    ok: true,
    campaign: archived,
    workspace: {
      ...workspace,
      campaigns: workspace.campaigns.map((campaign) =>
        campaign.id === id ? archived : campaign,
      ),
    },
  }
}

export function loadSampleCampaign(workspace, input) {
  const existing = getCampaign(workspace, SAMPLE_CAMPAIGN_ID)
  if (existing) {
    if (!existing.archived) {
      return {
        ok: true,
        created: false,
        restoredFromArchive: false,
        campaign: existing,
        workspace,
      }
    }
    const restored = { ...existing, archived: false }
    return {
      ok: true,
      created: false,
      restoredFromArchive: true,
      campaign: restored,
      workspace: {
        ...workspace,
        campaigns: workspace.campaigns.map((campaign) =>
          campaign.id === SAMPLE_CAMPAIGN_ID ? restored : campaign,
        ),
      },
    }
  }
  const validation = validateCampaignInput(input)
  if (!validation.ok) {
    return { ok: false, errors: validation.errors, workspace }
  }
  const campaign = {
    id: SAMPLE_CAMPAIGN_ID,
    ...validation.values,
    archived: false,
  }
  return {
    ok: true,
    created: true,
    restoredFromArchive: false,
    campaign,
    workspace: {
      ...workspace,
      campaigns: [...workspace.campaigns, campaign],
    },
  }
}

export function resetSampleCampaign(workspace) {
  const exists = workspace.campaigns.some(
    (campaign) => campaign.id === SAMPLE_CAMPAIGN_ID,
  )
  if (!exists) {
    return { ok: true, removed: false, workspace }
  }
  return {
    ok: true,
    removed: true,
    workspace: {
      ...workspace,
      campaigns: workspace.campaigns.filter(
        (campaign) => campaign.id !== SAMPLE_CAMPAIGN_ID,
      ),
    },
  }
}

export function restoreCampaign(workspace, id) {
  const current = getCampaign(workspace, id)
  if (!current) {
    return {
      ok: false,
      errors: [{ field: null, code: 'NOT_FOUND', message: 'Campaign not found.' }],
      workspace,
    }
  }
  const restored = { ...current, archived: false }
  return {
    ok: true,
    campaign: restored,
    workspace: {
      ...workspace,
      campaigns: workspace.campaigns.map((campaign) =>
        campaign.id === id ? restored : campaign,
      ),
    },
  }
}
