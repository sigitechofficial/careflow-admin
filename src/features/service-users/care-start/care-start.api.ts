import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import type { CareStartAnswerTopic, CareStartPolicy, CareStartReadiness } from './care-start.types'
import type { LeftCareImpact, LeftCareOutcome, LeftCareResult } from './left-care'

export type * from './care-start.types'

async function data<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiJson<ApiEnvelope<T>>(path, init)
  return res.data as T
}

export const fetchCareStartReadiness = (serviceUserId: string) =>
  data<CareStartReadiness>(`/service-users/${serviceUserId}/care-start-readiness`, { method: 'GET' })

export const fetchCareStartPolicy = () => data<CareStartPolicy>('/settings/care-start-readiness', { method: 'GET' })

export const updateCareStartPolicy = (body: Partial<Omit<CareStartPolicy, 'labels' | 'unavailableForms'>>) =>
  data<CareStartPolicy>('/settings/care-start-readiness', { method: 'PUT', body: JSON.stringify(body) })

export const recordCareAgreement = (serviceUserId: string, body: { signedOn?: string; reference?: string; clear?: boolean }) =>
  data<{ serviceUserId: string }>(`/service-users/${serviceUserId}/care-agreement`, { method: 'PUT', body: JSON.stringify(body) })

export const recordCareStartAnswer = (
  serviceUserId: string,
  body: { topic: CareStartAnswerTopic; answer: boolean; details?: string },
) =>
  data<{ id: string }>(`/service-users/${serviceUserId}/care-start-answers`, { method: 'POST', body: JSON.stringify(body) })

export const revokeCareStartOverride = (serviceUserId: string, overrideId: string, reason: string) =>
  data<{ overrideId: string }>(`/service-users/${serviceUserId}/care-start-overrides/${overrideId}/revoke`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })

/** PATCH /service-users/:id/status — a change to Active runs the care-start checks. */
export const changeServiceUserStatus = (serviceUserId: string, body: { statusId: string; reason?: string; overrideReason?: string }) =>
  data<{ id: string; readiness: CareStartReadiness | null; leftCare?: LeftCareOutcome }>(`/service-users/${serviceUserId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })

/** POST /service-users/:id/activate — make the person Active (care-start checks; needs service_users.care_start.activate). */
export const activateServiceUser = (serviceUserId: string, body: { reason?: string; overrideReason?: string }) =>
  data<{ id: string; readiness: CareStartReadiness | null }>(`/service-users/${serviceUserId}/activate`, {
    method: 'POST',
    body: JSON.stringify(body),
  })

/** Restore an archived record, or keep one that is due a review. */
export const keepServiceUserRecord = (serviceUserId: string) =>
  data<{ id: string }>(`/service-users/${serviceUserId}/keep-record`, { method: 'POST' })

export const readmitServiceUser = (serviceUserId: string, body: { reason: string; serviceStartDate?: string }) =>
  data<{ id: string }>(`/service-users/${serviceUserId}/readmit`, { method: 'POST', body: JSON.stringify(body) })


/** SU-1: GET /service-users/:id/left-care-visits — what is still on the rota for someone who has left care. */
export const fetchLeftCareVisits = (serviceUserId: string, fromDate?: string) =>
  data<LeftCareImpact>(
    `/service-users/${serviceUserId}/left-care-visits${fromDate ? `?fromDate=${encodeURIComponent(fromDate)}` : ''}`,
    { method: 'GET' },
  )

/** SU-1: POST /service-users/:id/left-care-visits — cancel future visits (carers told) and end visit plans. */
export const applyLeftCareVisits = (serviceUserId: string, fromDate?: string) =>
  data<LeftCareResult>(`/service-users/${serviceUserId}/left-care-visits`, {
    method: 'POST',
    body: JSON.stringify(fromDate ? { fromDate } : {}),
  })
