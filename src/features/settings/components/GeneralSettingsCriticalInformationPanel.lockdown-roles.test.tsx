import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/** SET-2: General settings › Critical information › Emergency lockdown › Roles that can sign in during a lockdown. */
const { mutateAsync, settings, toastError } = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  toastError: vi.fn(),
  settings: {
    criticalInformationSettings: {
      generateActions: true,
      memorableAnswerRequired: false,
      lockdownWebAccess: false,
      lockdownCareAppAccess: false,
      lockdownWebRoles: ['SUPER_ADMIN', 'ADMIN'] as string[],
    },
  },
}))
vi.mock('@/features/settings/hooks/useGeneralSettings', () => ({
  useGeneralSettings: () => ({ data: settings, isLoading: false, error: null }),
  useUpdateGeneralSettings: () => ({ mutateAsync, isPending: false }),
}))
vi.mock('@/features/auth/store', () => ({ useAuthStore: (sel: (s: { can: () => boolean }) => unknown) => sel({ can: () => true }) }))
vi.mock('@/shared/lib/toast', () => ({ toastSuccess: vi.fn(), toastApiError: vi.fn(), toastError }))

import { GeneralSettingsCriticalInformationPanel } from './GeneralSettingsCriticalInformationPanel'

describe('Roles that can sign in during a lockdown', () => {
  beforeEach(() => {
    mutateAsync.mockReset()
    mutateAsync.mockImplementation(async () => settings)
    toastError.mockReset()
  })

  it('shows the saved roles, names them on the website switch, and saves them', async () => {
    settings.criticalInformationSettings.lockdownWebRoles = ['SUPER_ADMIN', 'ADMIN']
    render(<GeneralSettingsCriticalInformationPanel />)
    expect(screen.getByTestId('lockdown-web-roles')).toHaveTextContent('Super Admin')
    expect(screen.getByText('Lock down the website (Super Admin and Admin can still sign in)')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ criticalLockdownWebRoles: ['SUPER_ADMIN', 'ADMIN'] }),
    )
  })

  it('no roles chosen: says why and does not save', async () => {
    settings.criticalInformationSettings.lockdownWebRoles = []
    render(<GeneralSettingsCriticalInformationPanel />)
    expect(screen.getByRole('alert')).toHaveTextContent('nobody could sign in to the website during a lockdown')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(mutateAsync).not.toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledWith('Not saved', expect.stringContaining('Choose at least one role'))
  })
})
