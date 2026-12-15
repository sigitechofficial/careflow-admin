import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/shared/api/api-client'
import { duplicatePersonRefusal } from '@/features/service-users/utils/duplicate-person'
import { NhsNumberDuplicateDialog } from './NhsNumberDuplicateDialog'

const body = (canConfirm?: boolean) => ({
  code: 'DUPLICATE_SERVICE_USER',
  message: 'A person with the same NHS number already exists.',
  matches: [{ id: 'su-2', name: 'Abeeha Journey', dateOfBirth: null, postcode: null, status: 'Active', reasons: ['NHS_NUMBER'], strong: true }],
  otherBranchMatches: 0,
  ...(canConfirm === undefined ? {} : { canConfirm }),
})

describe('SU-2 duplicate NHS number', () => {
  it('reads canConfirm from the refusal (older servers: confirmable)', () => {
    expect(duplicatePersonRefusal(new ApiError('dup', 409, body()))?.canConfirm).toBe(true)
    expect(duplicatePersonRefusal(new ApiError('dup', 409, body(false)))?.canConfirm).toBe(false)
  })

  it('warn: names the other person and offers save anyway', async () => {
    const onSaveAnyway = vi.fn()
    render(
      <NhsNumberDuplicateDialog
        refusal={duplicatePersonRefusal(new ApiError('dup', 409, body(true)))}
        onSaveAnyway={onSaveAnyway}
        onCancel={() => {}}
      />,
    )
    expect(screen.getByRole('link', { name: 'Abeeha Journey' })).toHaveAttribute('href', '/service-users/su-2/view')
    await userEvent.click(screen.getByRole('button', { name: /save anyway/ }))
    expect(onSaveAnyway).toHaveBeenCalled()
  })

  it('refuse: no save anyway', () => {
    render(
      <NhsNumberDuplicateDialog
        refusal={duplicatePersonRefusal(new ApiError('dup', 409, body(false)))}
        onSaveAnyway={() => {}}
        onCancel={() => {}}
      />,
    )
    expect(screen.queryByRole('button', { name: /save anyway/ })).toBeNull()
  })
})
