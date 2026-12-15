import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const { state } = vi.hoisted(() => {
  const user = {
    id: 'u1',
    email: 'abeeha@careadmin.local',
    firstName: 'Abeeha',
    lastName: 'Test',
    displayName: 'Abeeha Test',
    jobTitle: '',
    role: 'super_admin',
  }
  const state = {
    user,
    updateProfile: vi.fn(),
    changePassword: vi.fn(async () => ({ ok: true })),
    applyMeUser: vi.fn(),
    twoFactorEnabled: false,
    setTwoFactorEnabled: vi.fn(),
    verifyTwoFactor: vi.fn(),
    devices: [],
    revokeDevice: vi.fn(),
    trustDevice: vi.fn(),
  }
  return { state }
})

vi.mock('@/shared/lib/api-base', () => ({ getApiBaseUrl: () => 'http://api.test' }))
vi.mock('@/features/auth/store', () => ({
  useAuthStore: (sel: (s: typeof state) => unknown) => sel(state),
}))
vi.mock('@/features/auth/hooks/useAccount', () => ({
  useMe: () => ({ data: undefined, isLoading: false }),
  useLoginHistory: () => ({ data: [], isLoading: false, error: null }),
}))
vi.mock('@/features/auth/audit', () => ({ getAuditBuffer: () => [] }))
vi.mock('@/shared/lib/toast', () => ({ toastApiError: vi.fn(), toastSuccess: vi.fn() }))

import AccountPage from './AccountPage'

/**
 * ACC-1: Chrome filled the saved sign-in email into the top bar search when the Password tab
 * opened, because the password fields had no form and no username field of their own.
 */
describe('Account page password forms (ACC-1)', () => {
  beforeEach(() => state.changePassword.mockClear())

  it('the Password tab is a form with the account username, and Enter changes the password', async () => {
    render(<AccountPage />)
    await userEvent.click(screen.getByRole('tab', { name: 'Password' }))
    const form = screen.getByTestId('account-password-form')
    expect(form.tagName).toBe('FORM')

    const username = form.querySelector('[data-testid="password-form-username"]') as HTMLInputElement
    expect(username).toHaveAttribute('autocomplete', 'username')
    expect(username.value).toBe('abeeha@careadmin.local')
    expect(username).toHaveAttribute('readonly')
    expect(username).toHaveAttribute('tabindex', '-1')
    expect(username).toHaveAttribute('aria-hidden', 'true')
    expect(username.className).toContain('sr-only')

    expect(form.querySelector('#account-current-pw')).toHaveAttribute('autocomplete', 'current-password')
    expect(form.querySelector('#account-new-pw')).toHaveAttribute('autocomplete', 'new-password')

    await userEvent.type(screen.getByLabelText('Current password'), 'old-pass')
    await userEvent.type(screen.getByLabelText('New password'), 'new-pass-123')
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'new-pass-123{Enter}')
    expect(state.changePassword).toHaveBeenCalledWith('old-pass', 'new-pass-123')
  })

  it('the email change asks for the password inside a form with the account username', () => {
    render(<AccountPage />)
    const form = screen.getByTestId('account-profile-form')
    expect(form.tagName).toBe('FORM')
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'abeeha.new@careadmin.local' } })
    const pw = screen.getByLabelText('Current password')
    expect(form).toContainElement(pw)
    const username = form.querySelector('[data-testid="password-form-username"]') as HTMLInputElement
    expect(username.value).toBe('abeeha@careadmin.local')
    expect(screen.getByLabelText('Email')).toHaveAttribute('autocomplete', 'email')
  })
})
