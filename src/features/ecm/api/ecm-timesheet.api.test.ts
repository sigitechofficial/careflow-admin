import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiJson = vi.fn()
vi.mock('@/shared/api/api-client', () => ({ apiJson: (...args: unknown[]) => apiJson(...args) }))

import { fetchAllEcmTimesheetRows, fetchEcmTimesheet } from './ecm.api'

/** T-1: the Timesheets page asks once per page for every employee (it used to ask once per employee). */
describe('timesheet api', () => {
  beforeEach(() => apiJson.mockReset())

  it('sends the period, branches, employee, card and page in one request', async () => {
    apiJson.mockResolvedValue({ data: { rows: [], total: 0 } })
    await fetchEcmTimesheet({
      dateFrom: '2027-03-01',
      dateTo: '2027-03-31',
      locationIds: ['b1', 'b2'],
      employeeId: 'e1',
      card: 'missed',
      page: 2,
      limit: 50,
    })
    expect(apiJson).toHaveBeenCalledTimes(1)
    const url = String(apiJson.mock.calls[0][0])
    expect(url.startsWith('/ecm/visits/timesheet?')).toBe(true)
    const qs = new URLSearchParams(url.split('?')[1])
    expect(Object.fromEntries(qs)).toEqual({
      dateFrom: '2027-03-01',
      dateTo: '2027-03-31',
      locationIds: 'b1,b2',
      employeeId: 'e1',
      card: 'missed',
      page: '2',
      limit: '50',
    })
  })

  it('leaves out the "all" card and empty filters', async () => {
    apiJson.mockResolvedValue({ data: { rows: [], total: 0 } })
    await fetchEcmTimesheet({ dateFrom: '2027-03-01', dateTo: '2027-03-31', card: 'all', locationIds: [] })
    const qs = new URLSearchParams(String(apiJson.mock.calls[0][0]).split('?')[1])
    expect([...qs.keys()]).toEqual(['dateFrom', 'dateTo'])
  })

  it('collects every page for the CSV', async () => {
    const row = (id: string) => ({ scheduledJobId: id })
    apiJson
      .mockResolvedValueOnce({ data: { rows: Array.from({ length: 500 }, (_, i) => row(`a${i}`)), total: 501 } })
      .mockResolvedValueOnce({ data: { rows: [row('last')], total: 501 } })
    const rows = await fetchAllEcmTimesheetRows({ dateFrom: '2027-03-01', dateTo: '2027-03-31' })
    expect(rows).toHaveLength(501)
    expect(apiJson).toHaveBeenCalledTimes(2)
    expect(String(apiJson.mock.calls[1][0])).toContain('page=2')
  })
})
