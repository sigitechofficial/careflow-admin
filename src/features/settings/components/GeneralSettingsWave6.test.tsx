import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'

const save = vi.hoisted(() => vi.fn())
const keep = vi.hoisted(() => vi.fn())
const state = vi.hoisted(() => ({ settings: {} as Record<string, unknown>, can: true }))
vi.mock('@/shared/lib/toast', () => ({ toastSuccess: vi.fn(), toastApiError: vi.fn() }))
vi.mock('@/features/auth/store', () => ({ useAuthStore: (pick: (s: unknown) => unknown) => pick({ can: () => state.can }) }))
vi.mock('@/features/settings/hooks/useGeneralSettings', () => ({
  useGeneralSettings: () => ({ data: state.settings, isLoading: false, error: null }),
  useUpdateGeneralSettings: () => ({ mutateAsync: save, isPending: false }),
}))
vi.mock('@/features/service-users/care-start/useCareStart', () => ({
  useKeepServiceUserRecord: () => ({ mutateAsync: keep, isPending: false }),
}))

import { ServiceUserRecordNotice } from '@/features/service-users/components/ServiceUserRecordNotice'
import { GeneralSettingsGeneralPanel } from './GeneralSettingsGeneralPanel'
import { GeneralSettingsPrivacyPanel } from './GeneralSettingsPrivacyPanel'

const row = (label: string) => screen.getByText(label).closest('[data-setting-row]') as HTMLElement

describe('SET-2 wave 6 settings', () => {
  beforeEach(() => {
    state.can = true
    save.mockReset().mockImplementation(async () => state.settings)
    keep.mockReset().mockResolvedValue({})
    state.settings = {
      handoverReportLastHours: 12,
      archiveServiceUsersEnabled: false,
      archiveServiceUserAfterMonths: 3,
      timeDisplayFormat: 'HH_MM',
      timezone: 'Europe/London',
      privacySettings: {
        nonActiveReviewEnabled: false,
        nonActiveServiceUserDays: 60,
        notifyInternalMessage: true,
        notifyEmail: false,
        sensitiveViewerRoles: [],
      },
    }
  })

  it('archiving starts off; the months open when it is switched on', async () => {
    render(<GeneralSettingsGeneralPanel />)
    const months = screen.getByLabelText('Archive after')
    expect(months).toBeDisabled()
    fireEvent.click(within(row('Archive people who have left care')).getByRole('switch'))
    expect(months).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: /save/i }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0]![0]).toMatchObject({ archiveServiceUsersEnabled: true, archiveServiceUserAfterMonths: 3 })
  })

  it('the review reminder starts off and is saved with its days', async () => {
    render(<GeneralSettingsPrivacyPanel />)
    const days = screen.getByLabelText('Days after leaving care before a review reminder')
    expect(days).toBeDisabled()
    fireEvent.click(within(row('Remind us to review the records of people who have left care')).getByRole('switch'))
    fireEvent.change(days, { target: { value: '90' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0]![0]).toMatchObject({ privacyNonActiveReviewEnabled: true, privacyNonActiveServiceUserDays: 90 })
  })

  it('an archived person can be restored, by someone who may change their status', async () => {
    const { rerender } = render(<ServiceUserRecordNotice serviceUserId="a" name="Abeeha" archivedAt="2026-12-16T01:15:00Z" />)
    expect(screen.getByText(/Archived on 16\/12\/2026/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Restore record' }))
    await waitFor(() => expect(keep).toHaveBeenCalledTimes(1))
    state.can = false
    rerender(<ServiceUserRecordNotice serviceUserId="a" name="Abeeha" recordReviewDueAt="2026-12-16T01:15:00Z" />)
    expect(screen.getByText(/Record to review/)).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
    rerender(<ServiceUserRecordNotice serviceUserId="a" name="Abeeha" />)
    expect(screen.queryByTestId('service-user-record-notice')).toBeNull()
  })
})
