import { getApiBaseUrl } from '@/shared/lib/api-base'
import { ApiError, apiJson, formatApiErrorMessage, type ApiEnvelope } from '@/shared/api/api-client'
import { fetchWithResilience } from '@/shared/api/http-client'

function nestErrorMessage(body: unknown, fallback: string): string {
  if (typeof body !== 'object' || body === null) return fallback
  const m = (body as { message?: unknown }).message
  if (typeof m === 'string') return m
  if (Array.isArray(m)) return m.map(String).join('; ')
  return fallback
}

export type BackendMeUser = {
  id: string
  email: string
  roles: string[]
  /** System keys of the built-in roles held (QA-V4-001): the only role identity used for privilege. */
  roleKeys?: string[]
  permissions: string[]
  accountKind?: 'user' | 'temporary_inspector' | 'service_user'
  serviceUserId?: string
  preferredName?: string | null
  profilePhotoUrl?: string | null
  firstName?: string
  lastName?: string
  username?: string
  /** null/undefined = all locations; string[] = restrict header picker */
  assignedLocationIds?: string[] | null
  /** Assigned branches with names for header label (null when unrestricted) */
  assignedLocations?: Array<{ id: string; name: string }> | null
  /** platform | company | branch — from Nest org-scope */
  scopeType?: 'platform' | 'company' | 'branch'
  /** Temporary inspector sessions: chosen service users (empty = all) and when the access ends. */
  inspectorAccess?: { serviceUserIds: string[]; validTo: string } | null
}

export type LoginHistoryRow = {
  id: string
  userId: string | null
  email: string
  event: string
  status: string
  failureReason: string | null
  ipAddress: string | null
  userAgent: string | null
  createdAt: string
}

function parseJsonEnvelope<T>(body: unknown): ApiEnvelope<T> {
  if (typeof body !== 'object' || body === null || !('data' in body)) {
    throw new Error('Unexpected API response')
  }
  return body as ApiEnvelope<T>
}

async function readJsonResponse(res: Response): Promise<unknown> {
  const text = await res.text()
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    return {}
  }
}

export type SignInTokens = { accessToken: string; refreshToken: string }
export type TwoStepMethod = 'TOTP' | 'EMAIL' | 'RECOVERY'

/** SEC-1: the password was right, and a second step is needed before any tokens are given. */
export type SignInStep = {
  step: 'SECOND_FACTOR' | 'SECOND_FACTOR_ENROL'
  challengeId: string
  methods: TwoStepMethod[]
  emailHint?: string
  trustedDeviceDays: number
  expiresAt: string
}

/** Public POST (no Bearer) that answers with data. Throws `ApiError` with the HTTP status and body. */
export async function postPublicJson<T>(path: string, payload: Record<string, unknown>): Promise<T> {
  const base = getApiBaseUrl()
  if (!base) throw new Error('VITE_API_BASE_URL is not set')
  const res = await fetchWithResilience(
    `${base}${path}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    },
    { retry: { maxRetries: 0 } },
  )
  const body: unknown = await readJsonResponse(res)
  if (!res.ok) throw new ApiError(nestErrorMessage(body, res.statusText || 'Request failed'), res.status, body)
  return parseJsonEnvelope<T>(body).data
}

/** Public POST /auth/login (no Bearer): tokens, or the second step. The server locks the account after wrong passwords. */
export function backendLogin(email: string, password: string, trustedDevice?: string): Promise<SignInTokens | SignInStep> {
  return postPublicJson('/auth/login', { email, password, ...(trustedDevice ? { trustedDevice } : {}) })
}

/** Public POST /auth/login/temporary-inspector â€” no Bearer. */
export async function backendTemporaryInspectorLogin(
  username: string,
  password: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  const base = getApiBaseUrl()
  if (!base) throw new Error('VITE_API_BASE_URL is not set')

  const res = await fetchWithResilience(
    `${base}/auth/login/temporary-inspector`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ username: username.trim(), password }),
    },
    { retry: { maxRetries: 0 } },
  )

  const body: unknown = await readJsonResponse(res)

  if (!res.ok) {
    throw new Error(nestErrorMessage(body, res.statusText || 'Login failed'))
  }

  const env = parseJsonEnvelope<{ accessToken: string; refreshToken: string }>(body)
  return env.data
}

/** Public POST /auth/service-user/login — no Bearer. */
export async function backendServiceUserPortalLogin(
  email: string,
  password: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  const base = getApiBaseUrl()
  if (!base) throw new Error('VITE_API_BASE_URL is not set')

  const res = await fetchWithResilience(
    `${base}/auth/service-user/login`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: email.trim(), password }),
    },
    { retry: { maxRetries: 0 } },
  )

  const body: unknown = await readJsonResponse(res)

  if (!res.ok) {
    throw new Error(nestErrorMessage(body, res.statusText || 'Login failed'))
  }

  const env = parseJsonEnvelope<{ accessToken: string; refreshToken: string }>(body)
  return env.data
}

/** GET /auth/me with Bearer access token. */
export async function backendMe(accessToken: string): Promise<BackendMeUser> {
  const base = getApiBaseUrl()
  if (!base) throw new Error('VITE_API_BASE_URL is not set')

  const res = await fetchWithResilience(
    `${base}/auth/me`,
    {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
    },
    {},
  )

  const body: unknown = await readJsonResponse(res)

  if (!res.ok) {
    throw new Error(nestErrorMessage(body, res.statusText || 'Session check failed'))
  }

  const env = parseJsonEnvelope<BackendMeUser>(body)
  return env.data
}

/** POST /auth/refresh with current refresh token. */
export async function backendRefresh(
  refreshToken: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  const base = getApiBaseUrl()
  if (!base) throw new Error('VITE_API_BASE_URL is not set')

  const res = await fetchWithResilience(
    `${base}/auth/refresh`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refreshToken }),
    },
    { retry: { maxRetries: 0 } },
  )

  const body: unknown = await readJsonResponse(res)

  if (!res.ok) {
    // The status tells a real sign-out (401) from a network or server hiccup (keep the person signed in).
    throw new ApiError(nestErrorMessage(body, res.statusText || 'Refresh failed'), res.status, body)
  }

  const env = parseJsonEnvelope<{ accessToken: string; refreshToken: string }>(body)
  return env.data
}

/** POST /auth/logout: signs out this browser only (the person stays signed in on their other devices). */
export async function backendLogout(accessToken: string): Promise<void> {
  const base = getApiBaseUrl()
  if (!base) return
  await fetchWithResilience(
    `${base}/auth/logout`,
    { method: 'POST', headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` } },
    { retry: { maxRetries: 0 } },
  )
}

