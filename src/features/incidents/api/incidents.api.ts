import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import type {
  CorrectIncidentInput,
  CreateIncidentActionInput,
  CreateIncidentInput,
  IncidentAction,
  IncidentAnalytics,
  IncidentAnalyticsFilters,
  IncidentCategoryOption,
  IncidentCarerSuspension,
  CarerSuspensionStatus,
  IncidentSuspensionPreview,
  IncidentStaffAction,
  CarePlanMeasureEvidence,
  IncidentStaffActionInput,
  IncidentExternalBody,
  IncidentExternalBodyInput,
  EmployeeIncidentSuspension,
  IncidentClarificationField,
  IncidentDetail,
  IncidentInvestigation,
  IncidentInvestigatorOption,
  IncidentListFilters,
  IncidentListItem,
  IncidentVisitOption,
  IncidentListResponse,
  IncidentOutcome,
  IncidentReview,
  IncidentSeverity,
  IncidentStats,
  IncidentStatus,
  MyActionItem,
  UpdateIncidentActionInput,
  UpsertIncidentInvestigationInput,
  UpsertIncidentOutcomeInput,
  UpsertIncidentReviewInput,
} from '@/features/incidents/types'

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue
    sp.set(k, String(v))
  }
  const s = sp.toString()
  return s ? `?${s}` : ''
}

export async function fetchIncidentVisitOptions(
  params: { date: string; serviceUserId?: string; employeeId?: string },
  init?: RequestInit,
): Promise<IncidentVisitOption[]> {
  const query = buildQuery(params)
  const res = await apiJson<ApiEnvelope<IncidentVisitOption[]>>(`/incidents/visit-options${query}`, {
    method: 'GET',
    ...init,
  })
  return res.data ?? []
}

export async function fetchIncidentCategories(init?: RequestInit): Promise<IncidentCategoryOption[]> {
  const res = await apiJson<ApiEnvelope<IncidentCategoryOption[]>>('/incidents/categories', {
    method: 'GET',
    ...init,
  })
  return res.data ?? []
}

export async function fetchIncidents(
  filters: IncidentListFilters,
  init?: RequestInit,
): Promise<IncidentListResponse> {
  const query = buildQuery({
    search: filters.search,
    status: filters.status,
    severity: filters.severity,
    severities: filters.severities?.length ? filters.severities.join(',') : undefined,
    closedFrom: filters.closedFrom,
    hasOverdueActions: filters.hasOverdueActions || undefined,
    categoryId: filters.categoryId,
    serviceUserId: filters.serviceUserId,
    employeeId: filters.employeeId,
    reporterEmployeeId: filters.reporterEmployeeId,
    reporterType: filters.reporterType,
    candour: filters.candour,
    locationId: filters.locationId,
    openOnly: filters.openOnly,
    dateField: filters.dateField,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    page: filters.page ?? 1,
    limit: filters.limit ?? 25,
  })
  const res = await apiJson<ApiEnvelope<IncidentListResponse>>(`/incidents${query}`, {
    method: 'GET',
    ...init,
  })
  return res.data
}

export async function fetchIncident(id: string, init?: RequestInit): Promise<IncidentDetail> {
  const res = await apiJson<ApiEnvelope<IncidentDetail>>(`/incidents/${id}`, { method: 'GET', ...init })
  return res.data
}

/** I-1: CQC notifications the incident needs (drafts started, or suggestions), from the server. */
export type IncidentCqcOutcome = {
  drafted: Array<{ id: string; referenceNumber: string; type: string; label: string; reason: string; dueAt: string }>
  suggested: Array<{ type: string; label: string; reason: string }>
}

export function incidentCqcOutcome(meta: unknown): IncidentCqcOutcome | null {
  const raw = (meta as { cqcNotifications?: IncidentCqcOutcome | null } | undefined)?.cqcNotifications
  return raw && Array.isArray(raw.drafted) && Array.isArray(raw.suggested) ? raw : null
}

