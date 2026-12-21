import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultTimeGiven, isGivenCode, timeGivenIso } from './given-time'

describe('time given (M-1)', () => {
  afterEach(() => vi.useRealTimers())

  it('starts at now for today and empty for an earlier day', () => {
    vi.useFakeTimers({ now: new Date('2026-12-16T09:20:00Z') })
    expect(defaultTimeGiven('2026-12-16')).toBe('09:20')
    expect(defaultTimeGiven('2026-12-15')).toBe('')
  })

  it('reads the time in the organisation timezone', () => {
    expect(timeGivenIso('2026-07-14', '08:05')).toBe('2026-07-14T07:05:00.000Z')
  })

  it('only given outcomes need a time', () => {
    expect(isGivenCode('G')).toBe(true)
    expect(isGivenCode('PG')).toBe(true)
    expect(isGivenCode('R')).toBe(false)
  })
})
