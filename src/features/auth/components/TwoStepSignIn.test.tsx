import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { SignInStep } from '@/features/auth/api'
import { ApiError } from '@/shared/api/api-client'

const api = vi.hoisted(() => ({
  emailSignInCode: vi.fn(),
  verifySignInCode: vi.fn(),
  beginSetUpAtSignIn: vi.fn(),
  confirmSetUpAtSignIn: vi.fn(),
}))
vi.mock('@/features/auth/api/two-step.api', () => api)

import { TwoStepSignIn } from './TwoStepSignIn'
import { rememberedDeviceToken } from '@/features/auth/remembered-device'

/** SEC-1: the second step of signing in. */
const EMAIL = 'abeeha@example.test'
const later = new Date(Date.now() + 86_400_000).toISOString()
const step = (patch: Partial<SignInStep> = {}): SignInStep => ({
  step: 'SECOND_FACTOR',
  challengeId: 'c1',
  methods: ['EMAIL'],
  emailHint: 'ab•••@example.test',
  trustedDeviceDays: 14,
  expiresAt: later,
  ...patch,
})
function show(s: SignInStep) {
  const onSignedIn = vi.fn(async () => undefined)
  const onStartAgain = vi.fn()
  render(<TwoStepSignIn step={s} email={EMAIL} onSignedIn={onSignedIn} onStartAgain={onStartAgain} />)
  return { onSignedIn, onStartAgain }
}

describe('two-step sign-in screen', () => {
  beforeEach(() => {
    localStorage.clear()
    Object.values(api).forEach(f => f.mockReset())
    api.emailSignInCode.mockResolvedValue({ sentTo: 'ab•••@example.test', expiresAt: later })
  })

  it('email only: the code is sent straight away, once; a right code signs in and remembers the device when asked', async () => {
    const tokens = { accessToken: 'a', refreshToken: 'r', trustedDevice: { token: 'device', expiresAt: later } }
    api.verifySignInCode.mockResolvedValue(tokens)
    const { onSignedIn } = show(step())
    expect(await screen.findByText(/We’ve emailed a 6-digit code to ab•••@example.test/)).toBeVisible()
    expect(api.emailSignInCode).toHaveBeenCalledTimes(1)
    await userEvent.type(screen.getByLabelText('Code'), '123456')
    await userEvent.click(screen.getByLabelText(/for 14 days/))
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(api.verifySignInCode).toHaveBeenCalledWith({ challengeId: 'c1', method: 'EMAIL', code: '123456', rememberDevice: true })
    expect(onSignedIn).toHaveBeenCalledWith(tokens)
    expect(rememberedDeviceToken('Abeeha@Example.test')).toBe('device')
  })

  it('with an app: asks for its code first, emails nothing until chosen, and offers a recovery code', async () => {
    show(step({ methods: ['TOTP', 'EMAIL', 'RECOVERY'], trustedDeviceDays: 0 }))
    expect(screen.getByText(/Open your authenticator app/)).toBeVisible()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(api.emailSignInCode).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Use a recovery code' }))
    expect(screen.getByLabelText('Recovery code')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Email me a code' }))
    expect(api.emailSignInCode).toHaveBeenCalledTimes(1)
  })

  it('a wrong code stays here; a locked account or a timed-out sign-in goes back with the reason', async () => {
    api.verifySignInCode.mockRejectedValueOnce(new ApiError('That code isn’t right.', 401, { code: 'WRONG_CODE' }))
    api.verifySignInCode.mockRejectedValueOnce(new ApiError('Locked until 10:30.', 423, { code: 'ACCOUNT_LOCKED' }))
    const { onStartAgain } = show(step({ methods: ['TOTP'] }))
    await userEvent.type(screen.getByLabelText('Code'), '000000')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('That code isn’t right.')
    expect(onStartAgain).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(onStartAgain).toHaveBeenCalledWith('Locked until 10:30.')
  })

  it('set-up at sign-in: not signed in until the recovery codes are saved', async () => {
    api.beginSetUpAtSignIn.mockResolvedValue({ setUpKey: 'ABCDEFGH', otpauthUrl: 'otpauth://totp/x' })
    const result = { accessToken: 'a', refreshToken: 'r', trustedDevice: null, recoveryCodes: ['AAAAA-BBBBB'] }
    api.confirmSetUpAtSignIn.mockResolvedValue(result)
    const { onSignedIn } = show(step({ step: 'SECOND_FACTOR_ENROL', methods: [] }))
    expect(await screen.findByTestId('two-step-key')).toHaveTextContent('ABCD EFGH')
    await userEvent.type(screen.getByLabelText(/Enter the 6-digit code/), '123456')
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(await screen.findByText('AAAAA-BBBBB')).toBeVisible()
    const go = screen.getByRole('button', { name: 'Continue to CareFlow' })
    expect(go).toBeDisabled()
    expect(onSignedIn).not.toHaveBeenCalled()
    await userEvent.click(screen.getByLabelText('I have saved my recovery codes'))
    await userEvent.click(go)
    expect(onSignedIn).toHaveBeenCalledWith(result)
  })
})
