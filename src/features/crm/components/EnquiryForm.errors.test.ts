import { describe, expect, it } from 'vitest'
import { enquiryFormErrors, type FormState } from './EnquiryForm'

const blank = {
  firstName: '',
  lastName: '',
  locationId: '',
  referringOrganisation: '',
  hoursPerWeek: '',
  contactPhone: '',
} as unknown as FormState

describe('C1/B6: enquiry form checks', () => {
  it('lists every missing required field at once', () => {
    expect(Object.keys(enquiryFormErrors(blank, true)).sort()).toEqual(
      ['firstName', 'hoursPerWeek', 'lastName', 'locationId', 'referringOrganisation'].sort(),
    )
    expect(enquiryFormErrors(blank, false).referringOrganisation).toBeUndefined()
  })

  it('refuses a phone that is not a UK number, and allows none', () => {
    const ok = { ...blank, firstName: 'Abeeha', lastName: 'Test', locationId: 'b1', hoursPerWeek: '10' }
    expect(enquiryFormErrors(ok, false)).toEqual({})
    expect(enquiryFormErrors({ ...ok, contactPhone: 'abc' }, false).contactPhone).toMatch(/UK phone number/)
    expect(enquiryFormErrors({ ...ok, contactPhone: '07700 900123' }, false)).toEqual({})
  })
})
