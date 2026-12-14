import { describe, expect, it } from 'vitest'
import {
  isBeforeVisitPlanCareStart,
  laterIsoDay,
  visitPlanCareStartChoiceError,
} from '@/features/service-users/visit-plan/visit-plan-care-start.util'

describe('visit plan care start (A1)', () => {
  it('Regenerate rota "From" defaults to the later of today and the care start', () => {
    expect(laterIsoDay('2026-12-14', '2027-01-05')).toBe('2027-01-05')
    expect(laterIsoDay('2027-02-01', '2027-01-05')).toBe('2027-02-01')
    expect(laterIsoDay('2026-12-14', null)).toBe('2026-12-14')
  })

  it('the calendar draws nothing before care starts', () => {
    expect(isBeforeVisitPlanCareStart('2026-12-13', '2027-01-05')).toBe(true)
    expect(isBeforeVisitPlanCareStart('2027-01-05', '2027-01-05')).toBe(false)
    expect(isBeforeVisitPlanCareStart('2026-12-13', undefined)).toBe(false)
  })

  it('a chosen start may not be in the past or before the Service Start Date', () => {
    expect(visitPlanCareStartChoiceError('2027-01-05', '2026-12-14', '2027-01-05')).toBeNull()
    expect(visitPlanCareStartChoiceError('2026-12-13', '2026-12-14', null)).toMatch(/passed/)
    expect(visitPlanCareStartChoiceError('2027-01-04', '2026-12-14', '2027-01-05')).toMatch(/Service Start Date/)
  })
})
