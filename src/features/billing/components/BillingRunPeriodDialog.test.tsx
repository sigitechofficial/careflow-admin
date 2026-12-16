import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/shared/api/api-client'
import { BillingRunPeriodDialog, billingPeriodError } from './BillingRunPeriodDialog'

describe('BillingRunPeriodDialog (BL-1)', () => {
  it('checks the dates', () => {
    expect(billingPeriodError('2026-11-30', '2026-11-01')).toBe('The end date must be on or after the start date.')
    expect(billingPeriodError('', '2026-11-01')).toBe('Choose a start date and an end date.')
    expect(billingPeriodError('2026-11-01', '2026-11-01')).toBeNull()
  })

  it('shows why the server refused the run and stays open', async () => {
    const onOpenChange = vi.fn()
    const onSubmit = vi.fn().mockRejectedValue(new ApiError('Period end must be on or after period start', 400))
    render(<BillingRunPeriodDialog open onOpenChange={onOpenChange} title="New invoice run" description="d" onSubmit={onSubmit} />)
    fireEvent.click(screen.getByRole('button', { name: 'Create run' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Period end must be on or after period start'))
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})
