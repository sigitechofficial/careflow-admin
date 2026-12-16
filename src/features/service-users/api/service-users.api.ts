import type { LeftCareOutcome } from '@/features/service-users/care-start/left-care'
import type { ApprovalOutcome } from '@/features/approvals/approvals.api'
import { ApiError, apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import { getApiBaseUrl } from '@/shared/lib/api-base'
import { resolveServiceUserIdFromRoute } from '@/features/service-users/service-user-route-id'
import { useAuthStore } from '@/features/auth/store'

export type SuLookupRow = {
  id: string
  name: string
  code: string
  color?: string | null
  category?: string
  /** Funding routes only: the broad billing type (Funding tab) the route comes under. */
  billingFundingTypeId?: string | null
}

export type ServiceUserLookupsBundle = {
  statuses: Array<SuLookupRow & { description?: string | null }>
  titles: SuLookupRow[]
  genders: SuLookupRow[]
  sexes: SuLookupRow[]
  sexualOrientations: SuLookupRow[]
  maritalStatuses: SuLookupRow[]
  careTypes: SuLookupRow[]
  fundingTypes: SuLookupRow[]
  ethnicities: SuLookupRow[]
  languages: SuLookupRow[]
  riskLevels: SuLookupRow[]
  relationshipTypes: SuLookupRow[]
  allergies: SuLookupRow[]
  absenceReasons: SuLookupRow[]
  visitPlanPauseReasons: Array<SuLookupRow & { suggestsUseAbsence?: boolean }>
}

export async function fetchServiceUserLookups(init?: RequestInit): Promise<ServiceUserLookupsBundle> {
  const res = await apiJson<ApiEnvelope<ServiceUserLookupsBundle>>('/service-user-lookups', {
    method: 'GET',
    ...init,
  })
  return res.data
}

export type ServiceUserListEmployeeBrief = {
  id: string
  firstName: string | null
  lastName: string | null
} | null

/** Service User Management Care Plan icon. 7-day amber window; not 30-day due_soon. */
export type CarePlanListStatus = 'none' | 'ok' | 'due_within_week' | 'overdue'

export type ServiceUserListRow = {
  id: string
  serviceUserNumber: string | null
  firstName: string
  lastName: string
  preferredName: string | null
  dateOfBirth: string | null
  isActive: boolean
  archivedAt?: string | null
  recordReviewDueAt?: string | null
  serviceStartDate: string | null
  profilePhotoUrl: string | null
  title: { id: string; name: string; code: string } | null
  gender: { id: string; name: string; code: string } | null
  status: { id: string; name: string; code: string } | null
  careType: { id: string; name: string; code: string } | null
  careLevel?: 'STANDARD' | 'COMPLEX' | null
  fundingType: { id: string; name: string; code: string } | null
  riskLevel: { id: string; name: string; code: string; color: string | null } | null
  location: {
    id: string
    name: string
    zoneName?: string | null
    branchName?: string | null
    branchLayers?: string[]
    displayLabel?: string
  } | null
  keyWorker: ServiceUserListEmployeeBrief
  namedNurse: ServiceUserListEmployeeBrief
  createdAt?: string | null
  createdById?: string | null
  createdByName?: string | null
  /** True when an absence spans today (start ≤ today ≤ end or open-ended). */
  hasActiveAbsence?: boolean
  /** True when a current ACTIVE flash message exists and is not past displayUntil. */
  hasActiveFlashMessage?: boolean
  /**
   * Derived Care Plan row-icon status for this service user.
   * Published plans only; 7-day amber window (not the 30-day due_soon review status).
   */
  carePlanListStatus?: CarePlanListStatus
}

export type ServiceUserListMeta = {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export type ListServiceUsersParams = {
  page?: number
  limit?: number
  search?: string
  statusId?: string
  showInactive?: boolean
  showDeleted?: boolean
  /** Only people archived after leaving care; they are in no other list. */
  showArchived?: boolean
  /** Only people who left care whose records are due a review. */
  reviewDue?: boolean
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
  /** Branch / location scope (singular). */
  locationId?: string
  /** Several branches (e.g. every branch in a zone); takes precedence over `locationId`. */
  locationIds?: string[]
  riskLevelId?: string
  careTypeId?: string
  fundingTypeId?: string
  serviceStartDateFrom?: string
  serviceStartDateTo?: string
  ageMin?: number
  ageMax?: number
  hasActiveFlashMessage?: boolean
  hospitalisedOnly?: boolean
  unassignedKeyWorker?: boolean
  carePlanListStatus?: CarePlanListStatus
  carePlanFormIds?: string[]
  medicalConditionId?: string
  medicalConditionIds?: string[]
  initialAssessmentStatus?: 'none' | 'in_progress' | 'awaiting_review' | 'completed'
  missedVisitsMin?: number
  missedVisitsFrom?: string
  missedVisitsTo?: string
  loneWorkerRisk?: boolean
  verbalAltercation?: boolean
  physicalAltercation?: boolean
  dateOfDeathFrom?: string
  dateOfDeathTo?: string
  physicalAbuseToSu?: boolean
  domesticViolence?: boolean
  safeguardingHistory?: boolean
}

export type ServiceUserDetailContact = {
  id: string
  firstName: string
  lastName: string | null
  phone: string | null
  mobile: string | null
  email: string | null
  address: string | null
  isPrimary: boolean
  isEmergencyContact: boolean
  canReceiveUpdates: boolean
  notes: string | null
  /** RP-56: a professional (referrer, GP, social worker) — never family / next of kin. */
  isProfessional?: boolean
  organisation?: string | null
  role?: string | null
  professionalReference?: string | null
  relationshipType: { id: string; name: string; code: string } | null
}

/** RP-10: the enquiry the person was converted from, and what agreed their care. */
/** A4: one enquiry or referral in the person's history (newest first). */
export type ServiceUserReferral = {
  id: string
  reference: string
  kind: 'ENQUIRY' | 'REFERRAL'
  stage: string
  isOrigin: boolean
  referredBy: string | null
  referrerRole: string | null
  source: string
  reason: string | null
  hoursPerWeek: number | null
  visitsPerDay: number | null
  receivedAt: string
}

export type ServiceUserOriginEnquiry = {
  id: string
  reference: string
  kind: 'ENQUIRY' | 'REFERRAL'
  stage: string
  referringOrganisation: string | null
  acceptedQuote: {
    quotationId: string
    versionId: string
    quotationNumber: string
    versionNumber: number
    acceptedAt: string
    weeklyTotal: number | null
  } | null
  commissioning: { reference: string; commissionedBy: string | null; confirmedOn: string | null } | null
}

export type ServiceUserDetailReference = {
  id: string
  referenceType: string
  referenceValue: string
  notes: string | null
}

export type ServiceUserDetailAssignment = {
  id: string
  keyWorkerId: string | null
  namedNurseId: string | null
  locationId: string | null
  startDate: string | null
  endDate: string | null
  notes: string | null
  keyWorker: ServiceUserListEmployeeBrief
  namedNurse: ServiceUserListEmployeeBrief
  location: {
    id: string
    name: string
    zoneName?: string | null
    branchName?: string | null
    branchLayers?: string[]
    displayLabel?: string
  } | null
} | null

export type ServiceUserDetailAddress = {
  id: string
  addressLine1: string | null
  addressLine2: string | null
  town: string | null
  county: string | null
  country: string | null
  postcode: string | null
  secondaryPostcode: string | null
  latitude: unknown
  longitude: unknown
  accessInstructions: string | null
  /** The key-safe code is stored encrypted and never sent; "••••" when one is recorded (RP-41). */
  keySafeNumberMasked: string | null
  hasKeySafeNumber: boolean
  accessMethod: string | null
  keySafeLocation: string | null
} | null

export type ServiceUserDetailPhoto = {
  id: string
  fileName: string
  originalName: string
  fileUrl: string
  mimeType: string
  isProfilePhoto: boolean
  uploadedAt: string
} | null

/** Aligned with Nest `mapServiceUserDetail` JSON shape. */
export type ServiceUserDetail = {
  /** RP-10: set when the person came from an enquiry. */
  originEnquiry?: ServiceUserOriginEnquiry | null
  /** A4: every enquiry and referral for this person, newest first. */
  referralHistory?: ServiceUserReferral[]
  id: string
  serviceUserNumber: string | null
  residentId: string | null
  residentGuid: string | null
  firstName: string
  middleName: string | null
  lastName: string
  preferredName: string | null
  dateOfBirth: string | null
  email: string | null
  phone: string | null
  mobile: string | null
  nhsNumber: string | null
  socialServicesRef: string | null
  nationalInsuranceNumber: string | null
  serviceStartDate: string | null
  serviceEndDate: string | null
  archivedAt?: string | null
  recordReviewDueAt?: string | null
  profilePhotoUrl: string | null
  notes: string | null
  defaultChargeCardId?: string | null
  defaultChargeCard?: { id: string; name: string; code: string; status: string } | null
  /** How often this client is invoiced: WEEKLY or MONTHLY. */
  invoiceBillingFrequency?: 'WEEKLY' | 'MONTHLY' | string
  isActive: boolean
  createdAt: string
  updatedAt: string
  title: { id: string; name: string; code: string } | null
  gender: { id: string; name: string; code: string } | null
  maritalStatus: { id: string; name: string; code: string } | null
  status: { id: string; name: string; code: string } | null
  careType: { id: string; name: string; code: string } | null
  careLevel?: 'STANDARD' | 'COMPLEX' | null
  fundingType: { id: string; name: string; code: string } | null
  /** Broad billing type of the primary funding line (Funding tab); the route above is a more detailed list. */
  billingFundingType?: string | null
  /** True when the funding route comes from the main funding line (change it on the Funding tab). */
  fundingRouteFromLine?: boolean
  /** Who pays: the funder on the main funding line. Null when no funding is set up. */
  currentFunderName?: string | null
  riskLevel: { id: string; name: string; code: string; color: string | null } | null
  location: {
    id: string
    name: string
    zoneName?: string | null
    branchName?: string | null
    branchLayers?: string[]
    displayLabel?: string
  } | null
  serviceUserAreaId?: string | null
  serviceUserArea?: {
    id: string
    name: string
    code: string
    scheduleAreaId: string
    postcodes: string[]
  } | null
  keyWorker: ServiceUserListEmployeeBrief
  namedNurse: ServiceUserListEmployeeBrief
  address: ServiceUserDetailAddress
  contacts: ServiceUserDetailContact[]
  references: ServiceUserDetailReference[]
  assignment: ServiceUserDetailAssignment
  profilePhoto: ServiceUserDetailPhoto
  photos: Array<NonNullable<ServiceUserDetailPhoto>>
}

export async function fetchServiceUser(id: string, init?: RequestInit): Promise<ServiceUserDetail> {
  const serviceUserId = resolveServiceUserIdFromRoute(id)
  if (!serviceUserId) {
    throw new ApiError('Service user id is missing', 0)
  }
  const res = await apiJson<ApiEnvelope<ServiceUserDetail>>(
    `/service-users/${serviceUserId}`,
    { method: 'GET', ...init },
  )
  const payload = res.data as ServiceUserDetail | { data: ServiceUserDetail } | null | undefined
  if (payload && typeof payload === 'object' && 'data' in payload && payload.data && typeof payload.data === 'object' && 'id' in payload.data) {
    return payload.data
  }
  if (payload && typeof payload === 'object' && 'id' in payload) {
    return payload as ServiceUserDetail
  }
  throw new ApiError(
    'Invalid service user response from API. Confirm VITE_API_BASE_URL points at the Nest API (e.g. http://localhost:3000).',
    0,
  )
}

export async function deleteServiceUser(serviceUserId: string): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}`, { method: 'DELETE' })
}

export type EnterpriseFundingStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'ENDED'
  | 'REJECTED'
  | 'UNKNOWN'

export type EnterpriseFundingTypeRow = {
  id: string
  name: string
  code: string
  description?: string | null
}

export type EnterpriseFunderRow = {
  id: string
  name: string
  code: string | null
  fundingTypeId?: string | null
  fundingType?: { id: string; name: string; code: string } | null
  defaultChargeCardId?: string | null
  /** The funder's standard rates. */
  defaultChargeCard?: { id: string; name: string } | null
  contactName?: string | null
  email?: string | null
  phone?: string | null
  notes?: string | null
  isActive?: boolean
  paymentTerms?: string | null
  addressLine1?: string | null
  addressLine2?: string | null
  town?: string | null
  county?: string | null
  country?: string | null
  postcode?: string | null
}

export type EnterpriseServiceUserFundingRow = {
  id: string
  serviceUserId: string
  fundingTypeId: string
  funderId: string | null
  fundingRouteId?: string | null
  fundingRoute?: { id: string; name: string; code: string; billingFundingTypeId: string | null } | null
  status: EnterpriseFundingStatus
  fundingReference: string | null
  approvalReference: string | null
  packageName: string | null
  startDate: string | null
  endDate: string | null
  weeklyBudget: string | null
  hourlyRate: string | null
  contributionAmount: string | null
  splitPercent: string | null
  splitPriority: number
  purchaseOrderNumber: string | null
  purchaseOrderExpiresAt: string | null
  authorisedWeeklyHours: number | null
  billingContactName: string | null
  billingContactEmail: string | null
  billingContactPhone: string | null
  billingAddressLine1: string | null
  billingAddressLine2: string | null
  billingTown: string | null
  billingCounty: string | null
  billingCountry: string | null
  billingPostcode: string | null
  invoiceGroupingRule: string | null
  defaultChargeCardId: string | null
  isPrimary: boolean
  isActive: boolean
  approvedAt: string | null
  approvedById: string | null
  reviewDate: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  fundingType: { id: string; name: string; code: string }
  funder: {
    id: string
    name: string
    code: string | null
    paymentTerms?: string | null
    defaultChargeCardId?: string | null
    defaultChargeCard?: { id: string; name: string; code: string; status: string } | null
  } | null
  defaultChargeCard?: { id: string; name: string; code: string; status: string } | null
  approvedBy: { id: string; email: string; firstName: string | null; lastName: string | null } | null
}

export type FundingPaginationMeta = {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNextPage?: boolean
  hasPrevPage?: boolean
}

export async function listEnterpriseFundingTypes(options?: { limit?: number }): Promise<EnterpriseFundingTypeRow[]> {
  const qs = new URLSearchParams()
  qs.set('limit', String(options?.limit ?? 200))
  const res = await apiJson<ApiEnvelope<EnterpriseFundingTypeRow[]>>(`/funding-types?${qs}`, { method: 'GET' })
  return res.data
}

export async function listEnterpriseFunders(options?: {
  limit?: number
  isActive?: boolean
  /** Also return this person's own private payer account (their Funding tab); never listed otherwise. */
  serviceUserId?: string
}): Promise<EnterpriseFunderRow[]> {
  const qs = new URLSearchParams()
  qs.set('limit', String(Math.min(options?.limit ?? 200, 500)))
  if (options?.isActive !== undefined) qs.set('isActive', String(options.isActive))
  if (options?.serviceUserId) qs.set('serviceUserId', options.serviceUserId)
  const res = await apiJson<ApiEnvelope<EnterpriseFunderRow[]>>(`/funders?${qs}`, { method: 'GET' })
  return res.data
}

export type UpdateEnterpriseFunderBody = {
  name?: string
  code?: string | null
  fundingTypeId?: string | null
  contactName?: string | null
  email?: string | null
  phone?: string | null
  notes?: string | null
  paymentTerms?: string | null
  defaultChargeCardId?: string | null
  addressLine1?: string | null
  addressLine2?: string | null
  town?: string | null
  county?: string | null
  postcode?: string | null
}

export async function createEnterpriseFunder(
  body: UpdateEnterpriseFunderBody & { name: string },
): Promise<EnterpriseFunderRow> {
  const res = await apiJson<ApiEnvelope<EnterpriseFunderRow>>('/funders', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return res.data
}

export async function deleteEnterpriseFunder(funderId: string): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/funders/${funderId}`, { method: 'DELETE' })
}

