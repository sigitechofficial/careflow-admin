import { describe, expect, it } from 'vitest'
import { parseHourlyRate } from './MinimumWageRatesSettingsPanel'

describe('PAY1 (D42) minimum wage rate input', () => {
  it('accepts pounds with up to two decimals', () => {
    expect(parseHourlyRate('12.71')).toBe(12.71)
    expect(parseHourlyRate(' 13 ')).toBe(13)
  })
  it('refuses empty, zero, negative and over-precise values', () => {
    expect(parseHourlyRate('')).toBeNull()
    expect(parseHourlyRate('0')).toBeNull()
    expect(parseHourlyRate('-1')).toBeNull()
    expect(parseHourlyRate('12.715')).toBeNull()
    expect(parseHourlyRate('abc')).toBeNull()
  })
})
