import type {
  IncidentInvestigation,
  UpsertIncidentInvestigationInput,
} from '@/features/incidents/types'

export type SafeguardingStatus =
  | 'RAISED'
  | 'SCREENING'
  | 'INVESTIGATING'
  | 'REFERRED'
  | 'CLOSED'

export type SafeguardingRisk = 'LOW' | 'MEDIUM' | 'HIGH'

export type SafeguardingCategory =
  | 'PHYSICAL'
  | 'EMOTIONAL'
  | 'SEXUAL'
  | 'FINANCIAL'
  | 'NEGLECT'
  | 'SELF_NEGLECT'
  | 'DISCRIMINATORY'
  | 'ORGANISATIONAL'
  | 'DOMESTIC_ABUSE'
  | 'MODERN_SLAVERY'
  | 'OTHER'

export type SafeguardingReferralDecision = 'NOT_REQUIRED' | 'PENDING' | 'MADE'

export type SafeguardingAction =
  | 'SCREEN'
  | 'START_INVESTIGATION'
  | 'REFER'
  | 'CLOSE'
  | 'REOPEN'

export type SafeguardingEvent = {
  id: string
  action: string
  note: string | null
  userId: string | null
  userName: string | null
  at: string
}

export type PersonSafe = 'YES' | 'NO' | 'NOT_KNOWN'
export type Capacity = 'YES' | 'NO' | 'FLUCTUATING' | 'NOT_ASSESSED'
export type MeetingHeld = 'YES' | 'NO' | 'PLANNED'

export type SafeguardingCheck = { key: string; label: string; ok: boolean | null }
export type SafeguardingAlert = { text: string; tone: 'bad' | 'warn' }

export type SafeguardingCase = {
  id: string
  referenceNumber: string
  status: SafeguardingStatus
  category: SafeguardingCategory
  riskLevel: SafeguardingRisk
  aboutServiceUserId: string | null
  personDescription: string | null
  locationId: string | null
  handlerEmployeeId: string | null
  raisedByRole: string | null
  raisedAt: string
  description: string
  immediateAction: string | null
  laReferral: SafeguardingReferralDecision
  laReference: string | null
  laReferredAt: string | null
  cqcNotified: SafeguardingReferralDecision
  cqcReference: string | null
  outcome: string | null
  lessonsLearned: string | null
  closedAt: string | null
  serviceUserName: string | null
  locationName: string | null
  leadUserId: string | null
  leadName: string | null
  reviewDate: string | null
  reviewOverdue: boolean
  reportedToManagerAt: string | null
  personSafe: PersonSafe | null
  safetyMeasures: string | null
  personWords: string | null
  evidence: string | null
  personWants: string | null
  capacity: Capacity | null
  agencies: string[]
  agenciesOther: string | null
  meetingHeld: MeetingHeld | null
  meetingDate: string | null
  protectionPlan: string | null
  checks: SafeguardingCheck[]
  checkScore: { passed: number; of: number; pct: number | null }
  alerts: SafeguardingAlert[]
  createdAt: string
  updatedAt: string
  events: SafeguardingEvent[]
  /** The missed visit this case was raised from (only on the case detail). */
  sourceVisit?: MissedVisitForReview | null
  /** SG-1: incidents this case was opened from or linked to (only on the case detail). */
  incidents?: Array<{ id: string; referenceNumber: string; status: string; occurredAt: string }>
}

export type SafeguardingSummary = {
  total: number
  open: number
  byStatus: Record<string, number>
  byRisk: Record<string, number>
  highRisk: number
  laPending: number
  cqcPending: number
  reviewsOverdue: number
  noLead: number
  newThisMonth: number
  auditPct: number | null
  alerts: SafeguardingSummaryAlert[]
}

/** One attention item on the list page, with enough of its case to show in a table. */
export type SafeguardingSummaryAlert = SafeguardingAlert & {
  caseId: string
  referenceNumber: string
  personName: string | null
  status: SafeguardingStatus
  riskLevel: SafeguardingRisk
  raisedAt: string
}