export async function updateEnterpriseFunder(
  funderId: string,
  body: UpdateEnterpriseFunderBody,
): Promise<EnterpriseFunderRow> {
  const res = await apiJson<ApiEnvelope<EnterpriseFunderRow>>(`/funders/${funderId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
  return res.data
}

export async function listServiceUserEnterpriseFundings(
  serviceUserId: string,
  params?: { page?: number; limit?: number },
): Promise<{ rows: EnterpriseServiceUserFundingRow[]; meta: FundingPaginationMeta }> {
  const qs = new URLSearchParams()
  if (params?.page != null) qs.set('page', String(params.page))
  if (params?.limit != null) qs.set('limit', String(params.limit))
  const q = qs.toString()
  const res = await apiJson<ApiEnvelope<EnterpriseServiceUserFundingRow[]>>(
    `/service-users/${serviceUserId}/funding${q ? `?${q}` : ''}`,
    { method: 'GET' },
  )
  const meta = (res.meta ?? {}) as Partial<FundingPaginationMeta>
  return {
    rows: res.data,
    meta: {
      page: meta.page ?? 1,
      limit: meta.limit ?? 20,
      total: meta.total ?? res.data.length,
      totalPages: meta.totalPages ?? 1,
      hasNextPage: meta.hasNextPage,
      hasPrevPage: meta.hasPrevPage,
    },
  }
}

export async function getServiceUserEnterpriseFunding(
  serviceUserId: string,
  fundingId: string,
): Promise<EnterpriseServiceUserFundingRow> {
  const res = await apiJson<ApiEnvelope<EnterpriseServiceUserFundingRow>>(
    `/service-users/${serviceUserId}/funding/${fundingId}`,
    { method: 'GET' },
  )
  return res.data
}

export type CreateEnterpriseServiceUserFundingBody = {
  fundingTypeId: string
  funderId?: string | null
  /** How this line is funded (a funding route under the funder's type). */
  fundingRouteId?: string | null
  fundingReference?: string | null
  approvalReference?: string | null
  packageName?: string | null
  startDate?: string | null
  endDate?: string | null
  weeklyBudget?: number | null
  hourlyRate?: number | null
  contributionAmount?: number | null
  splitPercent?: number | null
  splitPriority?: number
  purchaseOrderNumber?: string | null
  purchaseOrderExpiresAt?: string | null
  authorisedWeeklyHours?: number | null
  billingContactName?: string | null
  billingContactEmail?: string | null
  billingContactPhone?: string | null
  billingAddressLine1?: string | null
  billingAddressLine2?: string | null
  billingTown?: string | null
  billingCounty?: string | null
  billingCountry?: string | null
  billingPostcode?: string | null
  invoiceGroupingRule?: string | null
  defaultChargeCardId?: string | null
  isPrimary?: boolean
  reviewDate?: string | null
  notes?: string | null
}

export async function createServiceUserEnterpriseFunding(
  serviceUserId: string,
  body: CreateEnterpriseServiceUserFundingBody,
): Promise<EnterpriseServiceUserFundingRow> {
  const res = await apiJson<ApiEnvelope<EnterpriseServiceUserFundingRow>>(
    `/service-users/${serviceUserId}/funding`,
    { method: 'POST', body: JSON.stringify(body) },
  )
  return res.data
}

export async function updateServiceUserEnterpriseFunding(
  serviceUserId: string,
  fundingId: string,
  body: Partial<CreateEnterpriseServiceUserFundingBody>,
): Promise<EnterpriseServiceUserFundingRow> {
  const res = await apiJson<ApiEnvelope<EnterpriseServiceUserFundingRow>>(
    `/service-users/${serviceUserId}/funding/${fundingId}`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
  return res.data
}

export async function deleteServiceUserEnterpriseFunding(serviceUserId: string, fundingId: string): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/funding/${fundingId}`, { method: 'DELETE' })
}

export type FundingSplitLineBody = {
  fundingId: string
  /** 0–100 (two decimals); null = no split. */
  splitPercent: number | null
  splitPriority?: number
}

/**
 * Change several lines' splits in one transaction. Splits must total exactly 100% wherever lines
 * overlap (RP-21), so a 60/40 → 70/30 change cannot be made one line at a time.
 */
export async function updateServiceUserFundingSplits(
  serviceUserId: string,
  lines: FundingSplitLineBody[],
): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/funding-splits`, {
    method: 'PUT',
    body: JSON.stringify({ lines }),
  })
}

export async function setPrimaryServiceUserEnterpriseFunding(
  serviceUserId: string,
  fundingId: string,
): Promise<EnterpriseServiceUserFundingRow> {
  const res = await apiJson<ApiEnvelope<EnterpriseServiceUserFundingRow>>(
    `/service-users/${serviceUserId}/funding/${fundingId}/set-primary`,
    { method: 'PATCH', body: JSON.stringify({}) },
  )
  return res.data
}

export async function approveServiceUserEnterpriseFunding(
  serviceUserId: string,
  fundingId: string,
  body?: { approvalReference?: string | null; notes?: string | null },
): Promise<{ row: EnterpriseServiceUserFundingRow; approval?: ApprovalOutcome }> {
  // RP-37: approved now (by someone who did not set up / last change the line), or sent for approval.
  const res = await apiJson<ApiEnvelope<EnterpriseServiceUserFundingRow> & { approval?: ApprovalOutcome }>(
    `/service-users/${serviceUserId}/funding/${fundingId}/approve`,
    { method: 'PATCH', body: JSON.stringify(body ?? {}) },
  )
  return { row: res.data as EnterpriseServiceUserFundingRow, approval: res.approval }
}

/**
 * RP-20: a funding line's status changes only through these commands (the API has no "set status").
 * Reject: Pending / Unknown. Suspend: Approved / Active. Resume: Suspended, through approval (RP-37).
 */
export async function rejectServiceUserEnterpriseFunding(serviceUserId: string, fundingId: string, reason: string) {
  const res = await apiJson<ApiEnvelope<EnterpriseServiceUserFundingRow>>(
    `/service-users/${serviceUserId}/funding/${fundingId}/reject`,
    { method: 'PATCH', body: JSON.stringify({ reason }) },
  )
  return res.data
}

export async function suspendServiceUserEnterpriseFunding(serviceUserId: string, fundingId: string, reason: string) {
  const res = await apiJson<ApiEnvelope<EnterpriseServiceUserFundingRow>>(
    `/service-users/${serviceUserId}/funding/${fundingId}/suspend`,
    { method: 'PATCH', body: JSON.stringify({ reason }) },
  )
  return res.data
}

export async function resumeServiceUserEnterpriseFunding(
  serviceUserId: string,
  fundingId: string,
  notes?: string,
): Promise<{ row: EnterpriseServiceUserFundingRow; approval?: ApprovalOutcome }> {
  const res = await apiJson<ApiEnvelope<EnterpriseServiceUserFundingRow> & { approval?: ApprovalOutcome }>(
    `/service-users/${serviceUserId}/funding/${fundingId}/resume`,
    { method: 'PATCH', body: JSON.stringify({ notes: notes || undefined }) },
  )
  return { row: res.data as EnterpriseServiceUserFundingRow, approval: res.approval }
}

export async function endServiceUserEnterpriseFunding(
  serviceUserId: string,
  fundingId: string,
  body: { endDate: string; reason?: string | null; notes?: string | null },
): Promise<EnterpriseServiceUserFundingRow> {
  const res = await apiJson<ApiEnvelope<EnterpriseServiceUserFundingRow>>(
    `/service-users/${serviceUserId}/funding/${fundingId}/end`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
  return res.data
}

export async function patchServiceUserFundingRefs(
  serviceUserId: string,
  body: { socialServicesRef?: string | null; nhsNumber?: string | null; confirmDuplicateNhs?: boolean },
): Promise<{ nhsNumber: string | null; socialServicesRef: string | null }> {
  const res = await apiJson<ApiEnvelope<{ nhsNumber: string | null; socialServicesRef: string | null }>>(
    `/service-users/${serviceUserId}/funding`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
  return res.data
}

export type ServiceUserInventoryItem = {
  id: string
  serviceUserId: string
  itemName: string
  quantity: number
  itemValue: string | null
  description: string
  location: string
  itemPhotoUrl: string | null
  dateDeposited: string
  witnessSignatureDataUrl: string | null
  createdAt: string
  updatedAt: string
}

export type CreateServiceUserInventoryItemPayload = {
  itemName: string
  quantity?: number
  itemValue?: string
  description: string
  location: string
  dateDeposited: string
  witnessSignatureDataUrl?: string
}

export type UpdateServiceUserInventoryItemPayload = Partial<CreateServiceUserInventoryItemPayload>

export async function listServiceUserInventory(
  serviceUserId: string,
  init?: RequestInit,
): Promise<ServiceUserInventoryItem[]> {
  const res = await apiJson<ApiEnvelope<ServiceUserInventoryItem[]>>(`/service-users/${serviceUserId}/inventory`, {
    method: 'GET',
    ...init,
  })
  return res.data
}

export async function createServiceUserInventoryItem(
  serviceUserId: string,
  body: CreateServiceUserInventoryItemPayload,
): Promise<ServiceUserInventoryItem> {
  const res = await apiJson<ApiEnvelope<ServiceUserInventoryItem>>(`/service-users/${serviceUserId}/inventory`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return res.data
}

export async function updateServiceUserInventoryItem(
  serviceUserId: string,
  itemId: string,
  body: UpdateServiceUserInventoryItemPayload,
): Promise<ServiceUserInventoryItem> {
  const res = await apiJson<ApiEnvelope<ServiceUserInventoryItem>>(
    `/service-users/${serviceUserId}/inventory/${itemId}`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
  return res.data
}

export async function deleteServiceUserInventoryItem(serviceUserId: string, itemId: string): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/inventory/${itemId}`, { method: 'DELETE' })
}

