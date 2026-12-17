import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import { addDaysToOperationalIso, combineOperationalDateAndHm } from '@/shared/lib/operational-day.util'

/* ─── Types ──────────────────────────────────────────────────────────────── */

export type DoseStatus = 'GIVEN' | 'MISSED' | 'REFUSED' | 'NOT_GIVEN' | 'HELD'
export type DoseExceptionStatus = Exclude<DoseStatus, 'GIVEN'>
export type StockMovementType = 'ADDED' | 'USED' | 'ADJUSTED' | 'WASTED'

/** API: GET /dashboard/medication-overview — the Medication module dashboard. */
export type MedicationOverview = {
  period: { from: string; to: string; days: number }
  /** Look-ahead windows from Settings → Reviews & reminders (medication due soon / reviews). */
  windows?: { dueSoonDays: number; reviewDueSoonDays: number }
  today: { recorded: number; exceptions: number; byStatus: Record<DoseStatus, number> }
  doses: {
    recorded: number
    exceptions: number
    byStatus: Record<DoseStatus, number>
    givenPct: number | null
    timed: number
    onTime: number
    late: number
    early: number
    /** Regular doses given with no due time to compare with. */
    noDueTime: number
    onTimePct: number | null
    timeCriticalLate: number
    prnGiven: number
    controlledGiven: number
    controlledWithoutWitness: number
    awaitingReview: number
  }
  medicines: {
    active: number
    regular: number
    prn: number
    serviceUsersOnMedication: number
    controlled: number
    timeCritical: number
    endingSoon: number
    expired: number
  }
  /** One level per service user on medication: support profile first, else Initial Assessment §9.2. */
  support: {
    recorded: number
    notRecorded: number
    fromProfile: number
    fromAssessment: number
    selfAdministers: number
    prompt: number
    assist: number
    carerAdministers: number
    othersProvide: number
  }
  /** Profile allergies and medication allergies combined. */
  allergies: { serviceUsersWithAllergies: number; onMedicationWithAllergies: number }
  reviews: { overdue: number; dueSoon: number; neverReviewed: number }
  /** Active controlled drugs: running balance from the stock register. */
  controlledStock: { withBalance: number; noBalance: number; belowZero: number }
  /** Carers who gave medicines in the period; `setUp` = a Medication competency exists in Learning. */
  competency: { setUp: boolean; carers: number; current: number }
  packs: {
    active: number
    draft: number
    reviewDue: number
    prescriptionNotChecked: number
    deliveriesAwaitingCountersign: number
    deliveriesFlagged: number
    deliveriesDamaged: number
  }
  stock: Record<StockMovementType, number>
}

/** API: GET /dashboard/medication-exceptions (with list filters). */
export type DoseException = {
  id: string
  status: DoseExceptionStatus
  serviceUserId: string
  serviceUserName: string
  medicationName: string
  dueAt: string | null
  reason: string | null
  notes: string | null
  timeCritical: boolean
  controlled: boolean
  reviewed: boolean
  reviewedAt: string | null
  reviewNotes: string | null
}
export type DoseExceptionList = {
  dateFrom: string
  dateTo: string
  total: number
  awaitingReview: number
  byStatus: Record<DoseExceptionStatus, number>
  items: DoseException[]
}

export type SupportLevelBucket = 'selfAdministers' | 'prompt' | 'assist' | 'carerAdministers' | 'othersProvide'
export type MedicationPeopleFilter = 'NO_SUPPORT_LEVEL' | 'REVIEW_OVERDUE' | 'REVIEW_DUE_SOON' | 'NEVER_REVIEWED'
export type MedicationPerson = {
  id: string
  firstName: string | null
  lastName: string | null
  branch: string | null
  activeMedicines: number
  supportLevel: SupportLevelBucket | null
  supportSource: 'assessment' | 'profile' | null
  hasAssessment: boolean
  lastReviewDate: string | null
  nextReviewDate: string | null
  reviewState: 'NEVER_REVIEWED' | 'OVERDUE' | 'DUE_SOON' | 'NO_NEXT_DATE' | 'UP_TO_DATE'
}
/** API: GET /dashboard/medication-people. */
export type MedicationPeople = {
  total: number
  counts: { noSupportLevel: number; reviewOverdue: number; reviewDueSoon: number; neverReviewed: number }
  reviewDueSoonDays: number
  people: MedicationPerson[]
}

