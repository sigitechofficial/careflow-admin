import { describe, expect, it } from 'vitest'
import { employeeOption, serviceUserOption } from './person-options'

describe('incident people pickers (I-5)', () => {
  it('tells two service users with the same name apart', () => {
    const row = { firstName: 'Abeeha', lastName: 'Journey', preferredName: 'Abeeha' }
    const a = serviceUserOption({ ...row, id: 'a', serviceUserNumber: 'SU-0012', dateOfBirth: '1941-03-04T00:00:00.000Z', location: { name: 'Leeds' } })
    const b = serviceUserOption({ ...row, id: 'b', serviceUserNumber: null, dateOfBirth: '1950-11-20T00:00:00.000Z', preferredName: 'Abi' })
    expect(a.label).toBe(b.label)
    expect(a.description).toMatch(/^SU-0012 · Born .*1941 · Leeds$/)
    expect(b.description).toMatch(/^Born .*1950 · Known as Abi$/)
  })

  it('tells two staff with the same name apart by staff number, or login name without one', () => {
    const row = { fullName: 'Abeeha Test', jobTitle: { name: 'Care Assistant' } }
    expect(employeeOption({ ...row, id: 'a', employeeNumber: '1042', username: 'abeeha' }).description).toBe('Care Assistant · #1042')
    expect(employeeOption({ ...row, id: 'b', username: 'abeeha.2', location: { name: 'Leeds' } }).description).toBe('Care Assistant · @abeeha.2 · Leeds')
  })

  it('leaves the second line out when nothing is recorded', () => {
    expect(serviceUserOption({ id: 'x' })).toEqual({ value: 'x', label: 'Unnamed', description: undefined })
  })
})