export async function uploadServiceUserInventoryItemPhoto(
  serviceUserId: string,
  itemId: string,
  file: File,
): Promise<ServiceUserInventoryItem> {
  const base = getApiBaseUrl()
  if (!base) {
    throw new ApiError('API base URL is not configured (set VITE_API_BASE_URL).', 0)
  }
  const url = `${base}/service-users/${serviceUserId}/inventory/${itemId}/photo`
  const token = useAuthStore.getState().accessToken
  const headers = new Headers()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(url, { method: 'POST', headers, body: form })
  const text = await res.text()
  let bodyJson: unknown = null
  try {
    bodyJson = text ? JSON.parse(text) : null
  } catch {
    bodyJson = text
  }
  if (!res.ok) {
    const msg =
      typeof bodyJson === 'object' && bodyJson !== null && 'message' in bodyJson
        ? String((bodyJson as { message: unknown }).message)
        : res.statusText
    throw new ApiError(msg || 'Upload failed', res.status, bodyJson)
  }
  const envelope = bodyJson as ApiEnvelope<ServiceUserInventoryItem>
  if (envelope.data && typeof envelope.data === 'object' && 'id' in envelope.data) {
    return envelope.data as ServiceUserInventoryItem
  }
  throw new ApiError('Upload succeeded but item was not returned.', res.status, bodyJson)
}

export type ServiceUserAllergyRow = {
  id: string
  serviceUserId: string
  allergyCatalogId: string | null
  allergyName: string
  comment: string
  createdAt: string
  updatedAt: string
}

export type CreateServiceUserAllergyPayload = {
  allergyCatalogId?: string
  allergyName?: string
  comment: string
}

export type UpdateServiceUserAllergyPayload = Partial<CreateServiceUserAllergyPayload>

export async function listServiceUserAllergies(
  serviceUserId: string,
  init?: RequestInit,
): Promise<ServiceUserAllergyRow[]> {
  const res = await apiJson<ApiEnvelope<ServiceUserAllergyRow[]>>(`/service-users/${serviceUserId}/allergies`, {
    method: 'GET',
    ...init,
  })
  return res.data
}

export type ServiceUserMedicationLookupNested = {
  requiresBodyMapSite?: boolean
  id: string
  name: string
  code: string
} | null

export type MedicationScheduleSummary = {
  id: string
  dueTime: string | null
  dose?: string | null
  dueVisitName: string | null
  roundId?: string | null
  frequencyText?: string | null
  daysOfWeek?: string[]
}

/** List row from `GET /service-users/:id/medications` (aligned with Prisma + Nest includes). */
export type MedicationRecordStatusValue = 'ACTIVE' | 'ENDED' | 'PAUSED' | 'CANCELLED'

export type ServiceUserMedicationRow = {
  id: string
  serviceUserId: string
  medicationName: string
  medicationKind?: 'REGULAR' | 'PRN'
  dose: string | null
  strength: string | null
  status: MedicationRecordStatusValue | string
  startDate: string | null
  endDate: string | null
  expiryDate?: string | null
  howAssisted?: string | null
  reasonForMedication?: string | null
  instructions: string | null
  notes?: string | null
  frequencyText: string | null
  statusEndReason?: 'MANUAL' | 'END_DATE' | null
  statusEndedAt?: string | null
  statusEndedBy?: {
    id: string
    firstName: string | null
    lastName: string | null
    email: string | null
  } | null
  schedulePattern?: 'DAILY' | 'WEEKLY' | 'MONTHLY' | null
  frequencyIntervalDays?: number | null
  monthlyDayOfMonth?: number | null
  monthlyAnchorToStartDate?: boolean | null
  isControlledMedication: boolean
  isDecongestantMedication: boolean
  timeCritical?: boolean
  timeToleranceMinutes?: number
  /** PRN only, optional limits. */
  prnMinGapHours?: number | null
  prnMaxDosesIn24Hours?: number | null
  prnMaxDosePerTime?: string | null
  route?: ServiceUserMedicationLookupNested
  frequency?: ServiceUserMedicationLookupNested
  medicationType?: ServiceUserMedicationLookupNested
  category?: ServiceUserMedicationLookupNested
  medicationPack?: { id: string; name: string } | null
  schedules?: MedicationScheduleSummary[]
  deletedAt?: string | null
}

export type MedicationPackItemRow = {
  id: string
  medicationPackId: string
  medicationName: string
  strength: string | null
  notes: string | null
  sortOrder: number
}

export type MedicationPackTypeValue = 'BLISTER' | 'DOSSETTE' | 'NOMAD' | 'OTHER'
export type MedicationPackStatusValue = 'DRAFT' | 'ACTIVE' | 'SUPERSEDED' | 'ENDED'
export type MedicationPackMemberStatusValue = 'ACTIVE' | 'ENDED'

export type MedicationPackRow = {
  id: string
  serviceUserId: string
  name: string
  description: string | null
  packType: MedicationPackTypeValue
  status: MedicationPackStatusValue
  cycleNumber: number
  roundLabel: string | null
  pharmacyName: string | null
  pharmacyPhone: string | null
  gpName: string | null
  gpSurgery: string | null
  nhsNumber: string | null
  startDate: string | null
  endDate: string | null
  publishedAt: string | null
  supersededAt: string | null
  supersededByPackId: string | null
  endedAt: string | null
  items: MedicationPackItemRow[]
}

export type MedicationPackAdminRulesPayload = {
  mcaCapacity: boolean
  mcaBestInterests: boolean
  mcaPrescriberList: boolean
  witnessRound?: string
  covert?: 'no' | 'yes'
  prnOverride?: 'no' | 'yes'
  lateAllowed?: 'yes' | 'no'
  lateHours?: number
  reviewMode?: 'exceptions' | 'always'
  riskNotes?: string
}

export type CreateMedicationPackPayload = {
  name: string
  description?: string
  packType?: MedicationPackTypeValue
  cycleNumber?: number
  roundLabel?: string
  pharmacyName?: string
  pharmacyPhone?: string
  gpName?: string
  gpSurgery?: string
  nhsNumber?: string
  startDate?: string
  endDate?: string
  cycleDurationDays?: number
  reviewDate?: string
  prescriptionChecked?: boolean
  prescriptionCheckedBy?: string
  prescriptionCheckedAt?: string
  generateAheadDays?: number
  adminRules?: MedicationPackAdminRulesPayload
}

export type MedicationPackMemberRow = {
  id: string
  medicationPackId: string
  serviceUserMedicationId: string
  status: MedicationPackMemberStatusValue
  linkedAt: string
  endedAt: string | null
  serviceUserMedication?: {
    id: string
    medicationName: string
    strength: string | null
    dose: string | null
    instructions: string | null
    medicationKind?: 'REGULAR' | 'PRN'
    isControlledMedication?: boolean
    route?: { id: string; name: string } | null
    schedules?: Array<{ id: string; dueTime: string | null; dose?: string | null }>
  }
}

export type MedicationPackManifestLine = {
  id: string
  serviceUserMedicationId: string | null
  medicationName: string
  strength: string | null
  dose: string | null
  routeName: string | null
  instructions: string | null
  roundLabels: string | null
  tabletDescription: string | null
  sortOrder: number
}

export type MedicationPackManifest = {
  packId: string
  snapshotId: string | null
  packName: string
  packType: MedicationPackTypeValue
  cycleNumber: number
  source: 'PUBLISHED' | 'LIVE'
  pharmacyName: string | null
  pharmacyPhone: string | null
  gpName: string | null
  gpSurgery: string | null
  nhsNumber: string | null
  startDate: string | null
  endDate: string | null
  publishedAt: string | null
  lines: MedicationPackManifestLine[]
}

export type CreateMedicationPackItemPayload = {
  medicationName: string
  strength?: string
  notes?: string
  sortOrder?: number
}

export type ListServiceUserMedicationsParams = {
  page?: number
  limit?: number
  search?: string
  showPastEndDate?: boolean
  archivedOnly?: boolean
}

export async function listServiceUserMedications(
  serviceUserId: string,
  params: ListServiceUserMedicationsParams = {},
  init?: RequestInit,
): Promise<{ rows: ServiceUserMedicationRow[]; meta: ServiceUserListMeta }> {
  const qs = new URLSearchParams()
  if (params.page != null) qs.set('page', String(params.page))
  if (params.limit != null) qs.set('limit', String(params.limit))
  if (params.search?.trim()) qs.set('search', params.search.trim())
  if (params.showPastEndDate === true) qs.set('showPastEndDate', 'true')
  if (params.archivedOnly === true) qs.set('archivedOnly', 'true')
  const q = qs.toString()
  const res = await apiJson<ApiEnvelope<ServiceUserMedicationRow[]>>(
    `/service-users/${serviceUserId}/medications${q ? `?${q}` : ''}`,
    { method: 'GET', ...init },
  )
  const meta = (res.meta ?? {}) as Partial<ServiceUserListMeta>
  return {
    rows: res.data,
    meta: {
      page: meta.page ?? 1,
      limit: meta.limit ?? 20,
      total: meta.total ?? res.data.length,
      totalPages: meta.totalPages ?? 1,
      hasNextPage: meta.hasNextPage ?? false,
      hasPrevPage: meta.hasPrevPage ?? false,
    },
  }
}

