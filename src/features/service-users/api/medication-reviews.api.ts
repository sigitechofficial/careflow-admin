import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'

/** Clinicians who carry out a medication review (JRY-146; matches the API). */
export const MEDICATION_REVIEWER_ROLES = ['GP', 'PHARMACIST', 'NURSE_PRESCRIBER', 'OTHER_PRESCRIBER'] as const
export type MedicationReviewerRole = (typeof MEDICATION_REVIEWER_ROLES)[number]

export const MEDICATION_REVIEWER_ROLE_LABELS: Record<MedicationReviewerRole, string> = {
  GP: 'GP',
  PHARMACIST: 'Pharmacist',
  NURSE_PRESCRIBER: 'Nurse prescriber',
  OTHER_PRESCRIBER: 'Other prescriber',
}

export type MedicationReviewRow = {
  id: string
  serviceUserId: string
  reviewerRole: MedicationReviewerRole | null
  reviewerName: string | null
  reviewDate: string
  purpose: string | null
  outcome: string | null
  changesMade: string | null
  medicationIds: string[]
  notes: string | null
  nextReviewDate: string | null
  createdAt: string
}

export type MedicationReviewPayload = {
  reviewerRole: MedicationReviewerRole
  reviewerName: string
  reviewDate: string
  purpose?: string
  outcome?: string
  changesMade?: string
  medicationIds?: string[]
  notes?: string
  /** Omit to use the interval in Settings › Reviews & reminders. */
  nextReviewDate?: string
}

function unwrap<T>(res: ApiEnvelope<T> | T): T {
  return res && typeof res === 'object' && 'data' in (res as object) ? (res as ApiEnvelope<T>).data : (res as T)
}

export async function listMedicationReviews(serviceUserId: string): Promise<MedicationReviewRow[]> {
  return unwrap(await apiJson<ApiEnvelope<MedicationReviewRow[]> | MedicationReviewRow[]>(`/service-users/${serviceUserId}/medication-reviews`))
}

export async function createMedicationReview(serviceUserId: string, body: MedicationReviewPayload): Promise<MedicationReviewRow> {
  return unwrap(
    await apiJson<ApiEnvelope<MedicationReviewRow> | MedicationReviewRow>(`/service-users/${serviceUserId}/medication-reviews`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  )
}
