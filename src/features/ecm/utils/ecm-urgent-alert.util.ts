/** Field events that ring the office and deep-link to the ECM exception queue. */
export const URGENT_OFFICE_ALERT_KINDS = [
  'CARER_SOS',
  'WELFARE_ON_ARRIVAL',
  'LEFT_VISIT_AREA',
  'UNABLE_TO_START',
] as const

export type UrgentOfficeAlertKind = (typeof URGENT_OFFICE_ALERT_KINDS)[number]

/** Interruptive admin dialog — safety or carer blocked waiting on office. */
export const URGENT_OFFICE_DIALOG_KINDS = [
  'CARER_SOS',
  'LEFT_VISIT_AREA',
  'OUTSIDE_AREA_CHECK_IN_REQUEST',
] as const

export type FieldDialogKind = (typeof URGENT_OFFICE_DIALOG_KINDS)[number]

/**
 * Care events raised through the API care-alert pipeline (critical observations, NEWS2,
 * body-map safeguarding, urgent handovers). Whether one rings or opens the popup is the
 * server's routing decision (sent as metadata.urgent and metadata.dialog); this list is
 * only so the popup knows how to show them.
 */
export const CARE_ALERT_KINDS = [
  'OBSERVATION_WARNING',
  'OBSERVATION_CRITICAL',
  'NEWS2_URGENT',
  'NEWS2_EMERGENCY',
  'BODY_MAP_SAFEGUARDING',
  'BODY_MAP_HIGH_RISK',
  'BODY_MAP_PRESSURE_DAMAGE',
  'BOWEL_LOOSE_STOOLS',
  'BOWEL_BLOOD',
  'BOWEL_NOT_OPENED',
  'FLUID_BELOW_TARGET',
  'HANDOVER_URGENT',
  'LEAVING_SAFETY_CONCERN',
  'LEAVING_CHECKS_MISSING',
] as const

export type CareAlertKind = (typeof CARE_ALERT_KINDS)[number]

export const CARE_ALERT_HEADLINE: Record<CareAlertKind, string> = {
  OBSERVATION_WARNING: 'Abnormal reading',
  OBSERVATION_CRITICAL: 'Critical reading',
  NEWS2_URGENT: 'NEWS2 urgent',
  NEWS2_EMERGENCY: 'NEWS2 emergency',
  BODY_MAP_SAFEGUARDING: 'Possible safeguarding concern',
  BODY_MAP_HIGH_RISK: 'High-risk body map entry',
  BODY_MAP_PRESSURE_DAMAGE: 'New pressure damage',
  BOWEL_LOOSE_STOOLS: 'Loose stools',
  BOWEL_BLOOD: 'Blood in stool',
  BOWEL_NOT_OPENED: 'Bowels not opened',
  FLUID_BELOW_TARGET: 'Below daily fluid target',
  HANDOVER_URGENT: 'Urgent handover',
  LEAVING_SAFETY_CONCERN: 'Leaving check answered No',
  LEAVING_CHECKS_MISSING: 'Clocked out without leaving checks',
}

export function isCareAlertKind(kind: unknown): kind is CareAlertKind {
  return typeof kind === 'string' && (CARE_ALERT_KINDS as readonly string[]).includes(kind)
}

export type UrgentOfficeDialogKind = FieldDialogKind | CareAlertKind

/** Action-needed flags on the ECM Exception queue tab and Schedule Jobs board. */
export const BOARD_LIVE_OFFICE_ALERT_KINDS = [
  'CARER_SOS',
  'WELFARE_ON_ARRIVAL',
  'LEFT_VISIT_AREA',
  'UNABLE_TO_START',
  'OUTSIDE_AREA_CHECK_IN_REQUEST',
] as const

export type BoardLiveOfficeAlertKind = (typeof BOARD_LIVE_OFFICE_ALERT_KINDS)[number]

export function isUrgentOfficeAlertKind(kind: unknown): boolean {
  return (
    typeof kind === 'string' &&
    (URGENT_OFFICE_ALERT_KINDS as readonly string[]).includes(kind)
  )
}