export async function createIncident(
  input: CreateIncidentInput,
): Promise<{ incident: IncidentListItem; cqcNotifications: IncidentCqcOutcome | null }> {
  const res = await apiJson<ApiEnvelope<IncidentListItem>>('/incidents', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return { incident: res.data, cqcNotifications: incidentCqcOutcome(res.meta) }
}

export async function changeIncidentStatus(
  id: string,
  status: IncidentStatus,
  reason?: string,
  overrideMandatoryActions?: boolean,
  overrideOpenExternalBodies?: boolean,
  overrideIncompleteCandour?: boolean,
): Promise<IncidentListItem> {
  const res = await apiJson<ApiEnvelope<IncidentListItem>>(`/incidents/${id}/status`, {
    method: 'POST',
    body: JSON.stringify({
      status,
      reason,
      overrideMandatoryActions,
      overrideOpenExternalBodies,
      overrideIncompleteCandour,
    }),
  })
  return res.data
}

/** Reported → Under Review; the manager becomes the owner. */
/** SG-1: open cases on the Safeguarding register this incident can be linked to. */
export type IncidentLinkableSafeguardingCase = {
  id: string
  referenceNumber: string
  category: string
  status: string
  raisedAt: string
}

export async function fetchIncidentSafeguardingCases(
  id: string,
  init?: RequestInit,
): Promise<IncidentLinkableSafeguardingCase[]> {
  const res = await apiJson<ApiEnvelope<IncidentLinkableSafeguardingCase[]>>(
    `/incidents/${id}/safeguarding-cases`,
    { method: 'GET', ...init },
  )
  return res.data
}

/** SG-1: open a safeguarding case for the incident, or link it to an open case. */
export async function openOrLinkIncidentSafeguardingCase(
  id: string,
  caseId?: string,
): Promise<{ message: string; data: { id: string; referenceNumber: string } }> {
  const res = await apiJson<ApiEnvelope<{ id: string; referenceNumber: string }>>(
    `/incidents/${id}/safeguarding-case`,
    { method: 'POST', body: JSON.stringify(caseId ? { caseId } : {}) },
  )
  return { message: res.message ?? '', data: res.data }
}

export async function startIncidentReview(id: string): Promise<IncidentListItem> {
  const res = await apiJson<ApiEnvelope<IncidentListItem>>(`/incidents/${id}/start-review`, { method: 'POST' })
  return res.data
}

/** Correct raised details (manager, with a reason; closed incidents must be reopened first). */
export async function correctIncident(
  id: string,
  input: CorrectIncidentInput,
): Promise<{ incident: IncidentListItem; cqcNotifications: IncidentCqcOutcome | null; privacyNotes: string[] }> {
  const res = await apiJson<ApiEnvelope<IncidentListItem>>(`/incidents/${id}/corrections`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  const notes = (res.meta as { privacyNotes?: unknown } | undefined)?.privacyNotes
  return {
    incident: res.data,
    cqcNotifications: incidentCqcOutcome(res.meta),
    privacyNotes: Array.isArray(notes) ? notes.map(String) : [],
  }
}

/** Add a clarification note to the reporter's account (the original text is never changed). */
export async function addIncidentClarification(
  id: string,
  input: { field: IncidentClarificationField; note: string },
): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/incidents/${id}/clarifications`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function changeIncidentSeverity(
  id: string,
  severity: IncidentSeverity,
  reason?: string,
): Promise<IncidentListItem> {
  const res = await apiJson<ApiEnvelope<IncidentListItem>>(`/incidents/${id}/severity`, {
    method: 'POST',
    body: JSON.stringify({ severity, reason }),
  })
  return res.data
}

export async function fetchIncidentStats(
  locationId?: string,
  init?: RequestInit,
): Promise<IncidentStats> {
  const query = buildQuery({ locationId })
  const res = await apiJson<ApiEnvelope<IncidentStats>>(`/incidents/stats${query}`, {
    method: 'GET',
    ...init,
  })
  return res.data
}

export async function fetchIncidentAnalytics(
  filters: IncidentAnalyticsFilters,
  init?: RequestInit,
): Promise<IncidentAnalytics> {
  const query = buildQuery({
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    categoryId: filters.categoryId,
    severity: filters.severity,
    status: filters.status,
    serviceUserId: filters.serviceUserId,
    locationId: filters.locationId,
  })
  const res = await apiJson<ApiEnvelope<IncidentAnalytics>>(`/incidents/analytics${query}`, {
    method: 'GET',
    ...init,
  })
  return res.data
}

export async function upsertIncidentReview(
  id: string,
  input: UpsertIncidentReviewInput,
): Promise<IncidentReview> {
  const res = await apiJson<ApiEnvelope<IncidentReview>>(`/incidents/${id}/review`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return res.data
}

export async function upsertIncidentInvestigation(
  id: string,
  input: UpsertIncidentInvestigationInput,
): Promise<IncidentInvestigation> {
  const res = await apiJson<ApiEnvelope<IncidentInvestigation>>(`/incidents/${id}/investigation`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return res.data
}

/** Users who can lead this incident's investigation. */
export async function fetchIncidentInvestigators(
  id: string,
  opts?: { signal?: AbortSignal },
): Promise<IncidentInvestigatorOption[]> {
  const res = await apiJson<ApiEnvelope<IncidentInvestigatorOption[]>>(
    `/incidents/${id}/investigators`,
    { signal: opts?.signal },
  )
  return res.data
}

export async function pauseIncidentInvestigation(
  id: string,
  input: { reason: string; nextReviewDate: string },
): Promise<void> {
  await apiJson(`/incidents/${id}/investigation/pause`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function resumeIncidentInvestigation(id: string): Promise<void> {
  await apiJson(`/incidents/${id}/investigation/resume`, { method: 'POST' })
}

export async function addIncidentExternalBody(
  id: string,
  input: IncidentExternalBodyInput,
): Promise<IncidentExternalBody> {
  const res = await apiJson<ApiEnvelope<IncidentExternalBody>>(`/incidents/${id}/external-bodies`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return res.data
}

export async function updateIncidentExternalBody(
  id: string,
  bodyId: string,
  input: Partial<IncidentExternalBodyInput>,
): Promise<IncidentExternalBody> {
  const res = await apiJson<ApiEnvelope<IncidentExternalBody>>(`/incidents/${id}/external-bodies/${bodyId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return res.data
}

export async function deleteIncidentExternalBody(id: string, bodyId: string, reason: string): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/incidents/${id}/external-bodies/${bodyId}`, {
    method: 'DELETE',
    body: JSON.stringify({ reason }),
  })
}

/** Visits that suspending this carer would unassign (read-only, for the confirmation). */
export async function previewIncidentCarerSuspension(
  id: string,
  input: { employeeId: string; suspendFrom: string; suspendTo: string },
): Promise<IncidentSuspensionPreview> {
  const q = new URLSearchParams(input)
  const res = await apiJson<ApiEnvelope<IncidentSuspensionPreview>>(
    `/incidents/${id}/suspend-carer/preview?${q.toString()}`,
  )
  return res.data
}

export async function suspendIncidentCarer(
  id: string,
  input: { employeeId?: string; reason: string; suspendFrom: string; suspendTo: string },
): Promise<IncidentCarerSuspension> {
  const res = await apiJson<ApiEnvelope<IncidentCarerSuspension>>(`/incidents/${id}/suspend-carer`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return res.data
}

export async function liftIncidentCarerSuspension(
  id: string,
  suspensionId: string,
  reason: string,
): Promise<IncidentCarerSuspension> {
  const res = await apiJson<ApiEnvelope<IncidentCarerSuspension>>(
    `/incidents/${id}/carer-suspensions/${suspensionId}/lift`,
    { method: 'POST', body: JSON.stringify({ reason }) },
  )
  return res.data
}

export async function continueIncidentCarerSuspension(
  id: string,
  suspensionId: string,
  input: { suspendTo: string; reason: string },
): Promise<IncidentCarerSuspension> {
  const res = await apiJson<ApiEnvelope<IncidentCarerSuspension>>(
    `/incidents/${id}/carer-suspensions/${suspensionId}/continue`,
    { method: 'POST', body: JSON.stringify(input) },
  )
  return res.data
}

export async function createIncidentStaffAction(
  id: string,
  input: IncidentStaffActionInput & { employeeId: string },
): Promise<IncidentStaffAction> {
  const res = await apiJson<ApiEnvelope<IncidentStaffAction>>(`/incidents/${id}/staff-actions`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return res.data
}

export async function updateIncidentStaffAction(
  id: string,
  staffActionId: string,
  input: IncidentStaffActionInput & { changeReason: string },
): Promise<IncidentStaffAction> {
  const res = await apiJson<ApiEnvelope<IncidentStaffAction>>(
    `/incidents/${id}/staff-actions/${staffActionId}`,
    { method: 'PATCH', body: JSON.stringify(input) },
  )
  return res.data
}

export async function removeIncidentStaffAction(
  id: string,
  staffActionId: string,
  reason: string,
): Promise<void> {
  await apiJson<ApiEnvelope<{ id: string }>>(
    `/incidents/${id}/staff-actions/${staffActionId}/remove`,
    { method: 'POST', body: JSON.stringify({ reason }) },
  )
}

export type CandourStep = 'decision' | 'told' | 'written' | 'results' | 'unable' | 'attempts'

/** Duty of Candour: one step for one service user. */
export async function saveCandourStep(
  incidentId: string,
  serviceUserId: string,
  step: CandourStep,
  body: Record<string, unknown>,
): Promise<{ status?: string } | undefined> {
  const res = await apiJson<ApiEnvelope<{ status?: string } | undefined>>(
    `/incidents/${incidentId}/candour/${serviceUserId}/${step}`,
    { method: 'POST', body: JSON.stringify(body) },
  )
  return res.data
}

/** A carer's suspensions across incidents (employee record). */
/** Open carer suspensions (status and dates only) for the "Suspended" tag across the admin. */
export async function fetchOpenCarerSuspensions(opts?: { signal?: AbortSignal }): Promise<CarerSuspensionStatus[]> {
  const res = await apiJson<ApiEnvelope<CarerSuspensionStatus[]>>('/incidents/carer-suspensions/open', {
    signal: opts?.signal,
  })
  return res.data
}

export async function fetchEmployeeIncidentSuspensions(
  employeeId: string,
  opts?: { signal?: AbortSignal },
): Promise<EmployeeIncidentSuspension[]> {
  const res = await apiJson<ApiEnvelope<EmployeeIncidentSuspension[]>>(
    `/incidents/carer-suspensions/by-employee/${employeeId}`,
    { signal: opts?.signal },
  )
  return res.data
}

export async function extendIncidentCarerSuspension(
  id: string,
  suspensionId: string,
  input: { suspendTo: string; reason: string },
): Promise<IncidentCarerSuspension> {
  const res = await apiJson<ApiEnvelope<IncidentCarerSuspension>>(
    `/incidents/${id}/carer-suspensions/${suspensionId}/extend`,
    { method: 'POST', body: JSON.stringify(input) },
  )
  return res.data
}

export async function upsertIncidentOutcome(
  id: string,
  input: UpsertIncidentOutcomeInput,
): Promise<IncidentOutcome> {
  const res = await apiJson<ApiEnvelope<IncidentOutcome>>(`/incidents/${id}/outcome`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return res.data
}

export async function fetchIncidentActions(id: string, init?: RequestInit): Promise<IncidentAction[]> {
  const res = await apiJson<ApiEnvelope<IncidentAction[]>>(`/incidents/${id}/actions`, {
    method: 'GET',
    ...init,
  })
  return res.data ?? []
}

export async function createIncidentAction(
  id: string,
  input: CreateIncidentActionInput,
): Promise<IncidentAction> {
  const res = await apiJson<ApiEnvelope<IncidentAction>>(`/incidents/${id}/actions`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return res.data
}

export async function updateIncidentAction(
  actionId: string,
  input: UpdateIncidentActionInput,
): Promise<IncidentAction> {
  const res = await apiJson<ApiEnvelope<IncidentAction>>(`/incidents/actions/${actionId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return res.data
}

export async function completeIncidentAction(
  actionId: string,
  completionNotes: string,
  completedRecords?: { id: string; label: string }[],
  carePlanVersionId?: string,
): Promise<IncidentAction> {
  const res = await apiJson<ApiEnvelope<IncidentAction>>(`/incidents/actions/${actionId}/complete`, {
    method: 'POST',
    body: JSON.stringify({
      completionNotes,
      ...(completedRecords ? { completedRecords } : {}),
      ...(carePlanVersionId ? { carePlanVersionId } : {}),
    }),
  })
  return res.data
}

/** Care plan update measure: plans to open + published versions that can complete it. */
export async function fetchCarePlanMeasureEvidence(
  actionId: string,
  opts?: { signal?: AbortSignal },
): Promise<CarePlanMeasureEvidence> {
  const res = await apiJson<ApiEnvelope<CarePlanMeasureEvidence>>(
    `/incidents/actions/${actionId}/care-plan-evidence`,
    { signal: opts?.signal },
  )
  return res.data
}

/** Remove a measure added by mistake (reason kept in the audit log). */
export async function removeIncidentAction(actionId: string, reason: string): Promise<void> {
  await apiJson(`/incidents/actions/${actionId}/remove`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export async function fetchMyIncidentActions(init?: RequestInit): Promise<MyActionItem[]> {
  const res = await apiJson<ApiEnvelope<MyActionItem[]>>('/incidents/my-actions', {
    method: 'GET',
    ...init,
  })
  return res.data ?? []
}
