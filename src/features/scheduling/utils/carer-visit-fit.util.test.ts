import { describe, expect, it } from 'vitest'
import type { VisitPlanCarerCandidate } from '@/features/service-users/visit-plan/types'
import { carerVisitFit } from './carer-visit-fit.util'

const carer = (over: Partial<VisitPlanCarerCandidate> = {}): VisitPlanCarerCandidate => ({
  employeeId: 'e1',
  displayName: 'Abeeha Test',
  role: 'Carer',
  jobTitle: null,
  fit: 'good',
  isPreferred: false,
  isBlocked: false,
  availability: { availableDays: [1], unavailableDays: [], timeWindowOk: true, summary: 'Available' },
  skills: { matched: [], missing: [] },
  complianceIssues: 0,
  warnings: [],
  ...over,
})

describe('carerVisitFit (S-2)', () => {
  it('says yes when nothing stands in the way; being preferred is not a warning', () => {
    expect(carerVisitFit(carer({ isPreferred: true, warnings: ['Preferred carer'] })).level).toBe('ok')
  })

  it('says no for what the save refuses, with the reason', () => {
    expect(carerVisitFit(carer({ hasRotaConflict: true }))).toMatchObject({ level: 'no', label: 'Already on another visit' })
    expect(carerVisitFit(carer({ ruleBlocked: true, ruleBlockReasons: ['Employee is on holiday for this visit date'] })).label).toBe(
      'Employee is on holiday for this visit date',
    )
    expect(carerVisitFit(carer({ isBlocked: true, skills: { matched: [], missing: ['Hoist'] } })).level).toBe('no')
  })

  it('says check for another branch, missing skills or hours, listing each once', () => {
    const fit = carerVisitFit(
      carer({ otherBranch: true, skills: { matched: [], missing: ['Hoist'] }, warnings: ['Missing skills: Hoist'] }),
    )
    expect(fit).toEqual({
      level: 'check',
      label: 'Works in another branch',
      reasons: ['Works in another branch', 'Missing skills: Hoist'],
    })
  })
})
