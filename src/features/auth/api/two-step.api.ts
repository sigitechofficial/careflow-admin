import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import { postPublicJson, type SignInTokens, type TwoStepMethod } from './auth.api'

/** SEC-1: two-step sign-in (General settings › Critical Information › Sign-in security). */

export type RememberedDevice = { token: string; expiresAt: string }
export type SecondStepResult = SignInTokens & {
  trustedDevice: RememberedDevice | null
  /** Only after setting up an authenticator app at sign-in: shown once. */
  recoveryCodes?: string[]
}
export type AuthenticatorSetUp = { setUpKey: string; otpauthUrl: string }

export const emailSignInCode = (challengeId: string) =>
  postPublicJson<{ sentTo: string; expiresAt: string }>('/auth/login/email-code', { challengeId })

export const verifySignInCode = (input: {
  challengeId: string
  method: TwoStepMethod
  code: string
  rememberDevice: boolean
}) => postPublicJson<SecondStepResult>('/auth/login/verify', input)

export const beginSetUpAtSignIn = (challengeId: string) =>
  postPublicJson<AuthenticatorSetUp>('/auth/login/set-up', { challengeId })

export const confirmSetUpAtSignIn = (input: { challengeId: string; code: string; rememberDevice: boolean }) =>
  postPublicJson<SecondStepResult>('/auth/login/set-up/confirm', input)

export type MyTwoStep = {
  mode: 'OFF' | 'ADMINS_AND_MANAGERS' | 'EVERYONE'
  /** I'm asked for a code when I sign in. */
  applies: boolean
  emailCodes: boolean
  authenticatorSetUpAt: string | null
  recoveryCodesLeft: number
  trustedDeviceDays: number
  trustedDevices: Array<{ id: string; name: string; ipAddress: string | null; addedAt: string; lastUsedAt: string }>
}

const own = async <T>(path: string, init: RequestInit): Promise<T> =>
  (await apiJson<ApiEnvelope<T>>(`/auth/me/two-step${path}`, init, { retry: { maxRetries: 0 } })).data
const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) })

export const fetchMyTwoStep = (signal?: AbortSignal) => own<MyTwoStep>('', { method: 'GET', signal })
export const beginMySetUp = (proof: { currentPassword: string; code?: string }) =>
  own<AuthenticatorSetUp>('/set-up', post(proof))
export const confirmMySetUp = (code: string) => own<{ recoveryCodes: string[] }>('/set-up/confirm', post({ code }))
export const replaceMyRecoveryCodes = (proof: { currentPassword: string; code?: string }) =>
  own<{ recoveryCodes: string[] }>('/recovery-codes', post(proof))
export const forgetMyDevice = (id: string) => own<{ id: string }>(`/devices/${id}`, { method: 'DELETE' })
