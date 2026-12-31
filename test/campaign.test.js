import { describe, expect, it } from 'vitest'
import { analyzeCsv } from '../src/pipeline.js'
import {
  ALL_SOURCES,
  filterCampaignContacts,
  getCampaignSources,
} from '../src/campaign.js'

function analyze(header, body) {
  const result = analyzeCsv(header + '\n' + body)
  expect(result.ok).toBe(true)
  return result.records
}

describe('Campaign selection', () => {
  const header =
    'email,first_name,marketing_consent,loan_interest,source'

  it('matches eligible contacts by normalized loan interest and source', () => {
    const records = analyze(
      header,
      'a@example.test,A,yes,bridge,Event\n' +
        'b@example.test,B,yes, Rental ,event\n' +
        'c@example.test,C,yes,construction,event\n' +
        'd@example.test,D,yes,bridge,referral\n' +
        'e@example.test,,yes,bridge,event\n',
    )
    const matches = filterCampaignContacts(records, 'BRIDGE', ' EVENT ')
    expect(matches.map((record) => record.number)).toEqual([1])
    expect(
      filterCampaignContacts(records, 'bridge', ALL_SOURCES).map(
        (record) => record.number,
      ),
    ).toEqual([1, 4])
  })

  it('includes blank and missing source values in All sources', () => {
    const records = analyze(
      header,
      'a@example.test,A,yes,bridge,event\n' +
        'b@example.test,B,yes,bridge,\n',
    )
    expect(
      filterCampaignContacts(records, 'bridge', ALL_SOURCES).map(
        (record) => record.number,
      ),
    ).toEqual([1, 2])

    const noSourceHeader = analyze(
      'email,first_name,marketing_consent,loan_interest',
      'a@example.test,A,yes,bridge\n' +
        'b@example.test,B,yes,rental\n',
    )
    expect(
      filterCampaignContacts(noSourceHeader, 'bridge', ALL_SOURCES).map(
        (record) => record.number,
      ),
    ).toEqual([1])
    expect(
      filterCampaignContacts(noSourceHeader, 'bridge', 'event'),
    ).toEqual([])
    expect(getCampaignSources(noSourceHeader)).toEqual([])
  })

  it('keeps All sources separate from a literal imported source named All', () => {
    const records = analyze(
      header,
      'a@example.test,A,yes,bridge,All\n' +
        'b@example.test,B,yes,bridge,Event\n' +
        'c@example.test,C,yes,bridge,\n' +
        'd@example.test,D,yes,bridge,all\n',
    )
    expect(getCampaignSources(records)).toEqual([
      { value: 'all', label: 'All' },
      { value: 'event', label: 'Event' },
    ])
    expect(
      filterCampaignContacts(records, 'bridge', 'all').map(
        (record) => record.number,
      ),
    ).toEqual([1, 4])
    expect(
      filterCampaignContacts(records, 'bridge', ALL_SOURCES).map(
        (record) => record.number,
      ),
    ).toEqual([1, 2, 3, 4])
  })

  it('derives source options across all named loan segments using first spelling order', () => {
    const records = analyze(
      header,
      'a@example.test,A,yes,bridge,Event\n' +
        'b@example.test,B,yes,rental,Referral\n' +
        'c@example.test,C,yes,construction,event\n' +
        'd@example.test,D,yes,bridge,  \n' +
        'e@example.test,,yes,bridge,Broken\n' +
        'f@example.test,F,yes,unsegmented,Partner\n' +
        'g@example.test,G,yes,construction,Partner\n',
    )
    expect(getCampaignSources(records)).toEqual([
      { value: 'event', label: 'Event' },
      { value: 'referral', label: 'Referral' },
      { value: 'partner', label: 'Partner' },
    ])
    expect(filterCampaignContacts(records, 'bridge', 'referral')).toEqual([])
  })

  it('returns no matches for unknown interests or unmatched sources', () => {
    const records = analyze(
      header,
      'a@example.test,A,yes,bridge,event\n',
    )
    expect(filterCampaignContacts(records, '', ALL_SOURCES)).toEqual([])
    expect(filterCampaignContacts(records, 'unknown', 'event')).toEqual([])
    expect(filterCampaignContacts(records, 'bridge', 'other')).toEqual([])
  })
})
