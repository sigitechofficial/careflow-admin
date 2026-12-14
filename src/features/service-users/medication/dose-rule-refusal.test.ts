import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api/api-client'
import { doseRuleRefusal } from './dose-rule-refusal'

describe('M-6 dose rule refusals', () => {
  it('PRN over its limits with "Allow with a reason": asks for the reason', () => {
    const r = doseRuleRefusal(
      new ApiError('Conflict', 409, {
        code: 'PRN_OVERRIDE_REASON_REQUIRED',
        message: 'Paracetamol is over its limits (Dose 3 in 24 hours (maximum 2)).',
        minLength: 10,
      }),
    )
    expect(r).toEqual({
      code: 'PRN_OVERRIDE_REASON_REQUIRED',
      message: 'Paracetamol is over its limits (Dose 3 in 24 hours (maximum 2)).',
      needsReason: true,
      minLength: 10,
    })
  })

  it('refused outright (Block, a future time, a stopped medicine): no reason box', () => {
    for (const code of ['PRN_MAX_REACHED', 'DOSE_TIME_IN_FUTURE', 'MEDICATION_NOT_ACTIVE']) {
      expect(doseRuleRefusal(new ApiError('x', 409, { code, message: 'Refused' }))?.needsReason).toBe(false)
    }
  })

  it('other errors are left to the normal error message', () => {
    expect(doseRuleRefusal(new ApiError('x', 400, { message: 'PRN administrations require prnReason or notes' }))).toBeNull()
    expect(doseRuleRefusal(new Error('offline'))).toBeNull()
  })
})
