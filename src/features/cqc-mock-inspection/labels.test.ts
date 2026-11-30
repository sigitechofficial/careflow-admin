import { describe, expect, it } from 'vitest'
import { staffProgress } from './labels'

const staff = (...ids: string[]) => ids.map(id => ({ id }))
const doneBy = (...ids: string[]) => ids.map(id => ({ employee: { id } }))

describe('staffProgress', () => {
  it('shows how many of the assigned staff have finished an open action', () => {
    expect(staffProgress({ status: 'OPEN', assignedEmployees: staff('a', 'b'), completions: doneBy('a') })).toBe('1 of 2 done')
  })

  it('says nothing once the action is done, for one staff member, or before anyone has finished', () => {
    expect(staffProgress({ status: 'DONE', assignedEmployees: staff('a', 'b'), completions: doneBy('a', 'b') })).toBeNull()
    expect(staffProgress({ status: 'OPEN', assignedEmployees: staff('a'), completions: [] })).toBeNull()
    expect(staffProgress({ status: 'OPEN', assignedEmployees: staff('a', 'b'), completions: [] })).toBeNull()
  })

  it('only counts staff who are still assigned', () => {
    expect(staffProgress({ status: 'OPEN', assignedEmployees: staff('a', 'b'), completions: doneBy('a', 'x') })).toBe('1 of 2 done')
  })
})