export type SafeguardingLead = { id: string; name: string }

export type ListSafeguardingParams = {
  status?: SafeguardingStatus
  category?: SafeguardingCategory
  riskLevel?: SafeguardingRisk
  aboutServiceUserId?: string
  /** Header branch filter. */
  locationId?: string
  /** Reference, person or description. */
  search?: string
}

/** SG-2: what must be filled in to raise a concern (Settings › Care policies). */
export type SafeguardingRaiseRequirements = {
  rule: 'PERSON_CATEGORY_RISK' | 'CATEGORY_RISK' | 'DESCRIPTION_ONLY'
  person: boolean
  category: boolean
  riskLevel: boolean
}

export type CreateSafeguardingInput = {
  category?: SafeguardingCategory
  riskLevel?: SafeguardingRisk
  aboutServiceUserId?: string
  personDescription?: string
  raisedByRole?: string
  raisedAt?: string
  description: string
  immediateAction?: string
  leadUserId?: string
  reviewDate?: string
}

export type UpdateSafeguardingInput = Partial<
  Omit<CreateSafeguardingInput, 'leadUserId' | 'reviewDate'> & {
    laReferral: SafeguardingReferralDecision
    laReference: string
    cqcNotified: SafeguardingReferralDecision
    /** Required when the CQC decision changes to "not required". */
    cqcDecisionReason: string
    cqcReference: string
    outcome: string
    lessonsLearned: string
    laReferredAt: string | null
    reportedToManagerAt: string | null
    personSafe: PersonSafe | null
    safetyMeasures: string
    personWords: string
    evidence: string
    personWants: string
    capacity: Capacity | null
    agencies: string[]
    agenciesOther: string
    meetingHeld: MeetingHeld | null
    meetingDate: string | null
    protectionPlan: string
  }
> & { leadUserId?: string | null; reviewDate?: string | null }

export type TransitionInput = {
  action: SafeguardingAction
  note?: string
  outcome?: string
  lessonsLearned?: string
}

/** Investigation of a case: same shape as the incident investigation, keyed by the case. */
export type SafeguardingInvestigation = Omit<
  IncidentInvestigation,
  'incidentId' | 'investigationScope' | 'externalType'
> & { caseId: string }

export type UpsertSafeguardingInvestigationInput = Omit<
  UpsertIncidentInvestigationInput,
  'investigationScope' | 'externalType'
>

/** A missed visit waiting for a decision: raise a safeguarding concern or not. */
export type MissedVisitForReview = {
  scheduledJobId: string
  serviceUserId: string
  serviceUserName: string | null
  serviceUserNumber: string | null
  branchName: string | null
  /** Visit name from the rota, e.g. "Morning call". */
  visitName: string | null
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'
  scheduledStart: string
  scheduledEnd: string | null
  durationMinutes: number | null
  address: string | null
  carers: Array<{ name: string; isLead: boolean }>
  /**
   * MARKED_MISSED = office/carer marked it missed; ECM_CONFIRMED = confirmed missed in ECM triage;
   * NOT_ALLOCATED = the time passed with no carer on the visit, so it was not covered;
   * NOT_CHECKED_IN = the visit time passed with no check-in and nobody has closed it (not confirmed).
   */
  source: 'MARKED_MISSED' | 'ECM_CONFIRMED' | 'NOT_ALLOCATED' | 'NOT_CHECKED_IN'
  reason: string | null
  reasonNotes: string | null
}

export type MissedVisitDecisionInput = {
  decision: 'RAISE' | 'NOT_REQUIRED'
  /** SG-2 (RAISE): chosen in the confirm form. */
  category?: SafeguardingCategory
  riskLevel?: SafeguardingRisk
  note?: string
}

/** The safeguarding decision recorded on a visit (shown on the visit page). */
export type MissedVisitDecisionRecord = {
  decision: 'RAISED' | 'NOT_REQUIRED'
  caseId: string | null
  referenceNumber: string | null
  caseStatus: SafeguardingStatus | null
  note: string | null
  decidedAt: string | null
  decidedByName: string | null
}
