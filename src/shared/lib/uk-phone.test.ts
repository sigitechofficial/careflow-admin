import { describe, expect, it } from 'vitest'
import { isUkPhone, normaliseUkPhone, storedPhoneFlag, ukPhoneError } from './uk-phone'

// Same cases as the API's uk-phone.validator.spec.ts: the two rules must agree.
describe('B6: UK phone rule', () => {
  it.each([
    ['01632 960123', '01632960123'],
    ['07700 900123', '07700900123'],
    ['+44 7700 900123', '07700900123'],
    ['+44 (0) 7700 900123', '07700900123'],
    ['0044 20 7946 0123', '02079460123'],
    ['(020) 7946-0123', '02079460123'],
    ['016977 3456', '0169773456'],
    ['0800 123 456', '0800123456'],
  ])('accepts %s', (raw, digits) => {
    expect(normaliseUkPhone(raw)).toBe(digits)
    expect(isUkPhone(raw)).toBe(true)
  })

  it.each(['12345', '0770090012345', '+1 202 555 0123', '07700 9001a3', '00000 000000', 'n/a', 'abc'])(
    'refuses %s',
    (raw) => {
      expect(isUkPhone(raw)).toBe(false)
      expect(ukPhoneError(raw)).toMatch(/UK phone number/)
      expect(storedPhoneFlag(raw)).toMatch(/correct it/)
    },
  )

  it('treats empty as no number', () => {
    expect(isUkPhone('')).toBe(true)
    expect(isUkPhone(null)).toBe(true)
    expect(ukPhoneError('  ')).toBeUndefined()
    expect(storedPhoneFlag(null)).toBeNull()
  })
})
