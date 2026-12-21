import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const api = vi.hoisted(() => ({
  fetchMyTwoStep: vi.fn(),
  beginMySetUp: vi.fn(),
  confirmMySetUp: vi.fn(),
  replaceMyRecoveryCodes: vi.fn(),
  forgetMyDevice: vi.fn(),
}))
vi.mock('@/features/auth/api/two-step.api', () => api)
vi.mock('@/shared/lib/toast', () => ({ toastApiError: vi.fn(), toastSuccess: vi.fn() }))

import { TwoStepPanel } from './TwoStepPanel'

const status = (patch = {}) => ({
  mode: 'EVERYONE',
  applies: true,
  emailCodes: true,
  authenticatorSetUpAt: null,
  recoveryCodesLeft: 0,
  trustedDeviceDays: 14,
  trustedDevices: [],
  ...patch,
})
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TwoStepPanel email="abeeha@example.test" />
    </QueryClientProvider>,
  )

/** SEC-1: My account › Two-step sign-in. */
describe('My account › Two-step sign-in', () => {
  beforeEach(() => Object.values(api).forEach(f => f.mockReset()))

  it('switched off for the organisation: says so and offers nothing', async () => {
    api.fetchMyTwoStep.mockResolvedValue(status({ mode: 'OFF', applies: false }))
    show()
    expect(await screen.findByText(/switched off for your organisation/)).toBeVisible()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('sets up an app with the password, then shows the recovery codes once', async () => {
    api.fetchMyTwoStep.mockResolvedValue(status())
    api.beginMySetUp.mockResolvedValue({ setUpKey: 'ABCDEFGH', otpauthUrl: 'otpauth://totp/x' })
    api.confirmMySetUp.mockResolvedValue({ recoveryCodes: ['AAAAA-BBBBB'] })
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Set up an authenticator app' }))
    await userEvent.type(screen.getByLabelText('Current password'), 'pw')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(api.beginMySetUp).toHaveBeenCalledWith({ currentPassword: 'pw' })
    await userEvent.type(await screen.findByLabelText(/Enter the 6-digit code/), '123456')
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(await screen.findByText('AAAAA-BBBBB')).toBeVisible()
    await userEvent.click(screen.getByLabelText('I have saved my recovery codes'))
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByText('AAAAA-BBBBB')).toBeNull()
  })

  it('an app already set up: changing it needs a code as well, and remembered devices can be removed', async () => {
    api.fetchMyTwoStep.mockResolvedValue(
      status({
        authenticatorSetUpAt: '2026-12-16T10:00:00.000Z',
        recoveryCodesLeft: 2,
        trustedDevices: [{ id: 'd1', name: 'Chrome on Windows', ipAddress: null, addedAt: '2026-12-16T10:00:00.000Z', lastUsedAt: '2026-12-16T10:00:00.000Z' }],
      }),
    )
    api.forgetMyDevice.mockResolvedValue({ id: 'd1' })
    show()
    expect(await screen.findByText(/Recovery codes left: 2/)).toHaveTextContent('Create new ones soon')
    await userEvent.click(screen.getByRole('button', { name: 'Remove Chrome on Windows' }))
    expect(api.forgetMyDevice.mock.calls[0]?.[0]).toBe('d1')
    await userEvent.click(screen.getByRole('button', { name: 'New recovery codes' }))
    await userEvent.type(screen.getByLabelText('Current password'), 'pw')
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })
})
