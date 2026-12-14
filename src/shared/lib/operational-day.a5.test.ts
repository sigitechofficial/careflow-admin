import { describe, expect, it } from 'vitest'
import {
  addMonthsToOperationalIso,
  isoToOrgDatetimeLocal,
  localCalendarDayIso,
  localDateFromIsoDay,
  operationalTodayIso,
  orgDatetimeLocalToIso,
  orgDayEndIso,
  orgDayStartIso,
  storedDayIso,
  utcCalendarDayIso,
} from '@/shared/lib/operational-day.util'

const LONDON = 'Europe/London'

describe('A5: organisation time ↔ stored time', () => {
  it('a follow-up at 10:00 UK time is stored as 10:00 UK time, in summer and winter', () => {
    expect(orgDatetimeLocalToIso('2026-07-01T10:00', LONDON)).toBe('2026-07-01T09:00:00.000Z')
    expect(orgDatetimeLocalToIso('2026-12-01T10:00', LONDON)).toBe('2026-12-01T10:00:00.000Z')
    expect(isoToOrgDatetimeLocal('2026-07-01T09:00:00.000Z', LONDON)).toBe('2026-07-01T10:00')
  })

  it('the same wall time means the same instant whatever the browser time zone (New York staff)', () => {
    expect(orgDatetimeLocalToIso('2026-12-07T10:00', LONDON)).toBe('2026-12-07T10:00:00.000Z')
    expect(isoToOrgDatetimeLocal('2026-12-07T10:00:00.000Z', 'America/New_York')).toBe('2026-12-07T05:00')
  })

  it("today is the organisation's day, not the UTC day (00:30 in British Summer Time)", () => {
    const halfPastMidnightBst = new Date('2026-07-01T23:30:00.000Z')
    expect(operationalTodayIso(halfPastMidnightBst, LONDON)).toBe('2026-07-02')
    expect(halfPastMidnightBst.toISOString().slice(0, 10)).toBe('2026-07-01')
  })

  it('day bounds are the organisation day', () => {
    expect(orgDayStartIso('2026-07-02', LONDON)).toBe('2026-07-01T23:00:00.000Z')
    expect(orgDayEndIso('2026-07-02', LONDON)).toBe('2026-07-02T22:59:59.999Z')
    expect(orgDayStartIso('2026-12-07', LONDON)).toBe('2026-12-07T00:00:00.000Z')
    expect(orgDayStartIso('not a day', LONDON)).toBe('')
  })
})

describe('A5: picked day → YYYY-MM-DD', () => {
  it('a day picked in a calendar (local midnight) keeps its day', () => {
    const picked = new Date(2026, 11, 7) // 7 Dec, local midnight
    expect(localCalendarDayIso(picked)).toBe('2026-12-07')
    expect(localCalendarDayIso(localDateFromIsoDay('2026-06-30')!)).toBe('2026-06-30')
    expect(localDateFromIsoDay('')).toBeUndefined()
  })

  it('calendar maths on UTC dates, stored date-only values and month steps', () => {
    expect(utcCalendarDayIso(new Date(Date.UTC(2026, 0, 31 + 1)))).toBe('2026-02-01')
    expect(storedDayIso('2026-12-07T00:00:00.000Z')).toBe('2026-12-07')
    expect(storedDayIso('2026-12-07T12:00:00.000Z')).toBe('2026-12-07')
    expect(storedDayIso(null)).toBe('')
    expect(addMonthsToOperationalIso('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonthsToOperationalIso('2026-12-07', 12)).toBe('2027-12-07')
  })
})
