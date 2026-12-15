import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ShiftLoginStatus } from '@/features/employees/types'

/** SET-2: General settings › Restrict login to shift times, on a carer's Sign-in access. */
const setOverride = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))
vi.mock('@/features/employees/api/staff-sign-in-access.api', () => ({
  setShiftLoginOverride: setOverride,
  fetchSignInAccess: vi.fn(),
  setSignInAccess: vi.fn(),
}))
vi.mock('@/shared/lib/toast', () => ({ toastApiError: vi.fn(), toastSuccess: vi.fn() }))

import { ShiftLoginPanel } from './ShiftLoginPanel'

function show(status: ShiftLoginStatus, canManage = true) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ShiftLoginPanel employeeId="emp-abeeha" name="Abeeha" status={status} canManage={canManage} />
    </QueryClientProvider>,
  )
}

const base: ShiftLoginStatus = { restricted: true, overrideUntil: null, overrideReason: null, lastRefused: null }

describe('Shift sign-in panel', () => {
  it('shift times off and no override: nothing shown', () => {
    show({ ...base, restricted: false })
    expect(screen.queryByTestId('shift-login-panel')).toBeNull()
  })

  it('says why the last sign-in was refused, with what the carer was told', () => {
    show({
      ...base,
      lastRefused: { at: '2026-12-15T07:00:00Z', reason: 'NO_VISITS_TODAY', message: 'You have no visits today…' },
    })
    const note = screen.getByTestId('shift-login-last-refused')
    expect(note).toHaveTextContent('because they had no visits that day')
    expect(note).toHaveTextContent('They were told: “You have no visits today…”')
  })

  it('letting the carer in for 2 hours sends the time and the reason', async () => {
    show(base)
    fireEvent.change(screen.getByLabelText('Reason for letting them sign in'), { target: { value: 'Abeeha extra visit' } })
    fireEvent.click(screen.getByRole('button', { name: '2 hours' }))
    await waitFor(() => expect(setOverride).toHaveBeenCalled())
    const [id, body] = setOverride.mock.calls[0] as [string, { until: string; reason?: string }]
    expect(id).toBe('emp-abeeha')
    expect(body.reason).toBe('Abeeha extra visit')
    const hours = (new Date(body.until).getTime() - Date.now()) / 3_600_000
    expect(hours).toBeGreaterThan(1.9)
    expect(hours).toBeLessThanOrEqual(2)
  })

  it('an override in place: shown with End now', async () => {
    setOverride.mockClear()
    show({ ...base, overrideUntil: '2026-12-15T18:00:00Z', overrideReason: 'Abeeha extra visit' })
    expect(screen.getByTestId('shift-login-override')).toHaveTextContent('Abeeha can sign in outside shift times until')
    fireEvent.click(screen.getByRole('button', { name: 'End now' }))
    await waitFor(() => expect(setOverride).toHaveBeenCalledWith('emp-abeeha', { until: null, reason: undefined }))
  })

  it('without permission to change: the note only', () => {
    show(base, false)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
