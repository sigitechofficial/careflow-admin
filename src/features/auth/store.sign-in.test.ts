import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/shared/api/api-client'

const api = vi.hoisted(() => ({ backendLogin: vi.fn(), backendMe: vi.fn() }))
vi.mock('@/shared/lib/api-base', () => ({ getApiBaseUrl: () => 'http://api.test' }))
vi.mock('@/features/auth/api', async orig => ({ ...(await orig<object>()), ...api }))

import { useAuthStore } from './store'
import { rememberDevice } from './remembered-device'

/** SEC-1: the server locks accounts now, so this browser must not keep its own count. */
describe('signing in to the API', () => {
  beforeEach(() => {
    localStorage.clear()
    api.backendLogin.mockReset()
    api.backendMe.mockReset()
    api.backendMe.mockResolvedValue({ id: 'u', email: 'abeeha@example.test', roles: ['Admin'], roleKeys: ['ADMIN'], permissions: [] })
    useAuthStore.setState({ accessToken: null, user: null, failedByEmail: { 'abeeha@example.test': 9 } })
  })
  const login = () => useAuthStore.getState().login('Abeeha@example.test', 'pw')

  it('shows the server’s lock message, and works again as soon as the server allows it', async () => {
    api.backendLogin.mockRejectedValueOnce(new ApiError('Locked until 10:30.', 423, {}))
    expect(await login()).toEqual({ ok: false, error: 'Locked until 10:30.' })
    api.backendLogin.mockResolvedValueOnce({ accessToken: 'a.b.c', refreshToken: 'r' })
    expect(await login()).toEqual({ ok: true })
    expect(useAuthStore.getState().user?.id).toBe('u')
  })

  it('a second step: nobody is signed in yet, and a remembered device is sent', async () => {
    rememberDevice('abeeha@example.test', { token: 'device', expiresAt: new Date(Date.now() + 1000_000).toISOString() })
    const step = { step: 'SECOND_FACTOR', challengeId: 'c', methods: ['EMAIL'], trustedDeviceDays: 14, expiresAt: '' }
    api.backendLogin.mockResolvedValueOnce(step)
    expect(await login()).toEqual({ ok: false, step })
    expect(api.backendLogin).toHaveBeenCalledWith('abeeha@example.test', 'pw', 'device')
    expect(useAuthStore.getState().accessToken).toBeNull()
  })
})
