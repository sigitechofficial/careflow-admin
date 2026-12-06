import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import type {
  CarePlanOption,
  CreateEnquiryInput,
  Enquiry,
  EnquiryDuplicates,
  EnquiryOwner,
  EnquiryStage,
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
  excludeId?: string
}

export async function fetchEnquiryDuplicates(q: DuplicateQuery): Promise<EnquiryDuplicates> {
  return data<EnquiryDuplicates>(`/crm/enquiries/duplicates${buildQuery(q)}`, { method: 'GET' })
}

export type ConvertEnquiryInput = {
  quotationVersionId?: string
  commissioning?: { reference: string; commissionedBy?: string; confirmedOn?: string; note?: string }
  serviceStartDate?: string
  createCarePackage?: boolean
  activate?: boolean
  overrideReason?: string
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

/** Link a Pre-admission service user (made from the enquiry if needed) for the full initial assessment. */
export async function startEnquiryInitialAssessment(enquiryId: string): Promise<{ serviceUserId: string }> {
  return data<{ serviceUserId: string }>(`/crm/enquiries/${enquiryId}/initial-assessment`, { method: 'POST' })
}

/** Link a Pre-admission service user made from the enquiry (no assessment), to add its details. */
export async function createEnquiryPreAdmission(enquiryId: string): Promise<{ serviceUserId: string }> {
  return data<{ serviceUserId: string }>(`/crm/enquiries/${enquiryId}/pre-admission`, { method: 'POST' })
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

export async function createEnquiry(body: CreateEnquiryInput): Promise<Enquiry> {
  return data<Enquiry>('/crm/enquiries', { method: 'POST', body: JSON.stringify(body) })
}

export async function updateEnquiry(id: string, body: UpdateEnquiryInput): Promise<Enquiry> {
  return data<Enquiry>(`/crm/enquiries/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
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