export type MedicationLookupRow = {
  id: string
  name: string
  code: string
  requiresBodyMapSite?: boolean
}

export type MedicationRoundLookupRow = MedicationLookupRow & {
  time?: string | null
  windowStart?: string | null
  windowEnd?: string | null
  sortOrder?: number | null
}

export type MedicationStatusCodeLookupRow = {
  id: string
  code: string
  label: string
  color: string
  textColor: string
  category: string
  administrationStatus?: string
  reasonRequirement: string
  managerReviewRequirement: string
  sortOrder: number
  isActive: boolean
}

export type MedicationLookupsBundle = {
  types: MedicationLookupRow[]
  routes: MedicationLookupRow[]
  categories: MedicationLookupRow[]
  frequencies: MedicationLookupRow[]
  rounds: MedicationRoundLookupRow[]
  notGivenReasons: MedicationLookupRow[]
  statusCodes?: MedicationStatusCodeLookupRow[]
}

export async function fetchMedicationLookups(): Promise<MedicationLookupsBundle> {
  const res = await apiJson<ApiEnvelope<MedicationLookupsBundle>>('/medication-lookups', { method: 'GET' })
  return res.data
}

export type CreateMedicationScheduleItemPayload = {
  dueTime: string
  dueVisitName?: string
  roundId?: string
  /** Dose for this time slot; omitted uses medication-level dose */
  dose?: string
  daysOfWeek?: string[]
}

/** Body for `POST /service-users/:id/medications` (Nest `CreateServiceUserMedicationDto`). */
export type CreateServiceUserMedicationPayload = {
  medicationName: string
  medicationKind: 'REGULAR' | 'PRN'
  dose?: string
  strength?: string
  startDate?: string
  endDate?: string
  expiryDate?: string
  howAssisted?: string
  reasonForMedication?: string
  medicationTypeId?: string
  routeId?: string
  categoryId?: string
  frequencyId?: string
  frequencyText?: string
  schedulePattern?: 'DAILY' | 'WEEKLY' | 'MONTHLY'
  frequencyIntervalDays?: number
  monthlyDayOfMonth?: number
  monthlyAnchorToStartDate?: boolean
  instructions?: string
  notes?: string
  isControlledMedication?: boolean
  isDecongestantMedication?: boolean
  timeCritical?: boolean
  timeToleranceMinutes?: number
  /** PRN only, optional limits. Null clears a limit. */
  prnMinGapHours?: number | null
  prnMaxDosesIn24Hours?: number | null
  prnMaxDosePerTime?: string | null
  medicationPackId?: string
  status?: 'ACTIVE' | 'ENDED' | 'PAUSED' | 'CANCELLED'
  /** One schedule row per administration time (e.g. 3× daily → 3 rows). */
  schedules?: CreateMedicationScheduleItemPayload[]
  /** Manager override when the medicine conflicts with a recorded allergy (JRY-134). */
  allergyOverrideReason?: string
  /** How dose times that no visit covers will be given (JRY-144), with a note. */
  doseCoverageResolution?: 'FAMILY_OR_SELF' | 'VISIT_TO_BE_ADDED'
  doseCoverageNote?: string
}

export async function createServiceUserMedication(
  serviceUserId: string,
  body: CreateServiceUserMedicationPayload,
): Promise<ServiceUserMedicationRow> {
  const res = await apiJson<ApiEnvelope<ServiceUserMedicationRow>>(
    `/service-users/${serviceUserId}/medications`,
    { method: 'POST', body: JSON.stringify(body) },
  )
  return res.data
}

export type UpdateServiceUserMedicationPayload = Partial<CreateServiceUserMedicationPayload>

function unwrapMedicationRow(
  res: ApiEnvelope<ServiceUserMedicationRow> | ServiceUserMedicationRow,
): ServiceUserMedicationRow {
  if (res && typeof res === 'object' && 'data' in res) {
    return (res as ApiEnvelope<ServiceUserMedicationRow>).data
  }
  return res as ServiceUserMedicationRow
}

export async function getServiceUserMedication(
  serviceUserId: string,
  medicationId: string,
  init?: RequestInit,
): Promise<ServiceUserMedicationRow> {
  const res = await apiJson<ApiEnvelope<ServiceUserMedicationRow> | ServiceUserMedicationRow>(
    `/service-users/${serviceUserId}/medications/${medicationId}`,
    { method: 'GET', ...init },
  )
  return unwrapMedicationRow(res)
}

export async function updateServiceUserMedication(
  serviceUserId: string,
  medicationId: string,
  body: UpdateServiceUserMedicationPayload,
): Promise<ServiceUserMedicationRow> {
  const res = await apiJson<ApiEnvelope<ServiceUserMedicationRow>>(
    `/service-users/${serviceUserId}/medications/${medicationId}`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
  return res.data
}

/** JRY-145: why a medicine is paused, stopped, cancelled or restarted, and who authorised it. */
export type MedicationStatusChangeDetails = {
  reasonCode?: string
  reasonNotes?: string
  authorisedByRole?: string
  authorisedByName?: string
  sourceReference?: string
  /** ISO date-time; now or up to 7 days back. */
  effectiveAt?: string
}

export type MedicationStatusImpact = {
  medicationId: string
  medicationName: string
  status: MedicationRecordStatusValue
  upcomingVisitDoses: Array<{ date: string; dueTime: string }>
  upcomingVisitDoseCount: number
  pack: { id: string; name: string } | null
  recordedToday: number
  reasons: Array<{ code: string; label: string }>
  authorisers: string[]
}

export type MedicationStatusChangeRow = {
  id: string
  fromStatus: MedicationRecordStatusValue
  toStatus: MedicationRecordStatusValue
  reasonCode: string | null
  reasonLabel: string | null
  reasonNotes: string | null
  authorisedByRole: string | null
  authorisedByName: string | null
  sourceReference: string | null
  effectiveAt: string
  createdAt: string
}

export async function getMedicationStatusImpact(
  serviceUserId: string,
  medicationId: string,
): Promise<MedicationStatusImpact> {
  const res = await apiJson<ApiEnvelope<MedicationStatusImpact>>(
    `/service-users/${serviceUserId}/medications/${medicationId}/status-impact`,
  )
  return res.data
}

export async function listMedicationStatusChanges(
  serviceUserId: string,
  medicationId: string,
): Promise<MedicationStatusChangeRow[]> {
  const res = await apiJson<ApiEnvelope<MedicationStatusChangeRow[]>>(
    `/service-users/${serviceUserId}/medications/${medicationId}/status-changes`,
  )
  return res.data
}

export async function patchServiceUserMedicationStatus(
  serviceUserId: string,
  medicationId: string,
  status: MedicationRecordStatusValue,
  details: MedicationStatusChangeDetails = {},
): Promise<ServiceUserMedicationRow> {
  const res = await apiJson<ApiEnvelope<ServiceUserMedicationRow>>(
    `/service-users/${serviceUserId}/medications/${medicationId}/status`,
    { method: 'PATCH', body: JSON.stringify({ status, ...details }) },
  )
  return unwrapMedicationRow(
    res as ApiEnvelope<ServiceUserMedicationRow> | ServiceUserMedicationRow,
  )
}

export async function deleteServiceUserMedication(
  serviceUserId: string,
  medicationId: string,
): Promise<void> {
  await apiJson(`/service-users/${serviceUserId}/medications/${medicationId}`, {
    method: 'DELETE',
  })
}

export async function restoreServiceUserMedication(
  serviceUserId: string,
  medicationId: string,
): Promise<ServiceUserMedicationRow> {
  const res = await apiJson<ApiEnvelope<ServiceUserMedicationRow>>(
    `/service-users/${serviceUserId}/medications/${medicationId}/restore`,
    { method: 'POST' },
  )
  return unwrapMedicationRow(
    res as ApiEnvelope<ServiceUserMedicationRow> | ServiceUserMedicationRow,
  )
}

export async function listMedicationPacks(serviceUserId: string): Promise<MedicationPackRow[]> {
  const res = await apiJson<ApiEnvelope<MedicationPackRow[]>>(
    `/service-users/${serviceUserId}/medication-packs`,
    { method: 'GET' },
  )
  return res.data ?? []
}

export async function createMedicationPack(
  serviceUserId: string,
  body: CreateMedicationPackPayload,
): Promise<MedicationPackRow> {
  const res = await apiJson<ApiEnvelope<MedicationPackRow>>(
    `/service-users/${serviceUserId}/medication-packs`,
    { method: 'POST', body: JSON.stringify(body) },
  )
  return res.data
}

export async function addMedicationPackItem(
  serviceUserId: string,
  packId: string,
  body: CreateMedicationPackItemPayload,
): Promise<MedicationPackItemRow> {
  const res = await apiJson<ApiEnvelope<MedicationPackItemRow>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/items`,
    { method: 'POST', body: JSON.stringify(body) },
  )
  return res.data
}

// ---- Track E: pack membership + lifecycle --------------------------------

export async function listMedicationPackMembers(
  serviceUserId: string,
  packId: string,
): Promise<MedicationPackMemberRow[]> {
  const res = await apiJson<ApiEnvelope<MedicationPackMemberRow[]>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/members`,
    { method: 'GET' },
  )
  return res.data ?? []
}

export async function addMedicationPackMember(
  serviceUserId: string,
  packId: string,
  serviceUserMedicationId: string,
): Promise<MedicationPackMemberRow> {
  const res = await apiJson<ApiEnvelope<MedicationPackMemberRow>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/members`,
    { method: 'POST', body: JSON.stringify({ serviceUserMedicationId }) },
  )
  return res.data
}

export async function endMedicationPackMember(
  serviceUserId: string,
  packId: string,
  memberId: string,
  reason?: string,
): Promise<MedicationPackMemberRow> {
  const res = await apiJson<ApiEnvelope<MedicationPackMemberRow>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/members/${memberId}`,
    { method: 'DELETE', body: JSON.stringify({ reason }) },
  )
  return res.data
}

export async function getMedicationPackManifest(
  serviceUserId: string,
  packId: string,
): Promise<MedicationPackManifest> {
  const res = await apiJson<ApiEnvelope<MedicationPackManifest>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/manifest`,
    { method: 'GET' },
  )
  return res.data
}

export async function publishMedicationPack(
  serviceUserId: string,
  packId: string,
  body?: { confirmAccurate?: boolean; notes?: string },
): Promise<unknown> {
  const res = await apiJson<ApiEnvelope<unknown>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/publish`,
    { method: 'POST', body: JSON.stringify(body ?? {}) },
  )
  return res.data
}

export async function supersedeMedicationPack(
  serviceUserId: string,
  packId: string,
  body?: { newPackName?: string; carryMembers?: boolean; reason?: string },
): Promise<MedicationPackRow> {
  const res = await apiJson<ApiEnvelope<MedicationPackRow>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/supersede`,
    { method: 'POST', body: JSON.stringify(body ?? {}) },
  )
  return res.data
}

export async function endMedicationPack(
  serviceUserId: string,
  packId: string,
  reason?: string,
): Promise<MedicationPackRow> {
  const res = await apiJson<ApiEnvelope<MedicationPackRow>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/end`,
    { method: 'POST', body: JSON.stringify({ reason }) },
  )
  return res.data
}

// ---- Track E (Flow 2): pack cycle deliveries + reconciliation ------------

export type MedicationPackDeliveryStatusValue = 'PENDING' | 'RECONCILED' | 'FLAGGED' | 'VERIFIED'
export type MedicationPackConditionValue = 'INTACT' | 'DAMAGED'
export type MedicationPackDeliveryLineStateValue = 'PENDING' | 'MATCHED' | 'MISSING' | 'DISCREPANCY'

