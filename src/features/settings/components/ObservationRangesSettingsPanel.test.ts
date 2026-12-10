import { describe, expect, it } from 'vitest'
import { rangeOrderProblem } from '@/features/settings/components/ObservationRangesSettingsPanel'

const base = { acceptedLow: 20, criticalLow: 40, normalLow: 51, normalHigh: 90, criticalHigh: 131, acceptedHigh: 250 }

describe('observation range order (D40)', () => {
  it('accepts lowest ≤ critical ≤ normal on each side, and blanks', () => {
    expect(rangeOrderProblem(base)).toBeNull()
    expect(rangeOrderProblem({ ...base, normalHigh: null, criticalHigh: null })).toBeNull()
  })
  it('refuses a possible range inside the critical one', () => {
    expect(rangeOrderProblem({ ...base, acceptedLow: 45 })).toMatch(/Low limits/)
    expect(rangeOrderProblem({ ...base, criticalHigh: 80 })).toMatch(/High limits/)
  })
})