export function isUrgentOfficeDialogKind(kind: unknown): kind is FieldDialogKind {
  return (
    typeof kind === 'string' &&
    (URGENT_OFFICE_DIALOG_KINDS as readonly string[]).includes(kind)
  )
}

function metadataFlag(metadata: Record<string, unknown> | null | undefined, key: string): boolean | null {
  const value = metadata?.[key]
  return typeof value === 'boolean' ? value : null
}

/**
 * Whether a notification rings the office. The API decides (metadata.urgent, RC4); the
 * kind lists are only a fallback for notifications sent before the flag existed.
 */
export function notificationRingsOffice(metadata: Record<string, unknown> | null | undefined): boolean {
  const flag = metadataFlag(metadata, 'urgent')
  if (flag != null) return flag
  const kind = metadata?.kind
  return isUrgentOfficeAlertKind(kind) || isUrgentOfficeDialogKind(kind)
}

/** The popup kind for a notification, or null when it should not open the popup. */
export function notificationDialogKind(
  metadata: Record<string, unknown> | null | undefined,
): UrgentOfficeDialogKind | null {
  const kind = metadata?.kind
  // The popup can only show kinds it has a section for.
  if (!isUrgentOfficeDialogKind(kind) && !isCareAlertKind(kind)) return null
  const flag = metadataFlag(metadata, 'dialog')
  if (flag != null) return flag ? kind : null
  return isUrgentOfficeDialogKind(kind) ? kind : null
}

export function isClosedEcmExceptionLifecycle(lifecycle: string): boolean {
  return (
    lifecycle === 'RESOLVED' ||
    lifecycle === 'MANAGER_REVIEWED' ||
    lifecycle === 'CLOSED'
  )
}

/** Minimal exception shape shared by ECM tab counts and the schedule-jobs board. */
export type LiveOfficeAlertException = {
  id?: string
  scheduledJobId: string
  kind: string
  lifecycle: string
  acknowledgedAt?: string | null
  plannedDate?: string | null
  createdAt?: string | null
  clockedInAt?: string | null
  title?: string | null
  detail?: string | null
  sos?: {
    acknowledgedAt?: string | null
    createdAt?: string | null
    message?: string | null
    employeeName?: string | null
    employeeId?: string | null
    latitude?: number | null
    longitude?: number | null
    locationUnavailable?: boolean
  } | null
  areaLock?: {
    status?: string | null
    latitude?: number | null
    longitude?: number | null
  } | null
  checkInMethodRequest?: {
    id?: string
    status?: string | null
    carerNote?: string | null
    latitude?: number | null
    longitude?: number | null
    locationUnavailable?: boolean
  } | null
  checkInLocation?: {
    latitude?: number | null
    longitude?: number | null
  } | null
}

export function isLiveCarerSos(row: LiveOfficeAlertException): boolean {
  return (
    row.kind === 'CARER_SOS' &&
    !isClosedEcmExceptionLifecycle(row.lifecycle) &&
    row.lifecycle !== 'ACKNOWLEDGED' &&
    !row.acknowledgedAt &&
    !row.sos?.acknowledgedAt
  )
}

/** Immediate cache patch so Schedule Jobs does not keep a stale unacked SOS. */
export function markLiveOfficeAlertAcknowledged<T extends LiveOfficeAlertException>(
  rows: T[],
  id: string,
  at: string,
): T[] {
  return rows.map((row) => {
    if (row.id !== id) return row
    return {
      ...row,
      lifecycle: 'ACKNOWLEDGED',
      acknowledgedAt: row.acknowledgedAt ?? at,
      sos: row.sos
        ? { ...row.sos, acknowledgedAt: row.sos.acknowledgedAt ?? at }
        : row.sos,
    }
  })
}

export function markLeftVisitAreaAllowed<T extends LiveOfficeAlertException>(
  rows: T[],
  jobId: string,
): T[] {
  return rows.map((row) => {
    if (row.scheduledJobId !== jobId || row.kind !== 'LEFT_VISIT_AREA') return row
    return {
      ...row,
      areaLock: { ...row.areaLock, status: 'ALLOWED' },
    }
  })
}

