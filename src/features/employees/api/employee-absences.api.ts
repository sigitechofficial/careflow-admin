import { ApiError, apiJson, type ApiEnvelope } from '@/shared/api/api-client'

export const ABSENCE_TYPES = [
  'Holiday',
  'Days Off',
  'Sickness',
  'Casual leave',
  'Non-working Time',
  'Maternity',
  'Paternity',
  'Unauthorised',
  'Other',
] as const
export type AbsenceType = (typeof ABSENCE_TYPES)[number]

export const ABSENCE_PERMISSION_STATUSES = ['Authorised', 'Unauthorised', 'Pending'] as const
export type AbsencePermissionStatus = (typeof ABSENCE_PERMISSION_STATUSES)[number]

export type EmployeeAbsenceRow = {
  id: string
  recordId: string
  recordNo: number
  employeeId: string
  /** Set when the record was auto-created from a holiday booking. */
  holidayId: string | null
  employeeActive: boolean
  workerNumber: string | null
  firstName: string
  surname: string
  employeeName: string
  absenceType: string
  fromDateTime: string
  toDateTime: string
  durationDays: number
  durationHours: number
  month: string
  year: number
  monthYear: string
  monthKey: string
  sicknessFlag: boolean
  /** The employee's Bradford factor today; on sickness records, when General settings shows it. */
  bradford?: BradfordFactor | null
  lastMinuteFlag: boolean
  notes: string | null
  countryVisited: string | null
  trackerStatus: string | null
  returnToWorkCompleted: boolean
  evidenceNotesStatus: string | null
  managerAction: string | null
  comments: string | null
  sponsored: boolean
  immigrationLabel: string | null
  cosWorkerRef: string | null
  visaRtwExpiry: string | null
  permissionStatus: string
  evidenceTypeRequired: string | null
  evidenceHeld: boolean
  evidenceReceivedDate: string | null
  continuousWorkingDaysAbsent: number
  continuousDaysOverridden: boolean
  smsTrigger: string
  smsTriggered: boolean
  smsDeadline: string | null
  smsReported: boolean | null
  smsReportDate: string | null
  riskRating: string
  ukviActionRequired: string
  responsiblePerson: string | null
  nextReviewDate: string | null
  createdAt: string
  updatedAt: string
}

export type BradfordFactor = { score: number; spells: number; days: number }

export type EmployeeAbsencesList = {
  recordCount: number
  bradfordShown?: boolean
  /** Only when the list is for one employee. */
  employeeBradford?: BradfordFactor | null
  totals: {
    durationDays: number
    durationHours: number
    sicknessCount: number
    lastMinuteCount: number
    unauthorisedCount: number
    smsTriggerCount: number
    sponsoredCount: number
  }
  rows: EmployeeAbsenceRow[]
}

export type EmployeeAbsencesParams = {
  month?: string
  employeeId?: string
  absenceType?: AbsenceType
  permissionStatus?: AbsencePermissionStatus
  search?: string
  locationId?: string
  sponsoredOnly?: boolean
  sicknessOnly?: boolean
  lastMinuteOnly?: boolean
  smsTriggerOnly?: boolean
}

export async function fetchEmployeeAbsences(
  params?: EmployeeAbsencesParams,
): Promise<EmployeeAbsencesList> {
  const qs = new URLSearchParams()
  if (params?.month) qs.set('month', params.month)
  if (params?.employeeId) qs.set('employeeId', params.employeeId)
  if (params?.absenceType) qs.set('absenceType', params.absenceType)
  if (params?.permissionStatus) qs.set('permissionStatus', params.permissionStatus)
  if (params?.search?.trim()) qs.set('search', params.search.trim())
  if (params?.locationId) qs.set('locationId', params.locationId)
  if (params?.sponsoredOnly) qs.set('sponsoredOnly', 'true')
  if (params?.sicknessOnly) qs.set('sicknessOnly', 'true')
  if (params?.lastMinuteOnly) qs.set('lastMinuteOnly', 'true')
  if (params?.smsTriggerOnly) qs.set('smsTriggerOnly', 'true')
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const res = await apiJson<ApiEnvelope<EmployeeAbsencesList>>(`/employee-absences${suffix}`, {
    method: 'GET',
  })
  return res.data
}

