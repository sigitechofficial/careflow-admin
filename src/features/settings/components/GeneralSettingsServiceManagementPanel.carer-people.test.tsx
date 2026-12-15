import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/** SET-2: General settings › Service management › Restrict carers to the people they are booked to visit. */
const { mutateAsync, settings } = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  settings: {
    enhancedRegularActionChecks: true,
    showRegularActionsInDailyList: true,
    allowFastAction: true,
    actionsDefaultView: 'TASK_LIST',
    appDefaultToObservationsTab: true,
    allocateEmployeeBy: 'FLOOR',
    restrictCarerToAllocatedServiceUsers: false,
    restrictLoginToShiftTimes: false,
    preventCarerWebLogin: false,
    shiftAccessMinutesBefore: 60,
    shiftAccessMinutesAfter: 30,
    carerPeopleLookaheadDays: 14,
    carePlanMinFieldsToPublish: 0,
    assessmentBookingInPast: 'WARN',
  } as Record<string, unknown>,
}))
vi.mock('@/features/settings/hooks/useGeneralSettings', () => ({
  useGeneralSettings: () => ({ data: settings, isLoading: false, error: null }),
  useUpdateGeneralSettings: () => ({ mutateAsync, isPending: false }),
}))
vi.mock('@/features/auth/store', () => ({ useAuthStore: (sel: (s: { can: () => boolean }) => unknown) => sel({ can: () => true }) }))
vi.mock('@/shared/lib/toast', () => ({ toastSuccess: vi.fn(), toastApiError: vi.fn() }))

import { GeneralSettingsServiceManagementPanel } from './GeneralSettingsServiceManagementPanel'

describe('Restrict carers to the people they are booked to visit', () => {
  beforeEach(() => {
    mutateAsync.mockReset()
    mutateAsync.mockImplementation(async () => settings)
  })

  it('shows the switch and the next-days setting (14 by default), and saves the days within 0 to 28', async () => {
    render(<GeneralSettingsServiceManagementPanel />)
    expect(screen.getByText('Restrict carers to the people they are booked to visit')).toBeInTheDocument()
    const days = screen.getByLabelText('Also show people the carer visits in the next')
    expect(days).toHaveValue(14)
    fireEvent.change(days, { target: { value: '40' } })
    expect(days).toHaveValue(28)
    fireEvent.change(days, { target: { value: '0' } })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ carerPeopleLookaheadDays: 0 }))
  })
})
