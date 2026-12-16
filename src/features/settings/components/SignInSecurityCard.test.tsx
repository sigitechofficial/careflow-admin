import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const { mutateAsync, settings, perms } = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  perms: { settingsEditor: true },
  settings: {
    criticalInformationSettings: { generateActions: true, memorableAnswerRequired: false, lockdownWebAccess: false, lockdownCareAppAccess: false },
    signInSecuritySettings: { lockEnabled: true, lockAfterAttempts: 5, lockMinutes: 15, lockEmailPerson: true, twoStepMode: 'OFF', twoStepEmailCodes: true, twoStepTrustedDeviceDays: 14 },
    fieldStatus: { criticalMemorableAnswerRequired: 'COMING_SOON' },
  },
}))
vi.mock('@/features/settings/hooks/useGeneralSettings', () => ({
  useGeneralSettings: () => ({ data: settings, isLoading: false, error: null }),
  useUpdateGeneralSettings: () => ({ mutateAsync, isPending: false }),
}))
vi.mock('@/features/auth/store', () => ({
  useAuthStore: (sel: (s: { can: (p: string) => boolean }) => unknown) =>
    sel({ can: p => p !== 'settings.general.update' || perms.settingsEditor }),
}))
vi.mock('@/shared/lib/toast', () => ({ toastSuccess: vi.fn(), toastApiError: vi.fn(), toastError: vi.fn() }))

import { GeneralSettingsCriticalInformationPanel } from './GeneralSettingsCriticalInformationPanel'

/** SEC-1: General settings › Critical Information › Sign-in security. */
describe('Sign-in security card', () => {
  beforeEach(() => {
    perms.settingsEditor = true
    mutateAsync.mockReset()
    mutateAsync.mockImplementation(async () => settings)
  })

  it('two-step sign-in starts off; switching it on shows its choices and saves them', async () => {
    render(<GeneralSettingsCriticalInformationPanel />)
    expect(screen.getByLabelText('Two-step sign-in')).toHaveValue('OFF')
    expect(screen.queryByText('Allow codes by email')).toBeNull()
    await userEvent.selectOptions(screen.getByLabelText('Two-step sign-in'), 'ADMINS_AND_MANAGERS')
    await userEvent.selectOptions(screen.getByLabelText('Remember a device'), '0')
    await userEvent.selectOptions(screen.getByLabelText('Locked for'), '60')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ twoStepMode: 'ADMINS_AND_MANAGERS', twoStepEmailCodes: true, twoStepTrustedDeviceDays: 0, signInLockMinutes: 60, signInLockEnabled: true }),
    )
  })

  it('the memorable answer stays Coming soon', () => {
    render(<GeneralSettingsCriticalInformationPanel />)
    expect(screen.getByText('Memorable answer required').closest('[data-setting-row]')).toHaveTextContent('Coming soon')
  })

  it('someone who can’t edit General settings can’t change them, and they aren’t sent', async () => {
    perms.settingsEditor = false
    render(<GeneralSettingsCriticalInformationPanel />)
    expect(screen.getByLabelText('Two-step sign-in')).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(mutateAsync.mock.calls[0]?.[0]).not.toHaveProperty('twoStepMode')
  })
})
