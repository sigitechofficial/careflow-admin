import { describe, expect, it } from 'vitest'
import {
  leftCareAppliedMessage,
  leftCareNeedsAction,
  leftCareWhatRemains,
  type LeftCareImpact,
} from './left-care'

const impact = (over: Partial<LeftCareImpact> = {}): LeftCareImpact => ({
  leftCare: true,
  statusCode: 'DECEASED',
  statusName: 'Deceased',
  fromDate: '2027-01-10',
  futureVisits: 3,
  truncated: false,
  openPlans: 1,
  rule: 'ASK',
  ...over,
})

describe('left care (SU-1)', () => {
  it('asks only when the person has left care, the setting is not "leave" and something remains', () => {
    expect(leftCareNeedsAction(impact())).toBe(true)
    expect(leftCareNeedsAction(impact({ rule: 'LEAVE' }))).toBe(false)
    expect(leftCareNeedsAction(impact({ leftCare: false }))).toBe(false)
    expect(leftCareNeedsAction(impact({ futureVisits: 0, openPlans: 0 }))).toBe(false)
    expect(leftCareNeedsAction(null)).toBe(false)
  })

  it('says what is still on the rota', () => {
    expect(leftCareWhatRemains(impact())).toBe('3 future visits and 1 visit plan')
    expect(leftCareWhatRemains(impact({ futureVisits: 1, openPlans: 0 }))).toBe('1 future visit')
    expect(leftCareWhatRemains(impact({ futureVisits: 500, truncated: true, openPlans: 2 }))).toBe(
      'more than 500 future visits and 2 visit plans',
    )
  })

  it('describes what an automatic cancel did', () => {
    expect(leftCareAppliedMessage({ fromDate: '2027-01-10', visitsCancelled: 4, plansEnded: 1 })).toBe(
      '4 future visits cancelled (carers told) and 1 visit plan ended, from 2027-01-10.',
    )
    expect(leftCareAppliedMessage({ fromDate: '2027-01-10', visitsCancelled: 0, plansEnded: 0 })).toBe(
      'There were no future visits to cancel.',
    )
  })
})
