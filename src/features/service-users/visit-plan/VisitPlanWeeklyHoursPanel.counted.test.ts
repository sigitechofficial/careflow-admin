import { describe, expect, it } from 'vitest'
import { countedFromText } from './VisitPlanWeeklyHoursPanel'

const fmt = (iso: string) => iso.split('-').reverse().join('/')

describe('C4: where the weekly hours are counted from', () => {
  it('says "from the plan" while the rota has no visits, from the care start when it is later', () => {
    expect(countedFromText({ today: '2026-12-14', countedFrom: '2027-01-05', edge: '2027-02-02', rotaVisits: 0 }, fmt)).toBe(
      'Counted from the plan, from the care start, 05/01/2027, to 02/02/2027. There are no visits on the rota yet.',
    )
  })

  it('names the rota once it has visits', () => {
    expect(
      countedFromText({ today: '2026-12-14', countedFrom: '2026-12-14', edge: '2027-01-11', rotaVisits: 12 }, fmt),
    ).toMatch(/^Counted from the visits on the rota and the plan, this week to 11\/01\/2027/)
  })
})
