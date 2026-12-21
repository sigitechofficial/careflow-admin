import type { VisitPlanCarerCandidate } from '@/features/service-users/visit-plan/types'

/** S-2: whether a carer can take a visit, shown on their rota row before the visit is dropped on it. */
export type CarerVisitFit = {
  level: 'ok' | 'check' | 'no'
  /** Short text for the row; the first reason when there is one. */
  label: string
  reasons: string[]
}

const CAN_TAKE: CarerVisitFit = { level: 'ok', label: 'Can take this visit', reasons: [] }

/**
 * Read from the same check as the carer picker, so the row never promises what the save then refuses:
 * "no" is what the API refuses, "check" is what it asks the office to confirm.
 */
export function carerVisitFit(c: VisitPlanCarerCandidate): CarerVisitFit {
  const no: string[] = []
  if (c.isBlocked) no.push('Blocked for this service user')
  if (c.hasRotaConflict) no.push('Already on another visit')
  no.push(...(c.ruleBlockReasons ?? []))
  if (c.ruleBlocked && !c.ruleBlockReasons?.length) no.push('Not allowed by your allocation rules')
  if (c.complianceBlocksAllocation) no.push('Compliance is not in order')
  if (no.length) return { level: 'no', label: no[0] ?? '', reasons: [...new Set(no)] }

  const check: string[] = []
  if (c.otherBranch) check.push('Works in another branch')
  if (c.skills.missing.length) check.push(`Missing skills: ${c.skills.missing.join(', ')}`)
  if (c.availability.unavailableDays.length || !c.availability.timeWindowOk) {
    check.push(c.availability.summary || 'Outside working hours')
  }
  for (const w of c.warnings) if (w !== 'Preferred carer') check.push(w)
  const reasons = [...new Set(check)]
  return reasons.length ? { level: 'check', label: reasons[0] ?? '', reasons } : CAN_TAKE
}