export type MedicationPackDeliveryLine = {
  id: string
  serviceUserMedicationId: string | null
  medicationName: string
  strength: string | null
  dose: string | null
  expectedOnSnapshot: boolean
  state: MedicationPackDeliveryLineStateValue
  confirmedPresent: boolean
  notes: string | null
  sortOrder: number
}

export type MedicationPackDelivery = {
  id: string
  medicationPackId: string
  cycleNumber: number
  status: MedicationPackDeliveryStatusValue
  receivedAt: string
  deliveredBy: string | null
  batchReference: string | null
  condition: MedicationPackConditionValue
  conditionNotes: string | null
  countersignedAt: string | null
  lines: MedicationPackDeliveryLine[]
}

export type CreateMedicationPackDeliveryPayload = {
  receivedAt: string
  deliveredBy?: string
  batchReference?: string
  condition?: MedicationPackConditionValue
  conditionNotes?: string
}

export async function listMedicationPackDeliveries(
  serviceUserId: string,
  packId: string,
): Promise<MedicationPackDelivery[]> {
  const res = await apiJson<ApiEnvelope<MedicationPackDelivery[]>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/deliveries`,
    { method: 'GET' },
  )
  return res.data ?? []
}

export async function createMedicationPackDelivery(
  serviceUserId: string,
  packId: string,
  body: CreateMedicationPackDeliveryPayload,
): Promise<MedicationPackDelivery> {
  const res = await apiJson<ApiEnvelope<MedicationPackDelivery>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/deliveries`,
    { method: 'POST', body: JSON.stringify(body) },
  )
  return res.data
}

export async function reconcileMedicationPackDeliveryLine(
  serviceUserId: string,
  packId: string,
  deliveryId: string,
  lineId: string,
  body: { confirmedPresent: boolean; state?: MedicationPackDeliveryLineStateValue; notes?: string },
): Promise<MedicationPackDelivery> {
  const res = await apiJson<ApiEnvelope<MedicationPackDelivery>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/deliveries/${deliveryId}/lines/${lineId}`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
  return res.data
}

export async function countersignMedicationPackDelivery(
  serviceUserId: string,
  packId: string,
  deliveryId: string,
  notes?: string,
): Promise<MedicationPackDelivery> {
  const res = await apiJson<ApiEnvelope<MedicationPackDelivery>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/deliveries/${deliveryId}/countersign`,
    { method: 'POST', body: JSON.stringify({ notes }) },
  )
  return res.data
}

export async function downloadMedicationPackManifestPdf(
  serviceUserId: string,
  packId: string,
): Promise<Blob> {
  const base = getApiBaseUrl()
  const token = useAuthStore.getState().accessToken
  const headers = new Headers()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const res = await fetch(
    `${base}/service-users/${serviceUserId}/medication-packs/${packId}/manifest/pdf`,
    { method: 'GET', headers },
  )
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `Could not download manifest PDF (${res.status})`)
  }
  return res.blob()
}

// ---- Track E (Flow 1 Step 3): pack compartments --------------------------

export type MedicationPackCompartmentRow = {
  id: string
  medicationPackId: string
  label: string
  dueTime: string
  windowStart: string | null
  windowEnd: string | null
  lateThresholdMinutes: number
  witnessRequired: boolean
  sortOrder: number
}

export type CreateMedicationPackCompartmentPayload = {
  label: string
  dueTime: string
  windowStart?: string
  windowEnd?: string
  lateThresholdMinutes?: number
  witnessRequired?: boolean
  sortOrder?: number
}

export async function listMedicationPackCompartments(
  serviceUserId: string,
  packId: string,
): Promise<MedicationPackCompartmentRow[]> {
  const res = await apiJson<ApiEnvelope<MedicationPackCompartmentRow[]>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/compartments`,
    { method: 'GET' },
  )
  return res.data ?? []
}

export async function addMedicationPackCompartment(
  serviceUserId: string,
  packId: string,
  body: CreateMedicationPackCompartmentPayload,
): Promise<MedicationPackCompartmentRow> {
  const res = await apiJson<ApiEnvelope<MedicationPackCompartmentRow>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/compartments`,
    { method: 'POST', body: JSON.stringify(body) },
  )
  return res.data
}

export async function removeMedicationPackCompartment(
  serviceUserId: string,
  packId: string,
  compartmentId: string,
): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(
    `/service-users/${serviceUserId}/medication-packs/${packId}/compartments/${compartmentId}`,
    { method: 'DELETE' },
  )
}

export async function createServiceUserAllergy(
  serviceUserId: string,
  body: CreateServiceUserAllergyPayload,
): Promise<ServiceUserAllergyRow> {
  const res = await apiJson<ApiEnvelope<ServiceUserAllergyRow>>(`/service-users/${serviceUserId}/allergies`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return res.data
}

export async function updateServiceUserAllergy(
  serviceUserId: string,
  allergyId: string,
  body: UpdateServiceUserAllergyPayload,
): Promise<ServiceUserAllergyRow> {
  const res = await apiJson<ApiEnvelope<ServiceUserAllergyRow>>(
    `/service-users/${serviceUserId}/allergies/${allergyId}`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
  return res.data
}

export async function deleteServiceUserAllergy(serviceUserId: string, allergyId: string): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/allergies/${allergyId}`, {
    method: 'DELETE',
  })
}

export type ServiceUserLegalDocuments = {
  id: string | null
  serviceUserId: string
  dnacprInPlace: boolean
  dnacprStatusConfirmation: 'UNKNOWN' | 'IN_PLACE' | 'NOT_IN_PLACE'
  dnacprPhysicalLocation: string | null
  dnacprCertificateUrl: string | null
  dnacprStartDate: string | null
  lpaStatusConfirmation: 'UNKNOWN' | 'IN_FORCE' | 'NOT_IN_FORCE' | 'NONE'
  lpaHealthCertificateUrl: string | null
  lpaFinanceCertificateUrl: string | null
  updatedAt: string | null
}

export type ServiceUserDolsRow = {
  id: string
  serviceUserId: string
  applicationDate: string | null
  issueDate: string | null
  renewalDate: string | null
  isCurrent: boolean
  reportedToChc: boolean
  notes: string
  certificateUrl: string | null
  createdAt: string
  updatedAt: string
}

export type ServiceUserLegalAuthorityCategory =
  | 'LPA_HEALTH_WELFARE'
  | 'LPA_PROPERTY_FINANCE'
  | 'EPA'
  | 'DEPUTY_HEALTH_WELFARE'
  | 'DEPUTY_PROPERTY_AFFAIRS'
  | 'COURT_ORDER'
  | 'APPOINTEE'
  | 'OTHER'

export type ServiceUserLegalAuthorityVerification = 'REPORTED' | 'DOCUMENT_SEEN' | 'VERIFIED' | 'NOT_VALID'

export type ServiceUserLegalAuthorityRow = {
  id: string
  serviceUserId: string
  category: ServiceUserLegalAuthorityCategory
  holderName: string
  holderRelationship: string
  holderContact: string
  scope: string
  lifeSustainingTreatment: boolean | null
  registeredOn: string | null
  expiresOn: string | null
  reference: string
  verificationStatus: ServiceUserLegalAuthorityVerification
  verificationMethod: string
  verifiedAt: string | null
  verifiedById: string | null
  documentUrl: string | null
  notes: string
  source: string
  sourceSubmissionId: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export type ServiceUserLegalAuthorityPayload = Partial<{
  category: ServiceUserLegalAuthorityCategory
  holderName: string
  holderRelationship: string
  holderContact: string
  scope: string
  lifeSustainingTreatment: boolean | null
  registeredOn: string | null
  expiresOn: string | null
  reference: string
  verificationStatus: ServiceUserLegalAuthorityVerification
  verificationMethod: string
  notes: string
  isActive: boolean
}>

export type ServiceUserDocumentsBundle = {
  legal: ServiceUserLegalDocuments
  dols: ServiceUserDolsRow[]
  /** Older API builds omit this. */
  legalAuthorities?: ServiceUserLegalAuthorityRow[]
}

export async function createServiceUserLegalAuthority(
  serviceUserId: string,
  body: ServiceUserLegalAuthorityPayload,
): Promise<ServiceUserLegalAuthorityRow> {
  const res = await apiJson<ApiEnvelope<ServiceUserLegalAuthorityRow>>(
    `/service-users/${serviceUserId}/documents/legal-authorities`,
    { method: 'POST', body: JSON.stringify(body) },
  )
  return res.data
}

export async function updateServiceUserLegalAuthority(
  serviceUserId: string,
  authorityId: string,
  body: ServiceUserLegalAuthorityPayload,
): Promise<ServiceUserLegalAuthorityRow> {
  const res = await apiJson<ApiEnvelope<ServiceUserLegalAuthorityRow>>(
    `/service-users/${serviceUserId}/documents/legal-authorities/${authorityId}`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
  return res.data
}

export async function deleteServiceUserLegalAuthority(serviceUserId: string, authorityId: string): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/documents/legal-authorities/${authorityId}`, {
    method: 'DELETE',
  })
}

export type PatchServiceUserLegalDocumentsPayload = {
  dnacprInPlace?: boolean
  dnacprStatusConfirmation?: 'UNKNOWN' | 'IN_PLACE' | 'NOT_IN_PLACE'
  dnacprPhysicalLocation?: string | null
  lpaStatusConfirmation?: 'UNKNOWN' | 'IN_FORCE' | 'NOT_IN_FORCE' | 'NONE'
  dnacprStartDate?: string | null
}

export async function fetchServiceUserDocuments(
  serviceUserId: string,
  init?: RequestInit,
): Promise<ServiceUserDocumentsBundle> {
  const res = await apiJson<ApiEnvelope<ServiceUserDocumentsBundle>>(`/service-users/${serviceUserId}/documents`, {
    method: 'GET',
    ...init,
  })
  return res.data
}

