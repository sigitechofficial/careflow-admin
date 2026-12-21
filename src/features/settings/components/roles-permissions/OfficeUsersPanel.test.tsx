import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ApiError } from '@/shared/api/api-client'
import { OfficeUsersPanel } from './OfficeUsersPanel'

const state = {
  can: () => true,
  user: { role: 'super_admin', permissions: ['roles.manage'], backendRoleKeys: ['SUPER_ADMIN'], assignedLocations: null },
}
vi.mock('@/features/auth/store', () => ({ useAuthStore: (sel: (s: typeof state) => unknown) => sel(state) }))
vi.mock('@/features/auth/org-scope', () => ({ isBranchScoped: () => false, accessibleBranchIds: () => null }))
vi.mock('@/features/settings/api/lookups-admin-api', () => ({
  fetchLookupList: async () => [{ id: 'loc-1', name: 'Greenwich' }],
}))
vi.mock('@/features/settings/hooks/useRolesPermissions', () => ({
  useIdentityRoles: () => ({
    data: [
      { name: 'Manager', isActive: true, systemKey: 'MANAGER' },
      { name: 'Registered Manager', isActive: true, systemKey: null },
      { name: 'Old role', isActive: false, systemKey: null },
    ],
  }),
}))

const api = vi.hoisted(() => ({ fetch: vi.fn(), create: vi.fn(), invite: vi.fn(), roles: vi.fn() }))
vi.mock('@/features/settings/api/users-access.api', async orig => ({
  ...(await orig<object>()),
  fetchOfficeUsers: api.fetch,
  createOfficeUser: api.create,
  sendOfficeUserInvite: api.invite,
  setOfficeUserRoles: api.roles,
}))

const user = (over: object) => ({
  id: 'u1',
  email: 'abeeha.test@example.org',
  username: null,
  firstName: 'Abeeha',
  lastName: 'Test',
  isActive: true,
  createdAt: '2026-12-16',
  roles: [{ id: 'r1', name: 'Manager' }],
  locations: [{ id: 'loc-1', name: 'Greenwich' }],
  scopeType: 'branch',
  accessGap: null,
  ...over,
})
const noAccess = new ApiError('conflict', 409, {
  code: 'OFFICE_USER_NO_ACCESS',
  canConfirm: true,
  message: 'No role is chosen, so this person could sign in but not open anything. Save anyway?',
})
const open = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OfficeUsersPanel />
    </QueryClientProvider>,
  )

describe('Office users', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.fetch.mockResolvedValue([user({}), user({ id: 'u2', email: 'two@example.org', firstName: 'Two', roles: [], locations: [], accessGap: 'NO_ROLE' })])
    api.invite.mockResolvedValue('Emailed')
  })

  it('U-4: the role filter lists every active role, also those nobody has', async () => {
    open()
    await screen.findByText('Abeeha Test')
    const options = within(screen.getByTestId('office-users-role-filter')).getAllByRole('option').map(o => o.textContent)
    expect(options).toEqual(['All roles', 'Manager (1)', 'Registered Manager (0)', 'No roles', 'No access (no role, or no branch)'])
  })

  it('U-2: marks who can sign in but see nothing, and finds them', async () => {
    open()
    expect(await screen.findByText('No access: no role')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByTestId('office-users-role-filter'), '__no_access')
    expect(screen.queryByText('Abeeha Test')).not.toBeInTheDocument()
    expect(screen.getByTestId('office-users-count')).toHaveTextContent('1 of 2 users')
  })

  it('U-2: adding someone with no role asks first, then saves when the office agrees', async () => {
    api.create.mockRejectedValueOnce(noAccess).mockResolvedValueOnce({ id: 'u3' })
    open()
    await screen.findByText('Abeeha Test')
    await userEvent.click(screen.getByTestId('users-access-add'))
    await userEvent.type(screen.getByLabelText('Email'), 'new@example.org')
    await userEvent.click(screen.getByRole('button', { name: 'Add and email them' }))
    expect(await screen.findByText(/could sign in but not open anything/)).toBeInTheDocument()
    expect(api.invite).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Save anyway' }))
    await vi.waitFor(() => expect(api.invite).toHaveBeenCalledWith('u3', { passwordGiven: false }))
    expect(api.create.mock.calls.map(c => c[0].confirmNoAccess)).toEqual([false, true])
  })
})
