import {
  CARE_ALERT_HEADLINE,
  type CareAlertKind,
  isCareAlertKind,
  notificationDialogKind,
  type UrgentOfficeDialogKind,
} from '@/features/ecm/utils/ecm-urgent-alert.util'

export type UrgentOfficeDialogAlert = {
  exceptionId: string
  scheduledJobId: string
  kind: UrgentOfficeDialogKind
  title: string
  message: string
  createdAt: string
}

export type UrgentOfficeDialogVisit = {
  scheduledJobId: string
  alerts: UrgentOfficeDialogAlert[]
  deferred: boolean
}

export type UrgentOfficeDialogState = {
  visits: UrgentOfficeDialogVisit[]
  activeJobId: string | null
  pickerOpen: boolean
}

export const emptyUrgentOfficeDialogState = (): UrgentOfficeDialogState => ({
  visits: [],
  activeJobId: null,
  pickerOpen: false,
})

/** Which visit the popup shows first: life-threatening, then safety, then carers waiting. */
export function dialogKindPriority(kind: UrgentOfficeDialogKind): number {
  switch (kind) {
    case 'CARER_SOS':
      return 0
    case 'NEWS2_EMERGENCY':
      return 1
    case 'OBSERVATION_CRITICAL':
    case 'NEWS2_URGENT':
    case 'BODY_MAP_SAFEGUARDING':
    case 'BODY_MAP_PRESSURE_DAMAGE':
    case 'BOWEL_BLOOD':
    case 'LEAVING_SAFETY_CONCERN':
      return 2
    case 'LEFT_VISIT_AREA':
      return 3
    case 'OUTSIDE_AREA_CHECK_IN_REQUEST':
      return 4
    case 'OBSERVATION_WARNING':
    case 'BODY_MAP_HIGH_RISK':
    case 'HANDOVER_URGENT':
    case 'LEAVING_CHECKS_MISSING':
    case 'BOWEL_LOOSE_STOOLS':
    case 'BOWEL_NOT_OPENED':
    case 'FLUID_BELOW_TARGET':
      return 5
  }
}

export function visitHasLiveSos(visit: UrgentOfficeDialogVisit): boolean {
  return visit.alerts.some(alert => alert.kind === 'CARER_SOS')
}

export type CareDialogAlert = UrgentOfficeDialogAlert & { kind: CareAlertKind }

/** Care alerts on the visit, most serious first, then oldest. */
export function careAlertsOnVisit(visit: UrgentOfficeDialogVisit): CareDialogAlert[] {
  return visit.alerts
    .filter((alert): alert is CareDialogAlert => isCareAlertKind(alert.kind))
    .sort(
      (a, b) =>
        dialogKindPriority(a.kind) - dialogKindPriority(b.kind) || a.createdAt.localeCompare(b.createdAt),
    )
}

