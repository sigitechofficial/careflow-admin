import type { ApiEnvelope } from '@/shared/api/api-client'
import { ApiError, apiJson } from '@/shared/api/api-client'

export type ServiceUserOption = { id: string; name: string }

export type TemporaryInspectorRow = {
  id: string
  firstName: string
  lastName: string
  username: string
  reason: string
  serviceUserKeys: string[]
  residentScopeLabel: string
  validFrom: string
  validTo: string
  status: 'Active' | 'Expired'
  expireOnLabel: string
  /** SEC-1: locked after too many failed sign-ins: when it unlocks by itself. */
  signInLock?: { lockedUntil: string; failedCount: number } | null
}

export async function fetchTemporaryInspectorServiceUserOptions(): Promise<ServiceUserOption[]> {
  const res = await apiJson<ApiEnvelope<ServiceUserOption[]>>('/temporary-inspectors/service-user-options', {
    method: 'GET',
  })
  return res.data
}

export async function fetchTemporaryInspectors(): Promise<TemporaryInspectorRow[]> {
  const res = await apiJson<ApiEnvelope<TemporaryInspectorRow[]>>('/temporary-inspectors', { method: 'GET' })
  return res.data
}

export async function createTemporaryInspector(body: {
  firstName: string
  lastName: string
  username: string
  password: string
  reason: string
  serviceUserKeys?: string[]
  validFrom: string
  validTo: string
}): Promise<{ id: string }> {
  const res = await apiJson<ApiEnvelope<{ id: string }>>('/temporary-inspectors', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return res.data
}

/** SEC-1: takes the lock off after too many failed sign-ins. */
export async function unlockTemporaryInspector(id: string): Promise<void> {
  await apiJson(`/temporary-inspectors/${id}/unlock`, { method: 'POST' })
}

export async function deleteTemporaryInspector(id: string): Promise<void> {
  await apiJson(`/temporary-inspectors/${id}`, { method: 'DELETE' })
}

export { ApiError }