/** POST /auth/change-password */
export async function backendChangePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await apiJson<ApiEnvelope<Record<string, never>>>(
    '/auth/change-password',
    {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    },
    { retry: { maxRetries: 0 } },
  )
}

/**
 * Public POST (no Bearer) for the password-reset flow. Throws `ApiError` with the HTTP status
 * so pages can map 400 / 429 to specific copy.
 */
async function postPublicAuth(path: string, payload: Record<string, string>): Promise<void> {
  const base = getApiBaseUrl()
  if (!base) throw new Error('VITE_API_BASE_URL is not set')

  const res = await fetchWithResilience(
    `${base}${path}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    },
    { retry: { maxRetries: 0 } },
  )

  if (!res.ok) {
    const body: unknown = await readJsonResponse(res)
    throw new ApiError(formatApiErrorMessage(body, res.statusText || 'Request failed'), res.status, body)
  }
}

/** Public POST /auth/forgot-password — always 200 on the server (never reveals if the account exists). */
export async function backendForgotPassword(email: string): Promise<void> {
  await postPublicAuth('/auth/forgot-password', { email: email.trim() })
}

/** Which sign-ins a set-password link covered: the office website, the Care app, or both (one password). */
export type PasswordSetFor = Array<'website' | 'app'>

/**
 * Public POST /auth/reset-password with the one-time token from the emailed link (a reset, or a welcome email's
 * "Choose my password"). Returns which sign-ins now use the new password.
 */
export async function backendResetPassword(token: string, newPassword: string): Promise<PasswordSetFor> {
  const base = getApiBaseUrl()
  if (!base) throw new Error('VITE_API_BASE_URL is not set')
  const res = await fetchWithResilience(
    `${base}/auth/reset-password`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ token, newPassword }),
    },
    { retry: { maxRetries: 0 } },
  )
  const body: unknown = await readJsonResponse(res)
  if (!res.ok) throw new ApiError(formatApiErrorMessage(body, res.statusText || 'Request failed'), res.status, body)
  const accounts = (body as { data?: { accounts?: unknown } } | null)?.data?.accounts
  return Array.isArray(accounts) ? accounts.filter((a): a is 'website' | 'app' => a === 'website' || a === 'app') : ['website']
}

/** PATCH /auth/me */
export async function backendUpdateProfile(patch: {
  firstName?: string
  lastName?: string
  /** New sign-in email — the server requires currentPassword with it. */
  email?: string
  currentPassword?: string
}): Promise<BackendMeUser> {
  const res = await apiJson<ApiEnvelope<BackendMeUser>>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })

  return res.data
}

/** GET /auth/me/login-history */
export async function backendMyLoginHistory(init?: RequestInit): Promise<LoginHistoryRow[]> {
  const res = await apiJson<ApiEnvelope<LoginHistoryRow[]>>('/auth/me/login-history', {
    method: 'GET',
    ...init,
  })
  return res.data
}

export function accessTokenExpiryMs(token: string): number | null {
  try {
    const part = token.split('.')[1]
    if (!part) return null

    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'))
    const payload = JSON.parse(json) as { exp?: number }

    return typeof payload.exp === 'number' ? payload.exp * 1000 : null
  } catch {
    return null
  }
}
