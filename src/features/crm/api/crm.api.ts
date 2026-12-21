import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import type { FurtherReferralInput } from '@/features/crm/open-enquiry'
import type {
  CarePlanOption,
  CreateEnquiryInput,
  Enquiry,
  EnquiryDuplicates,
  EnquiryOwner,
  EnquiryPossibleDuplicates,
  EnquiryStage,
  OpenEnquiryMatch,
  FundingTypeOption,
  EnquirySummary,
  QuoteFunderOption,
  ListEnquiriesParams,
  MoveEnquiryInput,
  UpdateEnquiryInput,
} from '@/features/crm/types/crm.types'

function buildQuery(params?: Record<string, string | undefined>): string {
  if (!params) return ''
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v)
  const s = qs.toString()
  return s ? `?${s}` : ''
}

async function data<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiJson<ApiEnvelope<T>>(path, init)
  return res.data
}

export async function listEnquiries(params?: ListEnquiriesParams): Promise<Enquiry[]> {
  return data<Enquiry[]>(`/crm/enquiries${buildQuery(params)}`, { method: 'GET' })
}

export async function getEnquirySummary(locationId?: string): Promise<EnquirySummary> {
  return data<EnquirySummary>(`/crm/enquiries/summary${buildQuery({ locationId })}`, { method: 'GET' })
}

export type DuplicateQuery = {
  firstName?: string
  lastName?: string
  dateOfBirth?: string
  phone?: string
  nhsNumber?: string
  excludeId?: string
}

export async function fetchEnquiryDuplicates(q: DuplicateQuery): Promise<EnquiryDuplicates> {
  // In the body, never the web address: names, dates of birth and NHS numbers end up in server logs (SET-1).
  return data<EnquiryDuplicates>('/crm/enquiries/duplicates', { method: 'POST', body: JSON.stringify(q) })
}

export type ConvertEnquiryInput = {
  quotationVersionId?: string
  commissioning?: { reference: string; commissionedBy?: string; confirmedOn?: string; note?: string }
  serviceStartDate?: string
  createCarePackage?: boolean
  activate?: boolean
  overrideReason?: string
  /** A4: create a new person even though a likely duplicate exists. */
  confirmDuplicate?: boolean
}

export type ConvertEnquiryResult = {
  serviceUserId: string
  created: boolean
  activated: boolean
  status: string | null
  quotationVersionId: string | null
  billing:
    | { status: 'NO_ACCEPTED_QUOTE' | 'OTHER_VERSION_APPLIED' }
    | { status: 'APPLIED' | 'ALREADY_APPLIED'; summary: { fundingNotCarried: string | null; issues: string[] } }
    | null
  readiness: import('@/features/service-users/care-start/care-start.types').CareStartReadiness | null
  carePackage: { visitPlanId: string | null; created: boolean; error: string | null } | null
}