export type MarCompletionCounts = {
  /** Doses a visit covered whose window has passed. */
  due: number
  given: number
  /** Refused, held or not given, with the reason recorded. */
  notGiven: number
  missed: number
  noRecord: number
  notOnVisit: number
  familyOrSelf: number
  percent: number | null
}
/** API: GET /dashboard/mar-completion. */
export type MarCompletion = MarCompletionCounts & {
  rangeStart: string
  rangeEnd: string
  days: number
  noSetTimeMedicines: number
  unclearMedicines: number
  people: Array<MarCompletionCounts & { id: string; firstName: string | null; lastName: string | null; branch: string | null }>
}

/** One person's row on a medicines governance list. */
type GovernancePerson = { id: string; serviceUserId: string; firstName: string | null; lastName: string | null; branch: string | null }

/** API: GET /dashboard/covert-agreements. NO_AGREEMENT rows are packs marked covert. */
export type CovertAgreementRow = GovernancePerson & {
  medicine: string
  decisionDate: string | null
  reviewDate: string | null
  state: 'NO_AGREEMENT' | 'OVERDUE' | 'DUE_SOON' | 'OK'
}
type CovertCounts = { inForce: number; overdue: number; dueSoon: number; noAgreement: number }
export type CovertAgreementList = { counts: CovertCounts; dueSoonDays: number; items: CovertAgreementRow[] }

/** API: GET /dashboard/pharmacy-orders. */
export type PharmacyOrderRow = GovernancePerson & {
  medicines: string[]
  pharmacyName: string
  orderedOn: string
  dueOn: string
  overdue: boolean
}
type OrderCounts = { outstanding: number; overdue: number }
export type PharmacyOrderList = { counts: OrderCounts; items: PharmacyOrderRow[] }

/** API: GET /dashboard/controlled-drugs. */
export type ControlledDrug = GovernancePerson & {
  medicine: string
  /** Null until a delivery or a count opens the register. */
  balance: number | null
  lastCountedAt: string | null
  /** Counted minus the register; null when the count opened the register. */
  lastDifference: number | null
  everyDays: number | null
  dueOn: string | null
  countDue: boolean
}
type ControlledCounts = { total: number; withInterval: number; countDue: number; neverCounted: number; lastCountDiffered: number }
export type ControlledDrugList = { counts: ControlledCounts; items: ControlledDrug[] }

/** API: GET /dashboard/medicines-governance. Errors and audits are null without permission to see those records. */
export type MedicinesGovernance = {
  days: number
  covert: CovertCounts & { dueSoonDays: number }
  orders: OrderCounts
  controlledDrugs: ControlledCounts
  errors: { errors: number; dosesDue: number; perThousand: number | null } | null
  audits: { completed: number; open: number; percent: number | null } | null
}

type PersonRef = { personalDetail?: { firstName?: string | null; lastName?: string | null } | null } | null
type ServiceUserRef = { id: string; firstName?: string | null; lastName?: string | null } | null

/** API: GET /medication-reports/administered and /late-administrations rows. */
export type AdministeredDose = {
  id: string
  serviceUserId: string
  scheduledDateTime: string | null
  actualDateTime: string | null
  doseGiven: string | null
  doseSnapshot: string | null
  medicationNameSnapshot: string | null
  isPrn: boolean
  prnReason: string | null
  supportLevel: string | null
  witnessPresent: boolean | null
  witnessName: string | null
  notes: string | null
  delayMinutes?: number
  medication?: { medicationName: string; isControlledMedication?: boolean; timeCritical?: boolean; category?: { name?: string } | null } | null
  administeredBy?: PersonRef
  serviceUser?: ServiceUserRef
}

/** API: GET /medication-reports/stock-levels rows. */
export type StockMovement = {
  id: string
  quantity: string | null
  unit: string | null
  movementType: StockMovementType
  movementDate: string
  notes: string | null
  medication?: { medicationName: string; serviceUserId: string } | null
  recordedBy?: PersonRef
}

