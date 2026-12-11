export type NotificationType =
  | 'COMPLIANCE_EXPIRING'
  | 'COMPLIANCE_EXPIRED'
  | 'EMPLOYEE_DOCUMENT_UPLOADED'
  | 'EMPLOYEE_STATUS_CHANGED'
  | 'SERVICE_USER_UPDATED'
  | 'CARE_PLAN_REVIEW_DUE'
  | 'MEDICATION_ALERT'
  | 'INCIDENT_REPORTED'
  | 'SCHEDULE_UNALLOCATED_VISIT'
  | 'REPORT_READY'
  | 'SECURITY_ALERT'
  | 'SYSTEM_MESSAGE'
  | 'SUPERVISION_DUE'
  | 'POLICY_ACKNOWLEDGEMENT_DUE'
  | 'POLICY_ACKNOWLEDGEMENT_SUMMARY'

export type NotificationSeverity = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'CRITICAL'

export type NotificationModule =
  | 'AUTH'
  | 'EMPLOYEE'
  | 'EMPLOYEE_COMPLIANCE'
  | 'SERVICE_USER'
  | 'SERVICE_CARE'
  | 'SCHEDULING'
  | 'REPORT'
  | 'SECURITY'
  | 'SYSTEM'
  | 'HR'
  | 'POLICY'

export type NotificationListItem = {
  id: string
  title: string
  message: string
  type: NotificationType
  module: NotificationModule
  severity: NotificationSeverity
  recordType: string | null
  recordId: string | null
  metadata: Record<string, unknown>
  createdAt: string
  readAt: string | null
  dismissedAt: string | null
  /** Event kind from the API's notification kind catalogue (e.g. ecm.potential_missed). */
  kind?: string | null
  /** What the alert is about (e.g. ScheduledJob + id): alerts about one visit are grouped. */
  subjectType?: string | null
  subjectId?: string | null
  /** Set when the condition behind the alert no longer holds (checked in, decided, superseded). */
  resolvedAt?: string | null
  resolvedReason?: string | null
  /** A1 / D5: what this is about was handled by someone (e.g. the alert was acknowledged). */
  handledAt?: string | null
  handledByName?: string | null
  handledAction?: string | null
}

export type NotificationResolvedEvent = {
  id: string
  resolvedAt: string
  resolvedReason: string
}

export type NotificationNewEvent = NotificationListItem & {
  playSound: boolean
}

export type NotificationPreferenceRow = {
  type: NotificationType
  inAppEnabled: boolean
  soundEnabled: boolean
  emailEnabled: boolean
  smsEnabled: boolean
  pushEnabled: boolean
}

export type NotificationUnreadEnvelope = { count: number }
