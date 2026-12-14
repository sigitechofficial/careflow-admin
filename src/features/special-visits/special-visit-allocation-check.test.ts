import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api/api-client'
import { checkResultFromError } from './special-visit-allocation-check'

describe('SV-1 special visit allocation check result', () => {
  it('a "Don\'t allow" rule or double booking: shown, no "Add anyway"', () => {
    const e = new ApiError('Bad Request', 400, {
      message: 'Employee is off sick for this visit date. The special visit was not created.',
      requiresConfirmation: false,
      warnings: [
        { type: 'EMPLOYEE_ON_LEAVE', message: 'Employee is off sick for this visit date', severity: 'blocking', hardBlock: true },
      ],
    })
    expect(checkResultFromError(e)).toEqual({
      message: 'Employee is off sick for this visit date. The special visit was not created.',
      warnings: [expect.objectContaining({ type: 'EMPLOYEE_ON_LEAVE' })],
      canForce: false,
    })
  })

  it('warnings the office may override: "Add anyway" offered', () => {
    const e = new ApiError('Bad Request', 400, {
      message: 'This carer has allocation warnings for this time.',
      requiresConfirmation: true,
      warnings: [{ type: 'MISSING_SKILLS', message: 'Carer is missing: Hoist', severity: 'blocking' }],
    })
    expect(checkResultFromError(e)?.canForce).toBe(true)
  })

  it('other errors are not allocation checks (shown as a normal error)', () => {
    expect(checkResultFromError(new ApiError('Bad Request', 400, { message: 'A title is required' }))).toBeNull()
    expect(checkResultFromError(new Error('offline'))).toBeNull()
  })
})