export type EmployeeAbsenceBody = {
  absenceType?: AbsenceType
  fromDateTime?: string
  toDateTime?: string
  sicknessFlag?: boolean
  lastMinuteFlag?: boolean
  notes?: string | null
  countryVisited?: string | null
  trackerStatus?: string | null
  returnToWorkCompleted?: boolean
  evidenceNotesStatus?: string | null
  managerAction?: string | null
  comments?: string | null
  cosWorkerRef?: string | null
  visaRtwExpiry?: string | null
  permissionStatus?: AbsencePermissionStatus
  evidenceTypeRequired?: string | null
  evidenceHeld?: boolean
  evidenceReceivedDate?: string | null
  continuousWorkingDaysAbsent?: number | null
  smsReported?: boolean | null
  smsReportDate?: string | null
  responsiblePerson?: string | null
  nextReviewDate?: string | null
  /** AB-1: answer to "this overlaps another absence". */
  overlapResolution?: AbsenceOverlapResolution
  /** AB-2: answer to "they are booked on visits during this absence". */
  bookedVisits?: AbsenceBookedVisitChoice
}

export type AbsenceOverlapResolution = 'SAVE_ANYWAY' | 'REPLACE'
export type AbsenceBookedVisitChoice = 'UNASSIGN' | 'KEEP'

/** 409 ABSENCE_OVERLAP: other absences of the same person over this time. */
export type AbsenceOverlapQuestion = {
  code: 'ABSENCE_OVERLAP'
  message: string
  /** Care policies › Overlapping absences: "refuse" leaves only "replace". */
  canSaveAnyway: boolean
  /** False when an overlapping record comes from a holiday booking (change it on the holiday). */
  canReplace: boolean
  overlaps: Array<{
    id: string
    recordId: string
    absenceType: string
    fromDateTime: string
    toDateTime: string
    fromHoliday: boolean
    ifReplaced: string
  }>
}

/** 409 ABSENCE_HAS_BOOKED_VISITS: visits the person is booked on during the absence. */
export type AbsenceBookedVisitsQuestion = {
  code: 'ABSENCE_HAS_BOOKED_VISITS'
  message: string
  total: number
  visits: Array<{
    scheduledJobId: string
    jobName: string | null
    serviceUserName: string | null
    start: string
    end: string | null
  }>
}

export type AbsenceSaveQuestion = AbsenceOverlapQuestion | AbsenceBookedVisitsQuestion

/** The question in a 409 from saving an absence, if it is one the office can answer. */
export function absenceSaveQuestion(error: unknown): AbsenceSaveQuestion | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null
  const body = error.body as { code?: string } | undefined
  if (body?.code === 'ABSENCE_OVERLAP' || body?.code === 'ABSENCE_HAS_BOOKED_VISITS') {
    return body as AbsenceSaveQuestion
  }
  return null
}

/** What saving changed besides the record itself. */
export type EmployeeAbsenceSaveResult = {
  row: EmployeeAbsenceRow
  /** Earlier records shortened, split or removed (AB-1 "replace"). */
  overlapsReplaced?: number
  /** Visits the person was taken off (AB-2). */
  scheduleImpact?: { jobsUnallocated: number }
}

type AbsenceSaveEnvelope = ApiEnvelope<EmployeeAbsenceRow> & {
  meta?: Pick<EmployeeAbsenceSaveResult, 'overlapsReplaced' | 'scheduleImpact'>
}

function saveResult(res: AbsenceSaveEnvelope): EmployeeAbsenceSaveResult {
  return {
    row: res.data,
    overlapsReplaced: res.meta?.overlapsReplaced,
    scheduleImpact: res.meta?.scheduleImpact,
  }
}

export async function createEmployeeAbsence(
  body: EmployeeAbsenceBody & {
    employeeId: string
    absenceType: AbsenceType
    fromDateTime: string
    toDateTime: string
    /** Email the carer that this absence was recorded. */
    notifyByEmail?: boolean
  },
): Promise<EmployeeAbsenceSaveResult> {
  const res = await apiJson<AbsenceSaveEnvelope>('/employee-absences', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return saveResult(res)
}

export async function updateEmployeeAbsence(
  id: string,
  body: EmployeeAbsenceBody,
): Promise<EmployeeAbsenceSaveResult> {
  const res = await apiJson<AbsenceSaveEnvelope>(`/employee-absences/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
  return saveResult(res)
}

export async function deleteEmployeeAbsence(id: string): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/employee-absences/${id}`, { method: 'DELETE' })
}
