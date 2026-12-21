import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const { mutate, state } = vi.hoisted(() => ({
  mutate: vi.fn(),
  state: { users: [] as object[], mode: 'OFF', me: 'me' },
}))
const idle = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }
vi.mock('@/features/auth/store', () => ({
  useAuthStore: (sel: (s: object) => unknown) =>
    sel({ can: () => true, user: { id: state.me, role: 'super_admin', permissions: [], backendRoleKeys: ['SUPER_ADMIN'] } }),
}))
vi.mock('@/features/settings/hooks/useUsersAccess', () => ({
  useCreateOfficeUser: () => idle,
  useSendOfficeUserLink: () => idle,
  useSetOfficeUserLocations: () => idle,
  useSetOfficeUserRoles: () => idle,
  useUpdateOfficeUser: () => idle,
  useOfficeUsers: () => ({ data: state.users, isLoading: false, isError: false }),
  useOfficeUserSignInHelp: () => ({ mutate, isPending: false }),
}))
vi.mock('@/features/settings/hooks/useGeneralSettings', () => ({
  useGeneralSettings: () => ({ data: { signInSecuritySettings: { twoStepMode: state.mode } } }),
}))
vi.mock('@/features/settings/hooks/useRolesPermissions', () => ({ useIdentityRoles: () => ({ data: [] }) }))
vi.mock('@/features/settings/api/lookups-admin-api', () => ({ fetchLookupList: async () => [] }))

import { OfficeUsersPanel } from './OfficeUsersPanel'

const user = (patch: object) => ({
  id: 'u1', email: 'abeeha@example.test', username: null, firstName: 'Abeeha', lastName: 'Test', isActive: true,
  createdAt: '2026-12-01T00:00:00.000Z', roles: [], locations: [], scopeType: 'company', signInLock: null, authenticatorSetUpAt: null, ...patch,
})
const open = async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OfficeUsersPanel />
    </QueryClientProvider>,
  )
  await userEvent.click(screen.getByText('abeeha@example.test'))
}
const lock = { lockedUntil: new Date(Date.now() + 600_000).toISOString(), failedCount: 5 }

/** SEC-1: unlocking someone, and resetting their two-step sign-in. */
describe('Office users: helping someone back in', () => {
  beforeEach(() => {
    mutate.mockReset()
    Object.assign(state, { users: [], mode: 'OFF', me: 'me' })
  })

  it('a locked person is marked and can be unlocked', async () => {
    state.users = [user({ signInLock: lock })]
    await open()
    expect(screen.getByTestId('office-user-locked')).toHaveTextContent('Locked')
    await userEvent.click(screen.getByRole('button', { name: 'Unlock account' }))
    expect(mutate).toHaveBeenCalledWith({ userId: 'u1', action: 'unlock' })
  })

  it('resetting two-step sign-in asks first', async () => {
    state.users = [user({ authenticatorSetUpAt: '2026-12-16T10:00:00.000Z' })]
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Reset two-step sign-in' }))
    expect(mutate).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(mutate).toHaveBeenCalledWith({ userId: 'u1', action: 'reset-two-step' })
  })

  it('never for your own account, and nothing is shown when it isn’t needed', async () => {
    Object.assign(state, { users: [user({ signInLock: lock })], me: 'u1' })
    await open()
    expect(screen.queryByTestId('office-user-sign-in-help')).toBeNull()
  })

  it('not locked and two-step sign-in off: the page looks as before', async () => {
    state.users = [user({})]
    await open()
    expect(screen.queryByTestId('office-user-sign-in-help')).toBeNull()
  })
})
