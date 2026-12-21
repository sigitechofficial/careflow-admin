import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

const state = vi.hoisted(() => ({ allowInspectorLogin: true as boolean | undefined }))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/settings/general">{children}</a>,
}))
vi.mock('@/shared/lib/api-base', () => ({ getApiBaseUrl: () => 'http://api.test' }))
vi.mock('@/features/auth/store', () => ({
  useAuthStore: (sel: (s: { accessToken: string; can: () => boolean }) => unknown) =>
    sel({ accessToken: 'a.b.c', can: () => true }),
}))
vi.mock('@/features/settings/hooks/useGeneralSettings', () => ({
  useGeneralSettings: () => ({
    data: state.allowInspectorLogin === undefined ? undefined : { optionalSettings: { allowInspectorLogin: state.allowInspectorLogin } },
  }),
}))
vi.mock('@/features/employees/hooks/useTemporaryInspectors', () => ({
  useCreateTemporaryInspector: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteTemporaryInspector: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useTemporaryInspectorOptions: () => ({ data: [], isLoading: false, error: null }),
  useTemporaryInspectors: () => ({ data: [], isLoading: false, error: null }),
  useUnlockTemporaryInspector: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))
vi.mock('@/shared/lib/toast', () => ({ toastError: vi.fn(), toastSuccess: vi.fn() }))

import TempInspectorPage from './TempInspectorPage'

/** SET-2: General settings › Optional › Allow inspector login. */
describe('Temp inspector page and the Allow inspector login setting', () => {
  beforeEach(() => {
    state.allowInspectorLogin = true
  })

  it('on: Add Temporary User is offered', () => {
    render(<TempInspectorPage />)
    expect(screen.queryByTestId('inspector-login-off')).toBeNull()
    expect(screen.getByText('Add Temporary User')).toBeVisible()
  })

  it('off: says inspector login is switched off and where to turn it on; Add is not offered', () => {
    state.allowInspectorLogin = false
    render(<TempInspectorPage />)
    const notice = screen.getByTestId('inspector-login-off')
    expect(notice).toHaveTextContent('Inspector login is switched off')
    expect(notice).toHaveTextContent('General settings › Optional')
    expect(screen.getByText('Add Temporary User').closest('.hidden')).not.toBeNull()
  })

  it('settings not readable: the page works as before (the API still refuses when off)', () => {
    state.allowInspectorLogin = undefined
    render(<TempInspectorPage />)
    expect(screen.queryByTestId('inspector-login-off')).toBeNull()
  })
})
