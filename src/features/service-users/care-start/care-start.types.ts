import { ApiError } from '@/shared/api/api-client'

/** RP-12: care-start readiness (one model for activation, care packages and the rota). */
export type CareStartPolicyGateCode = 'ASSESSMENT' | 'FUNDING' | 'CHARGE_CARD' | 'CARE_PLAN' | 'AGREEMENT'
/** SET-2: checks switched on in General settings (Optional and Pre-assessment); absent when off. */
export type CareStartRecordGateCode = 'PRE_ASSESSMENT' | 'MEDICINE_LIST' | 'MHA_STATUS' | 'RESTRAINT'
export type CareStartGateCode = CareStartPolicyGateCode | CareStartRecordGateCode

export type CareStartAnswerTopic = 'MEDICINES' | 'MHA' | 'RESTRAINT'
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
  personName?: string | null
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
  gates: Record<CareStartPolicyGateCode, CareStartGateMode>
  overrideReasonMinLength: number
  overrideValidDays: number
  enforceFrom: string | null
  labels: Record<CareStartGateCode, string>
  /** Pre-assessment forms nobody can complete yet, by key. */
  unavailableForms?: string[]
}

/** A 409 from any care-start route: the unmet gates and whether this user may override them. */
export type CareStartRefusal = {
  code: 'CARE_START_NOT_READY' | 'CARE_START_TERMINAL_STATUS' | 'CARE_START_STATUS'
  message: string
  readiness: CareStartReadiness | null
  canOverride: boolean
  reasons: string[]
  /** CARE_START_STATUS: the person's status code (e.g. PRE_ADMISSION). */
  statusCode?: string | null
}

export function careStartRefusal(e: unknown): CareStartRefusal | null {
  if (!(e instanceof ApiError) || e.status !== 409 || !e.body || typeof e.body !== 'object') return null
  const b = e.body as { code?: unknown; message?: unknown; readiness?: unknown; canOverride?: unknown; reasons?: unknown; statusCode?: unknown }
  if (b.code !== 'CARE_START_NOT_READY' && b.code !== 'CARE_START_TERMINAL_STATUS' && b.code !== 'CARE_START_STATUS') return null
  return {
    code: b.code,
    message: typeof b.message === 'string' ? b.message : e.message,
    readiness: b.readiness && typeof b.readiness === 'object' ? (b.readiness as CareStartReadiness) : null,
    canOverride: b.canOverride === true,
    reasons: Array.isArray(b.reasons) ? (b.reasons as string[]) : [],
    statusCode: typeof b.statusCode === 'string' ? b.statusCode : null,
  }
}

/**
 * The short line the blocked dialog shows above its gate list ("2 required checks are not met; 1
 * recommended check is also open."). The server's `message` names every gate in one sentence for
 * toasts and API clients; repeating it above the list would say everything twice.
 */
export function careStartRefusalSummary(refusal: CareStartRefusal): string {
  const r = refusal.readiness
  if (refusal.code !== 'CARE_START_NOT_READY' || !r) return refusal.message
  const n = r.blocking.length
  const w = r.warnings.length
  if (!n && refusal.reasons.length) return refusal.message
  const head = `${n} required check${n === 1 ? ' is' : 's are'} not met`
  const tail = w ? `; ${w} recommended check${w === 1 ? ' is' : 's are'} also open` : ''
  return `${head}${tail}.`
}

/** Where each gate is fixed on the person's profile (profile tab ids). */
export const GATE_FIX_TAB: Record<string, string> = {
  'initial-assessment': 'assessment',
  funding: 'funding',
  'charge-card': 'charge-card',
  'care-plans': 'care-plans',
  onboarding: 'personal',
}
