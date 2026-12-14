import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/shared/api/api-client'
import { QuotedHoursExceededDialog, quotedHoursRefusal } from './QuotedHoursExceededDialog'

describe('RP-14 activation above the quoted hours', () => {
  it('reads the 409 and ignores other errors', () => {
    const e = new ApiError('x', 409, { code: 'QUOTED_HOURS_EXCEEDED', message: 'm', quotedHours: 10, planHours: 12, canOverride: true })
    expect(quotedHoursRefusal(e)).toEqual({ message: 'm', quotedHours: 10, planHours: 12, canOverride: true })
    expect(quotedHoursRefusal(new ApiError('x', 409, { code: 'CARE_START_NOT_READY' }))).toBeNull()
  })

  it('shows both figures and lets a manager activate with a long enough reason', async () => {
    const onOverride = vi.fn()
    render(<QuotedHoursExceededDialog refusal={{ message: 'm', quotedHours: 10, planHours: 12, canOverride: true }} onOverride={onOverride} onClose={() => undefined} />)
    expect(screen.getByText('This package is 12h a week; the client agreed 10h.')).toBeInTheDocument()
    const submit = screen.getByTestId('quoted-hours-override-submit')
    expect(submit).toBeDisabled()
    await userEvent.type(screen.getByLabelText(/Activate above the quote/), 'Assessment found more need; council agreed')
    await userEvent.click(submit)
    expect(onOverride).toHaveBeenCalledWith('Assessment found more need; council agreed')
  })

  it('offers no override without the permission', () => {
    render(<QuotedHoursExceededDialog refusal={{ message: 'm', quotedHours: 10, planHours: 12, canOverride: false }} onOverride={() => undefined} onClose={() => undefined} />)
    expect(screen.queryByTestId('quoted-hours-override-submit')).toBeNull()
  })
})
