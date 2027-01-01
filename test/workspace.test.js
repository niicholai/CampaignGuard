import { describe, expect, it } from 'vitest'
import {
  archiveCampaign,
  createCampaign,
  createWorkspace,
  duplicateCampaign,
  getActiveCampaigns,
  getArchivedCampaigns,
  getCampaign,
  restoreCampaign,
  updateCampaign,
  validateCampaignInput,
} from '../src/workspace.js'

function sampleInput(overrides = {}) {
  return {
    name: 'Spring Refi',
    ownerLabel: 'Avery',
    objective: 'Promote refinance outreach',
    loanProduct: 'Refinance',
    audienceType: 'Existing customers',
    plannedSendDate: '2027-03-15',
    trackingId: 'TRK-001',
    notes: 'Use plain text only',
    ...overrides,
  }
}

describe('Transient campaign workspace', () => {
  it('starts empty and exposes empty active and archived lists', () => {
    const workspace = createWorkspace()
    expect(workspace.campaigns).toEqual([])
    expect(workspace.nextId).toBe(1)
    expect(getActiveCampaigns(workspace)).toEqual([])
    expect(getArchivedCampaigns(workspace)).toEqual([])
    expect(getCampaign(workspace, 'missing')).toBeNull()
  })

  it('requires a nonblank name and preserves optional metadata and a date value', () => {
    const workspace = createWorkspace()
    const invalid = createCampaign(workspace, { name: '   ' })
    expect(invalid.ok).toBe(false)
    expect(invalid.errors[0]).toMatchObject({
      field: 'name',
      code: 'REQUIRED_NAME',
    })
    expect(invalid.workspace.campaigns).toEqual([])

    expect(
      validateCampaignInput({ name: 'Valid', plannedSendDate: 'not-a-date' })
        .errors[0].code,
    ).toBe('INVALID_DATE')

    const created = createCampaign(workspace, sampleInput())
    expect(created.ok).toBe(true)
    expect(created.campaign).toEqual({
      id: 'campaign-1',
      ...sampleInput(),
      archived: false,
    })
    expect(created.workspace.nextId).toBe(2)
    expect(created.workspace.campaigns).toHaveLength(1)
  })

  it('keeps stable IDs across edits and keeps two campaigns independent', () => {
    const first = createCampaign(createWorkspace(), sampleInput())
    const second = createCampaign(first.workspace, {
      name: 'Rental Push',
      ownerLabel: 'Blair',
      trackingId: 'TRK-002',
    })
    expect(second.campaign.id).toBe('campaign-2')
    expect(first.campaign.id).toBe('campaign-1')

    const edited = updateCampaign(second.workspace, first.campaign.id, {
      ...sampleInput(),
      name: 'Spring Refi Updated',
      trackingId: 'TRK-009',
    })
    expect(edited.ok).toBe(true)
    expect(edited.campaign.id).toBe('campaign-1')
    expect(edited.campaign.name).toBe('Spring Refi Updated')
    expect(
      getCampaign(edited.workspace, second.campaign.id),
    ).toMatchObject({
      id: 'campaign-2',
      name: 'Rental Push',
      ownerLabel: 'Blair',
      trackingId: 'TRK-002',
    })
    expect(first.workspace.campaigns[0].name).toBe('Spring Refi')
  })

  it('duplicates with a new ID, named copy, blank tracking ID, and copied descriptive fields', () => {
    const created = createCampaign(createWorkspace(), sampleInput())
    const duplicated = duplicateCampaign(
      created.workspace,
      created.campaign.id,
    )
    expect(duplicated.ok).toBe(true)
    expect(duplicated.campaign.id).not.toBe(created.campaign.id)
    expect(duplicated.campaign.id).toBe('campaign-2')
    expect(duplicated.campaign.name).toBe('Spring Refi (copy)')
    expect(duplicated.campaign.trackingId).toBe('')
    expect(duplicated.campaign).toMatchObject({
      ownerLabel: 'Avery',
      objective: 'Promote refinance outreach',
      loanProduct: 'Refinance',
      audienceType: 'Existing customers',
      plannedSendDate: '2027-03-15',
      notes: 'Use plain text only',
      archived: false,
    })
    expect(getCampaign(duplicated.workspace, 'campaign-1').trackingId).toBe(
      'TRK-001',
    )
    expect(getCampaign(duplicated.workspace, 'campaign-2').trackingId).toBe('')
  })

  it('archives and restores with stable IDs and separate lists', () => {
    const created = createCampaign(createWorkspace(), sampleInput())
    const archived = archiveCampaign(
      created.workspace,
      created.campaign.id,
    )
    expect(archived.ok).toBe(true)
    expect(archived.campaign.id).toBe('campaign-1')
    expect(archived.campaign.archived).toBe(true)
    expect(getActiveCampaigns(archived.workspace)).toEqual([])
    expect(getArchivedCampaigns(archived.workspace)).toHaveLength(1)
    expect(getArchivedCampaigns(archived.workspace)[0].id).toBe('campaign-1')

    const restored = restoreCampaign(archived.workspace, 'campaign-1')
    expect(restored.ok).toBe(true)
    expect(restored.campaign.id).toBe('campaign-1')
    expect(restored.campaign.archived).toBe(false)
    expect(getActiveCampaigns(restored.workspace)).toHaveLength(1)
    expect(getArchivedCampaigns(restored.workspace)).toEqual([])
  })

  it('returns explicit errors for unknown campaign IDs', () => {
    const workspace = createWorkspace()
    expect(updateCampaign(workspace, 'campaign-99', sampleInput()).ok).toBe(
      false,
    )
    expect(duplicateCampaign(workspace, 'campaign-99').ok).toBe(false)
    expect(archiveCampaign(workspace, 'campaign-99').ok).toBe(false)
    expect(restoreCampaign(workspace, 'campaign-99').ok).toBe(false)
  })
})
