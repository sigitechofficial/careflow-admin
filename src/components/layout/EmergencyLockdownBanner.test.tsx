import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

/** SET-2: General settings › Critical information › Emergency lockdown. */
const state = vi.hoisted(() => ({
  role: 'admin' as string,
  web: false,
  app: false,
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/settings/general">{children}</a>,
}))
vi.mock('@/features/auth/store', () => ({
  useAuthStore: (sel: (s: { user: { role: string }; can: () => boolean }) => unknown) =>
    sel({ user: { role: state.role }, can: () => true }),
}))
vi.mock('@/features/settings/hooks/useGeneralSettings', () => ({
  useGeneralSettings: (enabled: boolean) => ({
    data: enabled
      ? { criticalInformationSettings: { lockdownWebAccess: state.web, lockdownCareAppAccess: state.app } }
      : undefined,
  }),
}))

import { EmergencyLockdownBanner } from './EmergencyLockdownBanner'

describe('Emergency lockdown banner', () => {
  beforeEach(() => {
    state.role = 'admin'
    state.web = false
    state.app = false
  })

  it('both off: nothing shown', () => {
    render(<EmergencyLockdownBanner />)
    expect(screen.queryByTestId('emergency-lockdown-banner')).toBeNull()
  })

  it('web on: says only Super Admins and Admins can use the website', () => {
    state.web = true
    render(<EmergencyLockdownBanner />)
    const banner = screen.getByTestId('emergency-lockdown-banner')
    expect(banner).toHaveTextContent('Emergency lockdown is on.')
    expect(banner).toHaveTextContent('Only Super Admins and Admins can use the website.')
  })

  it('app on: says nobody can sign in to the Care app', () => {
    state.app = true
    render(<EmergencyLockdownBanner />)
    expect(screen.getByTestId('emergency-lockdown-banner')).toHaveTextContent('Nobody can sign in to the Care app.')
  })

  it('both on: says both', () => {
    state.web = true
    state.app = true
    render(<EmergencyLockdownBanner />)
    expect(screen.getByTestId('emergency-lockdown-banner')).toHaveTextContent(
      'Only Super Admins and Admins can use the website, and nobody can use the Care app.',
    )
  })

  it('not shown to temporary inspectors', () => {
    state.role = 'temporary_inspector'
    state.web = true
    render(<EmergencyLockdownBanner />)
    expect(screen.queryByTestId('emergency-lockdown-banner')).toBeNull()
  })
})