export function liveSosAlerts(visit: UrgentOfficeDialogVisit): UrgentOfficeDialogAlert[] {
  return visit.alerts
    .filter(alert => alert.kind === 'CARER_SOS')
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export function visitPriority(visit: UrgentOfficeDialogVisit): number {
  if (visit.alerts.length === 0) return 99
  return Math.min(...visit.alerts.map(alert => dialogKindPriority(alert.kind)))
}

export function earliestAlertAt(visit: UrgentOfficeDialogVisit): string {
  return visit.alerts.reduce((min, alert) => (alert.createdAt < min ? alert.createdAt : min), visit.alerts[0]?.createdAt ?? '')
}

export function sortWaitingVisits(visits: UrgentOfficeDialogVisit[]): UrgentOfficeDialogVisit[] {
  return [...visits].sort((a, b) => {
    const byPriority = visitPriority(a) - visitPriority(b)
    if (byPriority !== 0) return byPriority
    return earliestAlertAt(a).localeCompare(earliestAlertAt(b))
  })
}

export function pickNextVisitJobId(
  visits: UrgentOfficeDialogVisit[],
  exceptJobId?: string | null,
): string | null {
  const next = sortWaitingVisits(
    visits.filter(visit => !visit.deferred && visit.scheduledJobId !== exceptJobId && visit.alerts.length > 0),
  )[0]
  return next?.scheduledJobId ?? null
}

function upsertAlertOnVisit(
  visit: UrgentOfficeDialogVisit,
  alert: UrgentOfficeDialogAlert,
): UrgentOfficeDialogVisit {
  // SOS and care alerts: one entry per exception (two critical readings are two alerts).
  if (alert.kind === 'CARER_SOS' || isCareAlertKind(alert.kind)) {
    const index = visit.alerts.findIndex(row => row.exceptionId === alert.exceptionId)
    if (index >= 0) {
      const alerts = visit.alerts.slice()
      alerts[index] = alert
      return { ...visit, alerts, deferred: false }
    }
    return { ...visit, alerts: [...visit.alerts, alert], deferred: false }
  }
  const index = visit.alerts.findIndex(row => row.kind === alert.kind)
  if (index >= 0) {
    const alerts = visit.alerts.slice()
    alerts[index] = alert
    return { ...visit, alerts, deferred: false }
  }
  return { ...visit, alerts: [...visit.alerts, alert], deferred: false }
}

export function enqueueUrgentOfficeDialog(
  state: UrgentOfficeDialogState,
  alert: UrgentOfficeDialogAlert,
): UrgentOfficeDialogState {
  const existing = state.visits.find(visit => visit.scheduledJobId === alert.scheduledJobId)
  const updatedVisit = existing
    ? upsertAlertOnVisit(existing, alert)
    : { scheduledJobId: alert.scheduledJobId, alerts: [alert], deferred: false }
  const visits = existing
    ? state.visits.map(visit => (visit.scheduledJobId === alert.scheduledJobId ? updatedVisit : visit))
    : [...state.visits, updatedVisit]

  let activeJobId = state.activeJobId
  if (!activeJobId) {
    activeJobId = alert.scheduledJobId
  } else if (alert.kind === 'CARER_SOS' && alert.scheduledJobId !== activeJobId) {
    activeJobId = alert.scheduledJobId
  }

  return { visits, activeJobId, pickerOpen: false }
}

export function selectUrgentOfficeDialogVisit(
  state: UrgentOfficeDialogState,
  jobId: string,
): UrgentOfficeDialogState {
  const exists = state.visits.some(visit => visit.scheduledJobId === jobId && visit.alerts.length > 0)
  if (!exists) return state
  return {
    visits: state.visits.map(visit =>
      visit.scheduledJobId === jobId ? { ...visit, deferred: false } : visit,
    ),
    activeJobId: jobId,
    pickerOpen: false,
  }
}

export function laterUrgentOfficeDialog(state: UrgentOfficeDialogState): UrgentOfficeDialogState {
  const active = state.visits.find(visit => visit.scheduledJobId === state.activeJobId)
  if (!active) {
    return { ...state, pickerOpen: false }
  }
  const visits = state.visits.map(visit =>
    visit.scheduledJobId === active.scheduledJobId ? { ...visit, deferred: true } : visit,
  )
  return {
    visits,
    activeJobId: pickNextVisitJobId(visits, active.scheduledJobId),
    pickerOpen: false,
  }
}

export function removeUrgentOfficeDialogException(
  state: UrgentOfficeDialogState,
  exceptionId: string,
): UrgentOfficeDialogState {
  const visits = state.visits
    .map(visit => ({
      ...visit,
      alerts: visit.alerts.filter(alert => alert.exceptionId !== exceptionId),
    }))
    .filter(visit => visit.alerts.length > 0)
  const activeStillThere = visits.some(visit => visit.scheduledJobId === state.activeJobId)
  return {
    visits,
    activeJobId: activeStillThere ? state.activeJobId : pickNextVisitJobId(visits),
    pickerOpen: false,
  }
}

export function removeUrgentOfficeDialogKind(
  state: UrgentOfficeDialogState,
  jobId: string,
  kind: UrgentOfficeDialogKind,
): UrgentOfficeDialogState {
  const visits = state.visits
    .map(visit =>
      visit.scheduledJobId === jobId
        ? { ...visit, alerts: visit.alerts.filter(alert => alert.kind !== kind) }
        : visit,
    )
    .filter(visit => visit.alerts.length > 0)
  const activeStillThere = visits.some(visit => visit.scheduledJobId === state.activeJobId)
  return {
    visits,
    activeJobId: activeStillThere ? state.activeJobId : pickNextVisitJobId(visits),
    pickerOpen: false,
  }
}

/**
 * A8: the visit the popup shows right now.
 * A live SOS is never snoozed: it stays queued until someone acknowledges it. While the office
 * user has that visit open in ECM (`viewingJobId`), the ECM visit panel shows the SOS and its
 * Acknowledge button, so the popup stands aside for it. The moment they leave the visit without
 * acknowledging, it is shown again. Another visit's live SOS still pops up over ECM.
 */
export function displayedUrgentOfficeJobId(
  state: UrgentOfficeDialogState,
  viewingJobId: string | null | undefined,
): string | null {
  const active = state.visits.find(visit => visit.scheduledJobId === state.activeJobId)
  if (!active) return null
  if (!viewingJobId || active.scheduledJobId !== viewingJobId || !visitHasLiveSos(active)) {
    return active.scheduledJobId
  }
  const otherSos = sortWaitingVisits(
    state.visits.filter(
      visit => visit.scheduledJobId !== viewingJobId && !visit.deferred && visitHasLiveSos(visit),
    ),
  )[0]
  return otherSos?.scheduledJobId ?? null
}

export function waitingUrgentOfficeDialogVisits(
  state: UrgentOfficeDialogState,
): UrgentOfficeDialogVisit[] {
  return sortWaitingVisits(state.visits.filter(visit => visit.scheduledJobId !== state.activeJobId))
}

export function urgentDialogAlertFromNotification(payload: {
  title: string
  message: string
  createdAt: string
  recordId?: string | null
  metadata?: Record<string, unknown> | null
}): UrgentOfficeDialogAlert | null {
  // The server decides whether this opens the popup (metadata.dialog, RC4).
  const kind = notificationDialogKind(payload.metadata)
  const scheduledJobId =
    typeof payload.metadata?.scheduledJobId === 'string' ? payload.metadata.scheduledJobId.trim() : ''
  const exceptionId = payload.recordId?.trim() ?? ''
  if (!kind || !scheduledJobId || !exceptionId) return null
  return {
    exceptionId,
    scheduledJobId,
    kind,
    title: payload.title,
    message: payload.message,
    createdAt: payload.createdAt,
  }
}

export function dialogHeadline(visit: UrgentOfficeDialogVisit | undefined): string {
  if (!visit) return 'Office alert'
  if (visitHasLiveSos(visit)) return 'Carer SOS'
  const care = careAlertsOnVisit(visit)
  const top = care[0]
  if (top) {
    const headline = CARE_ALERT_HEADLINE[top.kind]
    return care.length > 1 ? `${headline} (+${care.length - 1} more)` : headline
  }
  if (visit.alerts.some(alert => alert.kind === 'LEFT_VISIT_AREA')) {
    return 'Carer left visit — visit locked'
  }
  return 'Manual check-in needs approval'
}