export function markCheckInRequestDecided<T extends LiveOfficeAlertException>(
  rows: T[],
  jobId: string,
  status: 'AUTHORISED' | 'REJECTED',
): T[] {
  return rows.map((row) => {
    if (row.scheduledJobId !== jobId || row.kind !== 'OUTSIDE_AREA_CHECK_IN_REQUEST') return row
    return {
      ...row,
      checkInMethodRequest: { ...row.checkInMethodRequest, status },
    }
  })
}

export function markLiveOfficeAlertClosed<T extends LiveOfficeAlertException>(
  rows: T[],
  id: string,
): T[] {
  return rows.map((row) => {
    if (row.id !== id) return row
    return { ...row, lifecycle: 'CLOSED' }
  })
}

/** Drop a closed exception so the queue card updates before refetch. */
export function removeExceptionById<T extends LiveOfficeAlertException>(
  rows: T[],
  id: string,
): T[] {
  return rows.filter((row) => row.id !== id)
}

export function isLiveLeftVisitArea(row: LiveOfficeAlertException): boolean {
  return row.kind === 'LEFT_VISIT_AREA' && row.areaLock?.status !== 'ALLOWED'
}

/** Carer's clock-in answers were worrying (found on the floor, not seen, manager review asked). */
export function isLiveWelfareOnArrival(row: LiveOfficeAlertException): boolean {
  return row.kind === 'WELFARE_ON_ARRIVAL' && !isClosedEcmExceptionLifecycle(row.lifecycle)
}

export function isLiveUnableToStart(row: LiveOfficeAlertException): boolean {
  return row.kind === 'UNABLE_TO_START' && !isClosedEcmExceptionLifecycle(row.lifecycle)
}

export function isLiveOutsideAreaCheckIn(row: LiveOfficeAlertException): boolean {
  return (
    row.kind === 'OUTSIDE_AREA_CHECK_IN_REQUEST' &&
    (row.checkInMethodRequest?.status ?? 'PENDING') === 'PENDING' &&
    !isClosedEcmExceptionLifecycle(row.lifecycle)
  )
}

export function liveOfficeAlertKindForRow(
  row: LiveOfficeAlertException,
): BoardLiveOfficeAlertKind | null {
  if (isLiveCarerSos(row)) return 'CARER_SOS'
  if (isLiveWelfareOnArrival(row)) return 'WELFARE_ON_ARRIVAL'
  if (isLiveLeftVisitArea(row)) return 'LEFT_VISIT_AREA'
  if (isLiveUnableToStart(row)) return 'UNABLE_TO_START'
  if (isLiveOutsideAreaCheckIn(row)) return 'OUTSIDE_AREA_CHECK_IN_REQUEST'
  return null
}

export type ExceptionQueueTabFlags = {
  sosVisitCount: number
  lockedAreaVisitCount: number
  checkInRequestVisitCount: number
  unableToStartVisitCount: number
  welfareVisitCount: number
}

export function countExceptionQueueTabFlags(
  rows: LiveOfficeAlertException[],
): ExceptionQueueTabFlags {
  const sosJobs = new Set<string>()
  const lockedAreaJobs = new Set<string>()
  const checkInRequestJobs = new Set<string>()
  const unableToStartJobs = new Set<string>()
  const welfareJobs = new Set<string>()
  for (const row of rows) {
    if (isLiveCarerSos(row)) sosJobs.add(row.scheduledJobId)
    if (isLiveLeftVisitArea(row)) lockedAreaJobs.add(row.scheduledJobId)
    if (isLiveOutsideAreaCheckIn(row)) checkInRequestJobs.add(row.scheduledJobId)
    if (isLiveUnableToStart(row)) unableToStartJobs.add(row.scheduledJobId)
    if (isLiveWelfareOnArrival(row)) welfareJobs.add(row.scheduledJobId)
  }
  return {
    sosVisitCount: sosJobs.size,
    lockedAreaVisitCount: lockedAreaJobs.size,
    checkInRequestVisitCount: checkInRequestJobs.size,
    unableToStartVisitCount: unableToStartJobs.size,
    welfareVisitCount: welfareJobs.size,
  }
}
