import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiJson = vi.hoisted(() => vi.fn())
vi.mock('@/shared/api/api-client', async (original) => ({
  ...(await original<typeof import('@/shared/api/api-client')>()),
  apiJson,
}))

import { deletePerson } from './DeleteRecordsPage'
import { deleteEmployeeReview } from '@/features/employees/api/employee-reviews-api'

/** SET-1: web addresses end up in server, proxy and hosting logs, so a reason never goes in one. */
describe('delete reasons are sent in the request body', () => {
  beforeEach(() => apiJson.mockReset().mockResolvedValue({ data: null }))
  const reason = 'Duplicate of Abeeha Khan, born 1950'

  it.each([
    ['service user', () => deletePerson('service-user', 'p1', reason), '/service-users/p1'],
    ['employee', () => deletePerson('employee', 'p1', reason), '/employees/p1'],
    ['employee review', () => deleteEmployeeReview('e1', 'r1', reason), '/employees/e1/reviews/r1'],
  ])('%s', async (_label, run, path) => {
    await run()
    const [url, init] = apiJson.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(path)
    expect(JSON.parse(String(init.body))).toEqual({ reason })
  })
})