/** RP-10: the one conversion of an enquiry into a service user (Idempotency-Key makes a retry safe). */
export async function convertEnquiry(enquiryId: string, body: ConvertEnquiryInput, idempotencyKey: string): Promise<ConvertEnquiryResult> {
  return data<ConvertEnquiryResult>(`/crm/enquiries/${enquiryId}/convert`, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

/** A4: when the enquiry's person would be a likely duplicate, the server refuses unless this is sent. */
export type EnquiryPersonChoice = { confirmDuplicate?: boolean }

/** Link a Pre-admission service user (made from the enquiry if needed) for the full initial assessment. */
export async function startEnquiryInitialAssessment(enquiryId: string, body: EnquiryPersonChoice = {}): Promise<{ serviceUserId: string }> {
  return data<{ serviceUserId: string }>(`/crm/enquiries/${enquiryId}/initial-assessment`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

/** Link a Pre-admission service user made from the enquiry (no assessment), to add its details. */
export async function createEnquiryPreAdmission(enquiryId: string, body: EnquiryPersonChoice = {}): Promise<{ serviceUserId: string }> {
  return data<{ serviceUserId: string }>(`/crm/enquiries/${enquiryId}/pre-admission`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

/** A4: existing people this enquiry is likely about (the same check the server runs before making one). */
export type EnquiryPossiblePeople = {
  matches: import('@/features/service-users/utils/duplicate-person').DuplicatePersonMatch[]
  otherBranchMatches: number
  basis: 'NHS number' | 'date of birth' | 'postcode' | null
}

export async function fetchEnquiryPossiblePeople(enquiryId: string): Promise<EnquiryPossiblePeople> {
  return data<EnquiryPossiblePeople>(`/crm/enquiries/${enquiryId}/possible-people`, { method: 'GET' })
}

/** A4: "Link to existing person" — the enquiry is about someone already on the system. */
export async function linkEnquiryServiceUser(enquiryId: string, serviceUserId: string): Promise<{ serviceUserId: string; linked: boolean }> {
  return data<{ serviceUserId: string; linked: boolean }>(`/crm/enquiries/${enquiryId}/link-service-user`, {
    method: 'POST',
    body: JSON.stringify({ serviceUserId }),
  })
}


export async function fetchEnquiryOwners(): Promise<EnquiryOwner[]> {
  return data<EnquiryOwner[]>('/crm/enquiries/owners', { method: 'GET' })
}

export async function fetchEnquiryCarePlans(): Promise<CarePlanOption[]> {
  return data<CarePlanOption[]>('/crm/enquiries/care-plans', { method: 'GET' })
}

export async function fetchEnquiryFundingTypes(): Promise<FundingTypeOption[]> {
  return data<FundingTypeOption[]>('/crm/enquiries/funding-types', { method: 'GET' })
}

/** Active funders (Settings → Funders) for a quote's funders. */
export async function fetchQuoteFunders(): Promise<QuoteFunderOption[]> {
  return data<QuoteFunderOption[]>('/crm/enquiries/funders', { method: 'GET' })
}

export async function getEnquiry(id: string): Promise<Enquiry> {
  return data<Enquiry>(`/crm/enquiries/${id}`, { method: 'GET' })
}

/** B2: a save the server allowed but warns about (an assessment visit booked in the past). */
export type EnquirySaveResult = { enquiry: Enquiry; warning: string | null }

export async function createEnquiry(body: CreateEnquiryInput): Promise<EnquirySaveResult> {
  const res = await apiJson<ApiEnvelope<Enquiry> & { meta?: { warning?: string } }>('/crm/enquiries', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return { enquiry: res.data, warning: res.meta?.warning ?? null }
}

export async function updateEnquiry(id: string, body: UpdateEnquiryInput): Promise<EnquirySaveResult> {
  const res = await apiJson<ApiEnvelope<Enquiry> & { meta?: { warning?: string } }>(`/crm/enquiries/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
  return { enquiry: res.data, warning: res.meta?.warning ?? null }
}

/** B2: an assessment visit the signed-in user is the assessor for (My tasks). */
export type MyAssessmentVisit = {
  enquiryId: string
  referenceNumber: string
  name: string
  assessmentAt: string
  location: string | null
  postcode: string | null
  stage: string
  /** The visit time has passed and "Record what happened" is still to do. */
  needsOutcome: boolean
}

export async function fetchMyAssessmentVisits(): Promise<MyAssessmentVisit[]> {
  return data<MyAssessmentVisit[]>('/crm/enquiries/my-assessment-visits', { method: 'GET' })
}

export async function moveEnquiry(id: string, body: MoveEnquiryInput): Promise<Enquiry> {
  return data<Enquiry>(`/crm/enquiries/${id}/move`, { method: 'POST', body: JSON.stringify(body) })
}

/** RP-09: what happened at the booked assessment visit. */
export async function recordAssessmentOutcome(id: string, body: { outcome: 'ATTENDED' | 'NO_SHOW'; note?: string }): Promise<Enquiry> {
  return data<Enquiry>(`/crm/enquiries/${id}/assessment-outcome`, { method: 'POST', body: JSON.stringify(body) })
}

/** RP-05: reopen a lost enquiry at an open stage (crm.enquiries.reopen), with a reason. */
export async function reopenEnquiry(id: string, body: { stage?: EnquiryStage; reason: string }): Promise<Enquiry> {
  return data<Enquiry>(`/crm/enquiries/${id}/reopen`, { method: 'POST', body: JSON.stringify(body) })
}

/** RP-05: ask the roles that can convert enquiries to convert this one (raises their tasks). */
export async function requestEnquiryConversion(id: string, body: { note?: string }): Promise<{ requested: boolean; openTasks: number }> {
  return data<{ requested: boolean; openTasks: number }>(`/crm/enquiries/${id}/request-conversion`, { method: 'POST', body: JSON.stringify(body) })
}

export async function addEnquiryNote(id: string, note: string): Promise<Enquiry> {
  return data<Enquiry>(`/crm/enquiries/${id}/notes`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  })
}

/* ─── A4b: Add to this referral, and merging duplicate open enquiries ─── */

export async function addFurtherReferral(enquiryId: string, body: FurtherReferralInput) {
  return data<{ enquiryId: string; referenceNumber: string; furtherReferralId: string }>(`/crm/enquiries/${enquiryId}/further-referrals`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export async function getPossibleDuplicates(enquiryId: string): Promise<EnquiryPossibleDuplicates> {
  return data<EnquiryPossibleDuplicates>(`/crm/enquiries/${enquiryId}/possible-duplicates`)
}

export async function mergeEnquiry(keepId: string, mergeId: string) {
  return data<{ keptId: string; keptReference: string; mergedId: string; mergedReference: string; moved: Record<string, number> }>(
    `/crm/enquiries/${keepId}/merge`,
    { method: 'POST', body: JSON.stringify({ mergeId }) },
  )
}