export type Paged<T> = { rows: T[]; total: number; page: number; limit: number }

/* ─── Fetchers ───────────────────────────────────────────────────────────── */

function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '' && v !== false) p.set(k, String(v))
  }
  const s = p.toString()
  return s ? `?${s}` : ''
}

/** The reports API takes ISO date-times; cover whole days in the organisation's timezone. */
function dayRange(dateFrom: string, dateTo: string) {
  const start = combineOperationalDateAndHm(dateFrom, '00:00')
  const nextDay = combineOperationalDateAndHm(addDaysToOperationalIso(dateTo, 1), '00:00')
  return {
    dateFrom: start,
    dateTo: new Date(Date.parse(nextDay) - 1).toISOString(),
  }
}

export async function fetchMedicationOverview(
  params: { days?: number; locationId?: string | null },
  signal?: AbortSignal,
): Promise<MedicationOverview> {
  const res = await apiJson<ApiEnvelope<MedicationOverview>>(`/dashboard/medication-overview${qs(params)}`, {
    method: 'GET',
    signal,
  })
  return res.data
}

export async function fetchMarCompletion(
  params: { days?: number; locationId?: string | null },
  signal?: AbortSignal,
): Promise<MarCompletion> {
  const res = await apiJson<ApiEnvelope<MarCompletion>>(`/dashboard/mar-completion${qs(params)}`, { method: 'GET', signal })
  return res.data
}

export async function fetchMedicinesGovernance<T>(
  list: 'medicines-governance' | 'covert-agreements' | 'pharmacy-orders' | 'controlled-drugs',
  locationId: string | null | undefined,
  signal?: AbortSignal,
): Promise<T> {
  return (await apiJson<ApiEnvelope<T>>(`/dashboard/${list}${qs({ locationId })}`, { method: 'GET', signal })).data
}

export async function fetchMedicationPeople(
  params: { locationId?: string | null; filter?: MedicationPeopleFilter },
  signal?: AbortSignal,
): Promise<MedicationPeople> {
  const res = await apiJson<ApiEnvelope<MedicationPeople>>(`/dashboard/medication-people${qs(params)}`, {
    method: 'GET',
    signal,
  })
  return res.data
}

export async function fetchDoseExceptions(
  params: {
    dateFrom: string
    dateTo: string
    locationId?: string | null
    status?: DoseExceptionStatus
    unreviewedOnly?: boolean
    limit?: number
  },
  signal?: AbortSignal,
): Promise<DoseExceptionList> {
  const res = await apiJson<ApiEnvelope<DoseExceptionList>>(`/dashboard/medication-exceptions${qs(params)}`, {
    method: 'GET',
    signal,
  })
  return res.data
}

export async function fetchDoseReport(
  kind: 'administered' | 'late-administrations',
  params: { dateFrom: string; dateTo: string; page: number; limit: number },
  signal?: AbortSignal,
): Promise<Paged<AdministeredDose>> {
  const res = await apiJson<ApiEnvelope<AdministeredDose[]>>(
    `/medication-reports/${kind}${qs({ ...dayRange(params.dateFrom, params.dateTo), allServiceUsers: true, page: params.page, limit: params.limit })}`,
    { method: 'GET', signal },
  )
  const meta = (res.meta ?? {}) as { total?: number }
  return { rows: res.data ?? [], total: meta.total ?? res.data?.length ?? 0, page: params.page, limit: params.limit }
}

export async function fetchStockMovements(
  params: { dateFrom: string; dateTo: string },
  signal?: AbortSignal,
): Promise<StockMovement[]> {
  const res = await apiJson<ApiEnvelope<StockMovement[]>>(
    `/medication-reports/stock-levels${qs({ ...dayRange(params.dateFrom, params.dateTo), allServiceUsers: true, limit: 200 })}`,
    { method: 'GET', signal },
  )
  return res.data ?? []
}

export async function reviewDose(serviceUserId: string, eventId: string, notes?: string): Promise<void> {
  await apiJson(`/service-users/${serviceUserId}/medication-events/${eventId}/review`, {
    method: 'POST',
    body: JSON.stringify(notes?.trim() ? { notes: notes.trim() } : {}),
  })
}
