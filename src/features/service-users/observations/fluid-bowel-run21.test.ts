import { describe, expect, it } from 'vitest'
import type { ServiceUserObservationRow } from '@/features/service-users/api/observations-api'
import {
  buildAlignCreatePayload,
  computeDailyFluidTotals,
  fluidInOut,
  formatFluidHistory,
} from '@/features/service-users/observations/observation-payload'

function fluid(recordedAt: string, numericValue: number | null, payload: Record<string, unknown>): ServiceUserObservationRow {
  return {
    id: recordedAt,
    serviceUserId: 'su',
    observationType: {
      id: 't',
      code: 'FLUID_MONITOR',
      name: 'Fluid',
      valueKind: 'NUMERIC' as ServiceUserObservationRow['observationType']['valueKind'],
      usesNews2: false,
      unitLabel: 'ml',
    },
    recordedAt,
    notes: null,
    numericValue,
    unit: 'ml',
    payload,
    shareTargets: [],
    wellbeingScores: [],
    carerName: 'Abeeha',
    createdAt: recordedAt,
    updatedAt: recordedAt,
  }
}

describe('fluid chart reads every writer (FL1, D41)', () => {
  it('a carer entry (value "200 ml") shows as intake, not "—"', () => {
    const row = fluid('2026-12-10T09:07:00Z', 200, { value: '200 ml', outcome: 'recorded' })
    expect(fluidInOut(row)).toEqual({ inMl: 200, outMl: null })
    expect(formatFluidHistory(row)).toBe('In 200')
  })

  it('totals the day on the organisation calendar, not the browser', () => {
    const rows = [
      fluid('2026-12-10T09:07:00Z', 200, { fluidInMl: 200 }),
      fluid('2026-12-10T13:00:00Z', null, { fluidInMl: 150, fluidOutMl: 300 }),
      // 23:30 UTC on 9 Dec is 10 Dec in Asia/Karachi, but 9 Dec in London.
      fluid('2026-12-09T23:30:00Z', 100, { fluidInMl: 100 }),
      fluid('2026-12-10T15:00:00Z', null, { outcome: 'unable' }),
    ]
    const at = new Date('2026-12-10T16:00:00Z')
    expect(computeDailyFluidTotals(rows, at, 'Europe/London')).toEqual({
      inMl: 350,
      outMl: 300,
      balanceMl: 50,
      entries: 2,
    })
    expect(computeDailyFluidTotals(rows, at, 'Asia/Karachi').inMl).toBe(450)
  })
})

describe('bowel form (BW2, D41)', () => {
  it('"No bowel movement" saves without a Bristol type', () => {
    expect(buildAlignCreatePayload('bowel_movement', { opened: 'NO', bristol: 'TYPE_4' })).toEqual({
      payload: { opened: 'NO' },
    })
  })
  it('opened needs a Bristol type and takes amount, blood and colour', () => {
    expect(buildAlignCreatePayload('bowel_movement', { opened: 'YES' }).error).toMatch(/bristol/i)
    expect(
      buildAlignCreatePayload('bowel_movement', { opened: 'YES', bristol: 'TYPE_7', blood: 'FRESH', amount: 'LARGE' }),
    ).toEqual({ payload: { opened: 'YES', bristol: 'TYPE_7', blood: 'FRESH', amount: 'LARGE' } })
  })
})
