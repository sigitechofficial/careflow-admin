import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import type { CareStartPolicy, CareStartReadiness } from './care-start.types'

export type * from './care-start.types'

async function data<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiJson<ApiEnvelope<T>>(path, init)
  return res.data as T
}

export const fetchCareStartReadiness = (serviceUserId: string) =>
  data<CareStartReadiness>(`/service-users/${serviceUserId}/care-start-readiness`, { method: 'GET' })

export const fetchCareStartPolicy = () => data<CareStartPolicy>('/settings/care-start-readiness', { method: 'GET' })

export const updateCareStartPolicy = (body: Partial<Omit<CareStartPolicy, 'labels'>>) =>
  data<CareStartPolicy>('/settings/care-start-readiness', { method: 'PUT', body: JSON.stringify(body) })

export const recordCareAgreement = (serviceUserId: string, body: { signedOn?: string; reference?: string; clear?: boolean }) =>
  data<{ serviceUserId: string }>(`/service-users/${serviceUserId}/care-agreement`, { method: 'PUT', body: JSON.stringify(body) })

export const revokeCareStartOverride = (serviceUserId: string, overrideId: string, reason: string) =>
  data<{ overrideId: string }>(`/service-users/${serviceUserId}/care-start-overrides/${overrideId}/revoke`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })

/** PATCH /service-users/:id/status — a change to Active runs the care-start checks. */
export const changeServiceUserStatus = (serviceUserId: string, body: { statusId: string; reason?: string; overrideReason?: string }) =>
  data<{ id: string; readiness: CareStartReadiness | null }>(`/service-users/${serviceUserId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })

/** POST /service-users/:id/activate — make the person Active (care-start checks; needs service_users.care_start.activate). */
export const activateServiceUser = (serviceUserId: string, body: { reason?: string; overrideReason?: string }) =>
  data<{ id: string; readiness: CareStartReadiness | null }>(`/service-users/${serviceUserId}/activate`, {
    method: 'POST',
    body: JSON.stringify(body),
  })

export const readmitServiceUser = (serviceUserId: string, body: { reason: string; serviceStartDate?: string }) =>
  data<{ id: string }>(`/service-users/${serviceUserId}/readmit`, { method: 'POST', body: JSON.stringify(body) })

