import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PortalAccountStatus } from '@/features/service-user-portal/api/portal.api'

/** SET-2: General settings › Optional › Family Portal, as office staff see it on a person's portal access. */
const state = vi.hoisted(() => ({ status: null as PortalAccountStatus | null }))

vi.mock('@/features/auth/store', () => ({
  useAuthStore: (sel: (s: { can: () => boolean }) => unknown) => sel({ can: () => true }),
}))
vi.mock('@/shared/lib/toast', () => ({ toastApiError: vi.fn(), toastSuccess: vi.fn() }))
vi.mock('@/features/service-user-portal/api/portal.api', () => ({
  fetchServiceUserPortalAccount: () => Promise.resolve(state.status),
  setServiceUserPortalPassword: vi.fn(),
  upsertServiceUserPortalAccount: vi.fn(),
}))

import { ServiceUserPortalAccessSection } from './ServiceUserPortalAccessSection'

function renderSection(status: PortalAccountStatus) {
  state.status = status
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <ServiceUserPortalAccessSection serviceUserId="su-abeeha" />
    </QueryClientProvider>,
  )
}

const base: PortalAccountStatus = {
  configured: false,
  isEnabled: false,
  email: 'abeeha.daughter@example.test',
  lastLoginAt: null,
}

describe('Portal access section and the Family Portal settings', () => {
  it('portal on and authorised: no notice, access can be switched on', async () => {
    renderSection({ ...base, familyPortal: { enabled: true, sharingAuthRequired: false, sharingAuthorised: true } })
    const box = await screen.findByRole('checkbox')
    expect(box).toBeEnabled()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('portal off: says so and where; access cannot be switched on', async () => {
    renderSection({ ...base, familyPortal: { enabled: false, sharingAuthRequired: false, sharingAuthorised: true } })
    const box = await screen.findByRole('checkbox')
    expect(screen.getByTestId('family-portal-off')).toHaveTextContent('General settings › Optional')
    expect(box).toBeDisabled()
  })

  it('portal off but access still on: it can be switched off', async () => {
    renderSection({
      ...base,
      configured: true,
      isEnabled: true,
      familyPortal: { enabled: false, sharingAuthRequired: false, sharingAuthorised: true },
    })
    expect(await screen.findByRole('checkbox')).toBeEnabled()
  })

  it('authorisation required and missing: says what to add', async () => {
    renderSection({ ...base, familyPortal: { enabled: true, sharingAuthRequired: true, sharingAuthorised: false } })
    expect(await screen.findByTestId('family-portal-needs-authorisation')).toHaveTextContent('Privacy › Sharing')
  })
})
