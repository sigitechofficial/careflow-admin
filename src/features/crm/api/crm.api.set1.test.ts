import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiJson = vi.hoisted(() => vi.fn())
vi.mock('@/shared/api/api-client', () => ({ apiJson }))

import { fetchEnquiryDuplicates } from './crm.api'

describe('duplicate enquiry check (SET-1)', () => {
  beforeEach(() => apiJson.mockResolvedValue({ data: {} }))

  it('sends the person in the body and nothing in the web address', async () => {
    const person = { firstName: 'Abeeha', lastName: 'Journey', dateOfBirth: '1941-03-04', nhsNumber: '9434765919' }
    await fetchEnquiryDuplicates(person)
    const [path, init] = apiJson.mock.calls[0]!
    expect(path).toBe('/crm/enquiries/duplicates')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual(person)
  })
})