export async function patchServiceUserLegalDocuments(
  serviceUserId: string,
  body: PatchServiceUserLegalDocumentsPayload,
): Promise<ServiceUserLegalDocuments> {
  const res = await apiJson<ApiEnvelope<ServiceUserLegalDocuments>>(`/service-users/${serviceUserId}/documents/legal`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
  return res.data
}

export async function createServiceUserDolsRecord(
  serviceUserId: string,
  body: Partial<{
    applicationDate: string
    issueDate: string
    renewalDate: string
    isCurrent: boolean
    reportedToChc: boolean
    notes: string
  }>,
): Promise<ServiceUserDolsRow> {
  const res = await apiJson<ApiEnvelope<ServiceUserDolsRow>>(`/service-users/${serviceUserId}/documents/dols`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return res.data
}

export async function updateServiceUserDolsRecord(
  serviceUserId: string,
  dolsId: string,
  body: Partial<{
    applicationDate: string | null
    issueDate: string | null
    renewalDate: string | null
    isCurrent: boolean
    reportedToChc: boolean
    notes: string
  }>,
): Promise<ServiceUserDolsRow> {
  const res = await apiJson<ApiEnvelope<ServiceUserDolsRow>>(
    `/service-users/${serviceUserId}/documents/dols/${dolsId}`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
  return res.data
}

export async function deleteServiceUserDolsRecord(serviceUserId: string, dolsId: string): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/documents/dols/${dolsId}`, {
    method: 'DELETE',
  })
}

async function postDocumentMultipart(
  serviceUserId: string,
  path: string,
  file: File,
): Promise<ServiceUserLegalDocuments | ServiceUserDolsRow> {
  const base = getApiBaseUrl()
  if (!base) {
    throw new ApiError('API base URL is not configured (set VITE_API_BASE_URL).', 0)
  }
  const url = `${base}/service-users/${serviceUserId}/documents/${path}`
  const token = useAuthStore.getState().accessToken
  const headers = new Headers()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(url, { method: 'POST', headers, body: form })
  const text = await res.text()
  let bodyJson: unknown = null
  try {
    bodyJson = text ? JSON.parse(text) : null
  } catch {
    bodyJson = text
  }
  if (!res.ok) {
    const msg =
      typeof bodyJson === 'object' && bodyJson !== null && 'message' in bodyJson
        ? String((bodyJson as { message: unknown }).message)
        : res.statusText
    throw new ApiError(msg || 'Upload failed', res.status, bodyJson)
  }
  const envelope = bodyJson as ApiEnvelope<ServiceUserLegalDocuments | ServiceUserDolsRow>
  if (envelope.data && typeof envelope.data === 'object') {
    return envelope.data as ServiceUserLegalDocuments | ServiceUserDolsRow
  }
  throw new ApiError('Upload succeeded but response was unexpected.', res.status, bodyJson)
}

export async function uploadServiceUserDnacprCertificate(
  serviceUserId: string,
  file: File,
): Promise<ServiceUserLegalDocuments> {
  const data = await postDocumentMultipart(serviceUserId, 'legal/dnacpr-certificate', file)
  return data as ServiceUserLegalDocuments
}

export async function uploadServiceUserLpaHealthCertificate(
  serviceUserId: string,
  file: File,
): Promise<ServiceUserLegalDocuments> {
  const data = await postDocumentMultipart(serviceUserId, 'legal/lpa-health-certificate', file)
  return data as ServiceUserLegalDocuments
}

export async function uploadServiceUserLpaFinanceCertificate(
  serviceUserId: string,
  file: File,
): Promise<ServiceUserLegalDocuments> {
  const data = await postDocumentMultipart(serviceUserId, 'legal/lpa-finance-certificate', file)
  return data as ServiceUserLegalDocuments
}

export async function uploadServiceUserDolsCertificate(
  serviceUserId: string,
  dolsId: string,
  file: File,
): Promise<ServiceUserDolsRow> {
  const data = await postDocumentMultipart(serviceUserId, `dols/${dolsId}/certificate`, file)
  return data as ServiceUserDolsRow
}

export type ServiceUserAbsenceType = 'PLANNED' | 'UNPLANNED' | 'NOT_APPLICABLE'

export type ServiceUserAbsenceRow = {
  id: string
  serviceUserId: string
  startDate: string
  endDate: string | null
  startTime: string | null
  endTime: string | null
  absenceType: ServiceUserAbsenceType
  absenceReasonCatalogId: string
  reason: { id: string; name: string; code: string }
  notes: string
  contactInformation: string
  retrospectiveReason: string
  createdAt: string
  updatedAt: string
}

export type ScheduleImpactSummary = {
  jobsCancelled: number
  jobsUnallocated: number
  jobIds: string[]
  planSkipExceptionsAdded?: number
}

export type CreateServiceUserAbsencePayload = {
  startDate: string
  endDate?: string | null
  startTime?: string | null
  endTime?: string | null
  absenceType?: ServiceUserAbsenceType
  absenceReasonCatalogId: string
  notes?: string
  contactInformation?: string
  applyToSchedule?: boolean
  retrospectiveReason?: string
}

export type UpdateServiceUserAbsencePayload = Partial<CreateServiceUserAbsencePayload>

export async function listServiceUserAbsences(serviceUserId: string): Promise<ServiceUserAbsenceRow[]> {
  const res = await apiJson<ApiEnvelope<ServiceUserAbsenceRow[]>>(`/service-users/${serviceUserId}/absences`, {
    method: 'GET',
  })
  return res.data
}

export async function createServiceUserAbsence(
  serviceUserId: string,
  body: CreateServiceUserAbsencePayload,
): Promise<{ data: ServiceUserAbsenceRow; scheduleImpact?: ScheduleImpactSummary }> {
  const res = await apiJson<
    ApiEnvelope<ServiceUserAbsenceRow> & { meta?: { scheduleImpact?: ScheduleImpactSummary } }
  >(`/service-users/${serviceUserId}/absences`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return { data: res.data, scheduleImpact: res.meta?.scheduleImpact }
}

export async function updateServiceUserAbsence(
  serviceUserId: string,
  absenceId: string,
  body: UpdateServiceUserAbsencePayload,
): Promise<{ data: ServiceUserAbsenceRow; scheduleImpact?: ScheduleImpactSummary }> {
  const res = await apiJson<
    ApiEnvelope<ServiceUserAbsenceRow> & { meta?: { scheduleImpact?: ScheduleImpactSummary } }
  >(
    `/service-users/${serviceUserId}/absences/${absenceId}`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
  return { data: res.data, scheduleImpact: res.meta?.scheduleImpact }
}

export async function deleteServiceUserAbsence(serviceUserId: string, absenceId: string): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/absences/${absenceId}`, {
    method: 'DELETE',
  })
}

export async function previewServiceUserAbsenceScheduleImpact(
  serviceUserId: string,
  params: { startDate: string; endDate?: string },
): Promise<ScheduleImpactSummary> {
  const qs = new URLSearchParams({ startDate: params.startDate })
  if (params.endDate?.trim()) qs.set('endDate', params.endDate.trim())
  const res = await apiJson<ApiEnvelope<ScheduleImpactSummary>>(
    `/service-users/${serviceUserId}/absences/schedule-impact-preview?${qs.toString()}`,
    { method: 'GET' },
  )
  return res.data
}

export type ServiceUserReferenceItemPayload = {
  id?: string
  referenceType: string
  referenceValue: string
  notes?: string
}

export type UpdateServiceUserPayload = {
  /** SU-2: save an NHS number already on another person (Duplicate NHS numbers = warn). */
  confirmDuplicateNhs?: boolean
  firstName?: string
  lastName?: string
  middleName?: string
  preferredName?: string
  dateOfBirth?: string | null
  email?: string | null
  phone?: string | null
  mobile?: string | null
  nhsNumber?: string | null
  nationalInsuranceNumber?: string | null
  serviceStartDate?: string | null
  serviceEndDate?: string | null
  titleId?: string | null
  genderId?: string | null
  maritalStatusId?: string | null
  statusId?: string | null
  careTypeId?: string | null
  careLevel?: 'STANDARD' | 'COMPLEX' | null
  fundingTypeId?: string | null
  riskLevelId?: string | null
  locationId?: string | null
  serviceUserAreaId?: string | null
  keyWorkerId?: string | null
  namedNurseId?: string | null
  notes?: string | null
  defaultChargeCardId?: string | null
  invoiceBillingFrequency?: 'WEEKLY' | 'MONTHLY'
  serviceUserNumber?: string | null
  residentId?: string | null
  residentGuid?: string | null
  references?: ServiceUserReferenceItemPayload[]
}

export async function updateServiceUser(
  id: string,
  body: UpdateServiceUserPayload,
): Promise<{ id: string; leftCare?: LeftCareOutcome }> {
  // SU-1: `leftCare` when a date of death made the person Deceased (what happened to the rota).
  const res = await apiJson<ApiEnvelope<{ id: string; leftCare?: LeftCareOutcome }>>(`/service-users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
  return res.data
}

/** Multipart upload — same pattern as `uploadEmployeePhoto` (no JSON Content-Type). */
export async function uploadServiceUserPhoto(
  serviceUserId: string,
  file: File,
): Promise<{ profilePhotoUrl: string }> {
  const base = getApiBaseUrl()
  if (!base) {
    throw new ApiError('API base URL is not configured (set VITE_API_BASE_URL).', 0)
  }
  const url = `${base}/service-users/${serviceUserId}/photo`
  const token = useAuthStore.getState().accessToken
  const headers = new Headers()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(url, { method: 'POST', headers, body: form })
  const text = await res.text()
  let bodyJson: unknown = null
  try {
    bodyJson = text ? JSON.parse(text) : null
  } catch {
    bodyJson = text
  }
  if (!res.ok) {
    const msg =
      typeof bodyJson === 'object' && bodyJson !== null && 'message' in bodyJson
        ? String((bodyJson as { message: unknown }).message)
        : res.statusText
    throw new ApiError(msg || 'Upload failed', res.status, bodyJson)
  }
  const envelope = bodyJson as ApiEnvelope<{ fileUrl?: string | null }>
  const row = envelope.data
  if (row && typeof row.fileUrl === 'string' && row.fileUrl.trim()) {
    return { profilePhotoUrl: row.fileUrl.trim() }
  }
  throw new ApiError('Upload succeeded but photo URL was not returned.', res.status, bodyJson)
}

export async function listServiceUsers(
  params: ListServiceUsersParams = {},
  init?: RequestInit,
): Promise<{
  rows: ServiceUserListRow[]
  meta: ServiceUserListMeta
}> {
  const qs = new URLSearchParams()
  if (params.page != null) qs.set('page', String(params.page))
  if (params.limit != null) qs.set('limit', String(params.limit))
  if (params.search?.trim()) qs.set('search', params.search.trim())
  if (params.statusId) qs.set('statusId', params.statusId)
  if (params.showInactive === true) qs.set('showInactive', 'true')
  if (params.showDeleted === true) qs.set('showDeleted', 'true')
  if (params.showArchived === true) qs.set('showArchived', 'true')
  if (params.reviewDue === true) qs.set('reviewDue', 'true')
  if (params.sortBy) qs.set('sortBy', params.sortBy)
  if (params.sortOrder) qs.set('sortOrder', params.sortOrder)
  if (params.locationIds?.length) qs.set('locationIds', params.locationIds.join(','))
  else if (params.locationId) qs.set('locationId', params.locationId)
  if (params.riskLevelId) qs.set('riskLevelId', params.riskLevelId)
  if (params.careTypeId) qs.set('careTypeId', params.careTypeId)
  if (params.fundingTypeId) qs.set('fundingTypeId', params.fundingTypeId)
  if (params.serviceStartDateFrom) qs.set('serviceStartDateFrom', params.serviceStartDateFrom)
  if (params.serviceStartDateTo) qs.set('serviceStartDateTo', params.serviceStartDateTo)
  if (params.ageMin != null) qs.set('ageMin', String(params.ageMin))
  if (params.ageMax != null) qs.set('ageMax', String(params.ageMax))
  if (params.hasActiveFlashMessage === true) qs.set('hasActiveFlashMessage', 'true')
  if (params.hospitalisedOnly === true) qs.set('hospitalisedOnly', 'true')
  if (params.unassignedKeyWorker === true) qs.set('unassignedKeyWorker', 'true')
  if (params.carePlanListStatus) qs.set('carePlanListStatus', params.carePlanListStatus)
  if (params.carePlanFormIds?.length) qs.set('carePlanFormIds', params.carePlanFormIds.join(','))
  if (params.medicalConditionId) qs.set('medicalConditionId', params.medicalConditionId)
  if (params.medicalConditionIds?.length) qs.set('medicalConditionIds', params.medicalConditionIds.join(','))
  if (params.initialAssessmentStatus) qs.set('initialAssessmentStatus', params.initialAssessmentStatus)
  if (params.missedVisitsMin != null) qs.set('missedVisitsMin', String(params.missedVisitsMin))
  if (params.missedVisitsFrom) qs.set('missedVisitsFrom', params.missedVisitsFrom)
  if (params.missedVisitsTo) qs.set('missedVisitsTo', params.missedVisitsTo)
  if (params.loneWorkerRisk === true) qs.set('loneWorkerRisk', 'true')
  if (params.verbalAltercation === true) qs.set('verbalAltercation', 'true')
  if (params.physicalAltercation === true) qs.set('physicalAltercation', 'true')
  if (params.dateOfDeathFrom) qs.set('dateOfDeathFrom', params.dateOfDeathFrom)
  if (params.dateOfDeathTo) qs.set('dateOfDeathTo', params.dateOfDeathTo)
  if (params.physicalAbuseToSu === true) qs.set('physicalAbuseToSu', 'true')
  if (params.domesticViolence === true) qs.set('domesticViolence', 'true')
  if (params.safeguardingHistory === true) qs.set('safeguardingHistory', 'true')
  const q = qs.toString()
  const res = await apiJson<ApiEnvelope<ServiceUserListRow[]>>(`/service-users${q ? `?${q}` : ''}`, {
    method: 'GET',
    ...init,
  })
  const meta = (res.meta ?? {}) as Partial<ServiceUserListMeta>
  return {
    rows: res.data,
    meta: {
      page: meta.page ?? 1,
      limit: meta.limit ?? 20,
      total: meta.total ?? res.data.length,
      totalPages: meta.totalPages ?? 1,
      hasNextPage: meta.hasNextPage ?? false,
      hasPrevPage: meta.hasPrevPage ?? false,
    },
  }
}

export type PatchServiceUserAddressPayload = {
  addressLine1?: string
  addressLine2?: string
  town?: string
  county?: string
  country?: string
  /** Main postcode (usually from the assigned area). */
  postcode?: string
  /** Secondary postcode from the searched street address. */
  secondaryPostcode?: string
  latitude?: number
  longitude?: number
  accessInstructions?: string
  keySafeNumber?: string | null
  accessMethod?: string | null
  keySafeLocation?: string | null
}

/** Payload aligned with Nest `CreateServiceUserDto` (optional fields omitted when empty). */
export type CreateServiceUserPayload = {
  /** RP-12 duplicate check: matched with the name against existing people (the address is saved separately). */
  postcode?: string
  /** RP-12: create although a person with the same name and date of birth / postcode exists. */
  confirmDuplicate?: boolean
  /** RP-12: manager override reason when creating someone as Active before the care-start checks are met. */
  overrideReason?: string
  firstName: string
  lastName: string
  middleName?: string
  preferredName?: string
  dateOfBirth?: string
  email?: string
  phone?: string
  mobile?: string
  nhsNumber?: string
  nationalInsuranceNumber?: string
  serviceStartDate?: string
  serviceEndDate?: string
  titleId?: string
  genderId?: string
  maritalStatusId?: string
  statusId?: string
  careTypeId?: string
  careLevel?: 'STANDARD' | 'COMPLEX'
  fundingTypeId?: string
  riskLevelId?: string
  locationId?: string
  serviceUserAreaId?: string
  keyWorkerId?: string
  namedNurseId?: string
  notes?: string
  serviceUserNumber?: string
  residentId?: string
  residentGuid?: string
  references?: Array<{
    referenceType: string
    referenceValue: string
    notes?: string
  }>
}

/** Drop blank optional dates — Nest @IsDateString rejects "". */
function omitBlankDates<T extends CreateServiceUserPayload>(body: T): T {
  const out = { ...body }
  for (const key of ['dateOfBirth', 'serviceStartDate', 'serviceEndDate'] as const) {
    const v = out[key]
    if (v == null || (typeof v === 'string' && v.trim() === '')) {
      delete out[key]
    }
  }
  return out
}

export async function createServiceUser(body: CreateServiceUserPayload): Promise<{ id: string }> {
  const res = await apiJson<ApiEnvelope<{ id: string }>>('/service-users', {
    method: 'POST',
    body: JSON.stringify(omitBlankDates(body)),
  })
  return res.data!
}

/** The old DOM Care door code in plain text (key-safe reveal permission; logged by the API). */
export async function revealServiceUserDomCareDoorCode(serviceUserId: string): Promise<string | null> {
  const res = await apiJson<ApiEnvelope<{ accessCode: string | null }>>(
    `/service-users/${serviceUserId}/dom-care/door-code/reveal`,
    { method: 'POST', body: JSON.stringify({}) },
  )
  return res.data?.accessCode ?? null
}

/** The legacy initial assessment door code in plain text (key-safe reveal permission; logged by the API). */
export async function revealServiceUserInitialAssessmentDoorCode(serviceUserId: string): Promise<string | null> {
  const res = await apiJson<ApiEnvelope<{ accessCode: string | null }>>(
    `/service-users/${serviceUserId}/initial-assessment/door-code/reveal`,
    { method: 'POST', body: JSON.stringify({}) },
  )
  return res.data?.accessCode ?? null
}

/** The key-safe code in plain text (needs service_users.key_safe.reveal; the API logs every reveal). */
export async function revealServiceUserKeySafe(serviceUserId: string): Promise<string | null> {
  const res = await apiJson<ApiEnvelope<{ keySafeCode: string | null }>>(
    `/service-users/${serviceUserId}/address/key-safe/reveal`,
    { method: 'POST', body: JSON.stringify({}) },
  )
  return res.data?.keySafeCode ?? null
}

export async function patchServiceUserAddress(
  serviceUserId: string,
  body: PatchServiceUserAddressPayload,
): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/address`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

/** Stored on `ServiceUserReference` for contacts-tab consent toggles (not profile SU_* fields). */
export { SU_CONTACT_REF, contactConsentFromReferences, mergeServiceUserContactConsentRefs } from '@/features/service-users/utils/contact-consent'

/** Aligned with Nest `CreateServiceUserContactDto`. */
export type CreateServiceUserContactPayload = {
  firstName: string
  lastName?: string
  relationshipTypeId?: string
  phone?: string
  mobile?: string
  email?: string
  address?: string
  isPrimary?: boolean
  isEmergencyContact?: boolean
  canReceiveUpdates?: boolean
  notes?: string
  /** RP-56: a professional (never family / next of kin), with their organisation, role and reference. */
  isProfessional?: boolean
  organisation?: string
  role?: string
  professionalReference?: string
}

/** null clears a field (an emptied email, mobile…); a field left out is kept as it is. */
export type UpdateServiceUserContactPayload = Partial<
  Omit<CreateServiceUserContactPayload, 'lastName' | 'relationshipTypeId' | 'phone' | 'mobile' | 'email' | 'address' | 'notes'>
> & {
  lastName?: string | null
  relationshipTypeId?: string | null
  phone?: string | null
  mobile?: string | null
  email?: string | null
  address?: string | null
  notes?: string | null
}

export async function createServiceUserContact(
  serviceUserId: string,
  body: CreateServiceUserContactPayload,
): Promise<unknown> {
  const res = await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/contacts`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return res.data
}

export async function updateServiceUserContact(
  serviceUserId: string,
  contactId: string,
  body: UpdateServiceUserContactPayload,
): Promise<unknown> {
  const res = await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/contacts/${contactId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
  return res.data
}

export async function deleteServiceUserContact(serviceUserId: string, contactId: string): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/contacts/${contactId}`, {
    method: 'DELETE',
  })
}

export type ServiceUserDomCareCarerBrief = {
  id: string
  firstName: string
  lastName: string
}

export type ServiceUserDomCareData = {
  /** Weekly hours the funders agreed to pay for, across all live funding lines (read-only). */
  authorisedWeeklyHours?: number | null
  serviceUserId: string
  accessInstruction: string
  accessRisks: string
  /** The old door code is stored encrypted and never sent (RP-41). */
  hasDoorCode: boolean
  doorCodeMasked: string | null
  /** Worked out on the server: the old door code differs from the Home & access key-safe code (RP-41). */
  doorCodeDiffersFromKeySafe?: boolean
  careInstructions: string
  weeklyContractedHours: string | null
  contractDocumentUrl: string | null
  numberOfCarers: number
  staffGenderPreference: string | null
  accommodationType: string[] | null
  preferredCarers: ServiceUserDomCareCarerBrief[]
  blockedCarers: ServiceUserDomCareCarerBrief[]
}

export type PatchServiceUserDomCarePayload = {
  accessInstruction?: string
  accessRisks?: string
  doorCode?: string | null
  careInstructions?: string
  weeklyContractedHours?: string | null
  numberOfCarers?: number
  staffGenderPreference?: string | null
  accommodationType?: string[] | null
  preferredEmployeeIds?: string[]
  blockedEmployeeIds?: string[]
}

export async function fetchServiceUserDomCare(serviceUserId: string): Promise<ServiceUserDomCareData> {
  const res = await apiJson<ApiEnvelope<ServiceUserDomCareData>>(`/service-users/${serviceUserId}/dom-care`, {
    method: 'GET',
  })
  return res.data
}

export async function patchServiceUserDomCare(
  serviceUserId: string,
  body: PatchServiceUserDomCarePayload,
): Promise<ServiceUserDomCareData> {
  const res = await apiJson<ApiEnvelope<ServiceUserDomCareData>>(`/service-users/${serviceUserId}/dom-care`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
  return res.data
}

export async function searchServiceUserDomCareEmployees(
  serviceUserId: string,
  params: { search?: string; limit?: number } = {},
): Promise<ServiceUserDomCareCarerBrief[]> {
  const q = new URLSearchParams()
  if (params.search?.trim()) q.set('search', params.search.trim())
  if (params.limit != null) q.set('limit', String(params.limit))
  const qs = q.toString()
  const path = `/service-users/${serviceUserId}/dom-care/employee-search${qs ? `?${qs}` : ''}`
  const res = await apiJson<ApiEnvelope<ServiceUserDomCareCarerBrief[]>>(path, { method: 'GET' })
  return res.data
}

export async function uploadServiceUserDomCareContract(
  serviceUserId: string,
  file: File,
): Promise<ServiceUserDomCareData> {
  const base = getApiBaseUrl()
  if (!base) {
    throw new ApiError('API base URL is not configured (set VITE_API_BASE_URL).', 0)
  }
  const url = `${base}/service-users/${serviceUserId}/dom-care/contract`
  const token = useAuthStore.getState().accessToken
  const headers = new Headers()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(url, { method: 'POST', headers, body: form })
  const text = await res.text()
  let bodyJson: unknown = null
  try {
    bodyJson = text ? JSON.parse(text) : null
  } catch {
    bodyJson = text
  }
  if (!res.ok) {
    const msg =
      typeof bodyJson === 'object' && bodyJson !== null && 'message' in bodyJson
        ? String((bodyJson as { message: unknown }).message)
        : res.statusText
    throw new ApiError(msg || 'Upload failed', res.status, bodyJson)
  }
  const envelope = bodyJson as ApiEnvelope<ServiceUserDomCareData>
  return envelope.data
}

export type ServiceUserInitialAssessmentData = {
  serviceUserId: string
  numberOfCarers: number
  likesToBeKnownAs: string | null
  /** Never sent by the API (stored encrypted, RP-41); "••••" when one is saved. */
  hasDoorCode: boolean
  doorCodeMasked: string | null
  /** Local only: a new code typed here (undefined = keep the saved one; null = remove it). */
  doorCode?: string | null
  accessRisks: string
  accessInstruction: string
  reasonForAdmission: string
  previousMedicalHistory: string
  careInstructions: string
  assessmentPictureUrl: string | null
  checklist: Record<string, boolean>
  culturalReligiousNotes: string
  careCarerNumbersNote: string
  additionalRisksNotes: string
  environmentAccessHazardsNotes: string
  hydrationComment: string
  nutritionComment: string
}

export type PatchServiceUserInitialAssessmentPayload = {
  numberOfCarers?: number
  likesToBeKnownAs?: string | null
  doorCode?: string | null
  accessRisks?: string
  accessInstruction?: string
  reasonForAdmission?: string
  previousMedicalHistory?: string
  careInstructions?: string
  /** Serialized to `checklistJson` on the wire (Nest whitelist strips nested object keys). */
  checklist?: Record<string, boolean>
  culturalReligiousNotes?: string
  careCarerNumbersNote?: string
  additionalRisksNotes?: string
  environmentAccessHazardsNotes?: string
  hydrationComment?: string
  nutritionComment?: string
}

export async function fetchServiceUserInitialAssessment(
  serviceUserId: string,
  init?: RequestInit,
): Promise<ServiceUserInitialAssessmentData> {
  const res = await apiJson<ApiEnvelope<ServiceUserInitialAssessmentData>>(
    `/service-users/${serviceUserId}/initial-assessment`,
    { method: 'GET', ...init },
  )
  return res.data
}

export async function patchServiceUserInitialAssessment(
  serviceUserId: string,
  body: PatchServiceUserInitialAssessmentPayload,
): Promise<ServiceUserInitialAssessmentData> {
  const { checklist, ...rest } = body
  const payload: Record<string, unknown> = { ...rest }
  if (checklist !== undefined) {
    payload.checklistJson = JSON.stringify(checklist)
  }
  const res = await apiJson<ApiEnvelope<ServiceUserInitialAssessmentData>>(
    `/service-users/${serviceUserId}/initial-assessment`,
    { method: 'PATCH', body: JSON.stringify(payload) },
  )
  return res.data
}

export async function uploadServiceUserInitialAssessmentPicture(
  serviceUserId: string,
  file: File,
): Promise<ServiceUserInitialAssessmentData> {
  const base = getApiBaseUrl()
  if (!base) {
    throw new ApiError('API base URL is not configured (set VITE_API_BASE_URL).', 0)
  }
  const url = `${base}/service-users/${serviceUserId}/initial-assessment/picture`
  const token = useAuthStore.getState().accessToken
  const headers = new Headers()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(url, { method: 'POST', headers, body: form })
  const text = await res.text()
  let bodyJson: unknown = null
  try {
    bodyJson = text ? JSON.parse(text) : null
  } catch {
    bodyJson = text
  }
  if (!res.ok) {
    const msg =
      typeof bodyJson === 'object' && bodyJson !== null && 'message' in bodyJson
        ? String((bodyJson as { message: unknown }).message)
        : res.statusText
    throw new ApiError(msg || 'Upload failed', res.status, bodyJson)
  }
  const envelope = bodyJson as ApiEnvelope<ServiceUserInitialAssessmentData>
  return envelope.data
}

// --- Live-in Service Profile (Nest: service-user-live-in-profiles, live-in-lookups) ---

export type LiveInLookupRow = { id: string; name: string; code: string; description?: string | null; sortOrder?: number }

export type LiveInLookupsBundle = {
  serviceTypes: LiveInLookupRow[]
  levelsOfCare: LiveInLookupRow[]
  scanTypes: LiveInLookupRow[]
}

export async function fetchLiveInLookupsBundle(): Promise<LiveInLookupsBundle> {
  const res = await apiJson<ApiEnvelope<LiveInLookupsBundle>>(`/live-in-lookups`, { method: 'GET' })
  return res.data
}

export type LiveInProfileStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'ENDED' | 'CANCELLED'

export type LiveInCarerLink = {
  id: string
  employeeId: string
  reason: string | null
  employee?: { personalDetail?: { firstName: string; lastName: string } | null } | null
}

export type LiveInContractDoc = {
  id: string
  fileName: string
  originalName: string
  fileUrl: string
  mimeType: string
  fileSize: number
  uploadedAt: string
}

export type ServiceUserLiveInProfileDetail = {
  id: string
  serviceUserId: string
  isLiveInEnabled: boolean
  isCustom: boolean
  serviceTypeId: string | null
  residentContactId: string | null
  levelOfCareId: string | null
  scanTypeId: string | null
  numberOfCarers: number
  careInstructions: string | null
  startDate: string | null
  endDate: string | null
  reviewDate: string | null
  status: LiveInProfileStatus
  notes: string | null
  serviceType?: { id: string; name: string; code: string } | null
  residentContact?: { id: string; firstName: string; lastName: string | null; phone?: string | null; mobile?: string | null; email?: string | null } | null
  levelOfCare?: { id: string; name: string; code: string } | null
  scanType?: { id: string; name: string; code: string } | null
  preferredCarers: LiveInCarerLink[]
  blockedCarers: LiveInCarerLink[]
  contractDocuments: LiveInContractDoc[]
}

export async function fetchServiceUserLiveInProfile(
  serviceUserId: string,
): Promise<ServiceUserLiveInProfileDetail | null> {
  const res = await apiJson<ApiEnvelope<ServiceUserLiveInProfileDetail | null>>(
    `/service-users/${serviceUserId}/live-in-profile`,
    { method: 'GET' },
  )
  return res.data ?? null
}

export type PatchServiceUserLiveInProfilePayload = {
  isLiveInEnabled?: boolean
  isCustom?: boolean
  serviceTypeId?: string | null
  residentContactId?: string | null
  levelOfCareId?: string | null
  scanTypeId?: string | null
  numberOfCarers?: number
  careInstructions?: string | null
  startDate?: string | null
  endDate?: string | null
  reviewDate?: string | null
  status?: LiveInProfileStatus
  notes?: string | null
}

export async function createServiceUserLiveInProfile(
  serviceUserId: string,
  body: PatchServiceUserLiveInProfilePayload = {},
): Promise<ServiceUserLiveInProfileDetail> {
  const res = await apiJson<ApiEnvelope<ServiceUserLiveInProfileDetail>>(
    `/service-users/${serviceUserId}/live-in-profile`,
    { method: 'POST', body: JSON.stringify(body) },
  )
  return res.data
}

export async function patchServiceUserLiveInProfile(
  serviceUserId: string,
  body: PatchServiceUserLiveInProfilePayload,
): Promise<ServiceUserLiveInProfileDetail> {
  const res = await apiJson<ApiEnvelope<ServiceUserLiveInProfileDetail>>(
    `/service-users/${serviceUserId}/live-in-profile`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
  return res.data
}

export async function deleteServiceUserLiveInProfile(serviceUserId: string): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/live-in-profile`, { method: 'DELETE' })
}

export async function patchServiceUserLiveInProfileStatus(
  serviceUserId: string,
  body: { status: LiveInProfileStatus; reason?: string },
): Promise<ServiceUserLiveInProfileDetail> {
  const res = await apiJson<ApiEnvelope<ServiceUserLiveInProfileDetail>>(
    `/service-users/${serviceUserId}/live-in-profile/status`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
  return res.data
}

export async function addServiceUserLiveInPreferredCarer(
  serviceUserId: string,
  body: { employeeId: string; reason?: string },
): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/live-in-profile/preferred-carers`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export async function removeServiceUserLiveInPreferredCarer(
  serviceUserId: string,
  employeeId: string,
): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/live-in-profile/preferred-carers/${employeeId}`, {
    method: 'DELETE',
  })
}

export async function addServiceUserLiveInBlockedCarer(
  serviceUserId: string,
  body: { employeeId: string; reason?: string },
): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/live-in-profile/blocked-carers`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export async function removeServiceUserLiveInBlockedCarer(
  serviceUserId: string,
  employeeId: string,
): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${serviceUserId}/live-in-profile/blocked-carers/${employeeId}`, {
    method: 'DELETE',
  })
}

export async function uploadServiceUserLiveInContract(serviceUserId: string, file: File): Promise<unknown> {
  const base = getApiBaseUrl()
  if (!base) {
    throw new ApiError('API base URL is not configured (set VITE_API_BASE_URL).', 0)
  }
  const url = `${base}/service-users/${serviceUserId}/live-in-profile/contract-documents`
  const token = useAuthStore.getState().accessToken
  const headers = new Headers()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(url, { method: 'POST', headers, body: form })
  const text = await res.text()
  let bodyJson: unknown = null
  try {
    bodyJson = text ? JSON.parse(text) : null
  } catch {
    bodyJson = text
  }
  if (!res.ok) {
    const msg =
      typeof bodyJson === 'object' && bodyJson !== null && 'message' in bodyJson
        ? String((bodyJson as { message: unknown }).message)
        : res.statusText
    throw new ApiError(msg || 'Upload failed', res.status, bodyJson)
  }
  return (bodyJson as ApiEnvelope<{ id: string }>).data
}

export async function deleteServiceUserLiveInContract(serviceUserId: string, documentId: string): Promise<void> {
  await apiJson<ApiEnvelope<unknown>>(
    `/service-users/${serviceUserId}/live-in-profile/contract-documents/${documentId}`,
    { method: 'DELETE' },
  )
}

/** Opens a save dialog for the contract file (requires `service_users.live_in_profile.documents.download`). */
export async function downloadServiceUserLiveInContract(
  serviceUserId: string,
  documentId: string,
  originalName: string,
): Promise<void> {
  const base = getApiBaseUrl()
  if (!base) {
    throw new ApiError('API base URL is not configured (set VITE_API_BASE_URL).', 0)
  }
  const token = useAuthStore.getState().accessToken
  const url = `${base}/service-users/${serviceUserId}/live-in-profile/contract-documents/${documentId}/download`
  const res = await fetch(url, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })
  if (!res.ok) {
    const text = await res.text()
    let bodyJson: unknown = null
    try {
      bodyJson = text ? JSON.parse(text) : null
    } catch {
      bodyJson = text
    }
    const msg =
      typeof bodyJson === 'object' && bodyJson !== null && 'message' in bodyJson
        ? String((bodyJson as { message: unknown }).message)
        : res.statusText
    throw new ApiError(msg || 'Download failed', res.status, bodyJson)
  }
  const blob = await res.blob()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = originalName || 'contract'
  a.click()
  URL.revokeObjectURL(a.href)
}

export type ServiceUserFlashMessageRow = {
  id: string
  serviceUserId: string
  message: string
  displayUntil: string
  status: string
  isCurrent: boolean
  clearedAt: string | null
  clearReason: string | null
  createdAt: string
  updatedAt: string
  createdBy: { id: string; name: string; email: string } | null
  clearedBy: { id: string; name: string; email: string } | null
}

export async function fetchServiceUserFlashMessage(
  serviceUserId: string,
  init?: RequestInit,
): Promise<ServiceUserFlashMessageRow | null> {
  const id = resolveServiceUserIdFromRoute(serviceUserId)
  if (!id) return null
  const res = await apiJson<ApiEnvelope<ServiceUserFlashMessageRow | null>>(
    `/service-users/${id}/flash-message`,
    { method: 'GET', ...init },
  )
  // With no active message the API's envelope falls back to `{ message, data: null }` as data, which is not a flash row.
  const row = res.data as Partial<ServiceUserFlashMessageRow> | null | undefined
  return row?.id ? (row as ServiceUserFlashMessageRow) : null
}

export type UpsertServiceUserFlashMessagePayload = {
  message: string
  displayUntil: string
}

export async function upsertServiceUserFlashMessage(
  serviceUserId: string,
  payload: UpsertServiceUserFlashMessagePayload,
): Promise<ServiceUserFlashMessageRow> {
  const id = resolveServiceUserIdFromRoute(serviceUserId)
  const res = await apiJson<ApiEnvelope<ServiceUserFlashMessageRow>>(
    `/service-users/${id}/flash-message`,
    { method: 'PUT', body: JSON.stringify(payload) },
  )
  if (!res.data) {
    throw new ApiError('Flash message was not returned from the API', 0)
  }
  return res.data
}

export async function clearServiceUserFlashMessage(serviceUserId: string): Promise<void> {
  const id = resolveServiceUserIdFromRoute(serviceUserId)
  await apiJson<ApiEnvelope<unknown>>(`/service-users/${id}/flash-message`, { method: 'DELETE' })
}
