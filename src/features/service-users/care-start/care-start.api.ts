import { ApiError, apiJson, type ApiEnvelope } from '@/shared/api/api-client'

/** RP-12: care-start readiness (one model for activation, care packages and the rota). */
export type CareStartGateCode = 'ASSESSMENT' | 'FUNDING' | 'CHARGE_CARD' | 'CARE_PLAN' | 'AGREEMENT'
export type CareStartGateMode = 'BLOCK' | 'WARN' | 'OFF'

export type CareStartGate = {
  code: CareStartGateCode
  label: string
  mode: CareStartGateMode
  met: boolean
  detail: string
  fix: { tab: string; label: string } | null
  override: { id: string; reason: string; createdById: string; createdAt: string; expiresAt: string | null } | null
}

export type CareStartReadiness = {
  serviceUserId: string
  status: { code: string | null; name: string | null }
  terminal: boolean
  rosterableStatus: boolean
  at: string
  gates: CareStartGate[]
  blocking: CareStartGateCode[]
  warnings: CareStartGateCode[]
  ready: boolean
  establishedBeforePolicy: boolean
  /** Only on GET /service-users/:id/care-start-readiness. */
  canOverride?: boolean
  overrideReasonMinLength?: number
  overrideValidDays?: number
}

export type CareStartPolicy = {
  gates: Record<CareStartGateCode, CareStartGateMode>
  overrideReasonMinLength: number
  overrideValidDays: number
  enforceFrom: string | null
  labels: Record<CareStartGateCode, string>
}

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

export const readmitServiceUser = (serviceUserId: string, body: { reason: string; serviceStartDate?: string }) =>
  data<{ id: string }>(`/service-users/${serviceUserId}/readmit`, { method: 'POST', body: JSON.stringify(body) })

/** A 409 from any care-start route: the unmet gates and whether this user may override them. */
export type CareStartRefusal = {
  code: 'CARE_START_NOT_READY' | 'CARE_START_TERMINAL_STATUS' | 'CARE_START_STATUS'
  message: string
  readiness: CareStartReadiness | null
  canOverride: boolean
  reasons: string[]
}

export function careStartRefusal(e: unknown): CareStartRefusal | null {
  if (!(e instanceof ApiError) || e.status !== 409 || !e.body || typeof e.body !== 'object') return null
  const b = e.body as { code?: unknown; message?: unknown; readiness?: unknown; canOverride?: unknown; reasons?: unknown }
  if (b.code !== 'CARE_START_NOT_READY' && b.code !== 'CARE_START_TERMINAL_STATUS' && b.code !== 'CARE_START_STATUS') return null
  return {
    code: b.code,
    message: typeof b.message === 'string' ? b.message : e.message,
    readiness: b.readiness && typeof b.readiness === 'object' ? (b.readiness as CareStartReadiness) : null,
    canOverride: b.canOverride === true,
    reasons: Array.isArray(b.reasons) ? (b.reasons as string[]) : [],
  }
}

/** Where each gate is fixed on the person's profile (profile tab ids). */
export const GATE_FIX_TAB: Record<string, string> = {
  'initial-assessment': 'assessment',
  funding: 'funding',
  'charge-card': 'charge-card',
  'care-plans': 'care-plans',
  onboarding: 'personal',
}
