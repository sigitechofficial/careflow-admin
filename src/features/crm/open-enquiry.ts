import type { CreateEnquiryInput, OpenEnquiryMatch } from '@/features/crm/types/crm.types'

/* A4b: "this person's referral is already in our system". */

/** The referral part of a new enquiry, added to the person's open enquiry instead. */
export type FurtherReferralInput = Pick<
  CreateEnquiryInput,
  | 'kind'
  | 'source'
  | 'referringOrganisation'
  | 'referrerRole'
  | 'referralReference'
  | 'referralDate'
  | 'contactName'
  | 'contactRelationship'
  | 'contactPhone'
  | 'contactEmail'
  | 'receivedAt'
  | 'needs'
  | 'hoursPerWeek'
  | 'visitsPerDay'
  | 'requestedStartDate'
> & { notes?: string }

const FURTHER_REFERRAL_KEYS = [
  'kind',
  'source',
  'referringOrganisation',
  'referrerRole',
  'referralReference',
  'referralDate',
  'contactName',
  'contactRelationship',
  'contactPhone',
  'contactEmail',
  'receivedAt',
  'needs',
  'hoursPerWeek',
  'visitsPerDay',
  'requestedStartDate',
] as const

/** The new-enquiry form's values that belong on a further referral (the person stays as recorded). */
export function furtherReferralFrom(input: CreateEnquiryInput): FurtherReferralInput {
  const out: Record<string, unknown> = {}
  for (const k of FURTHER_REFERRAL_KEYS) {
    const v = input[k]
    if (v !== undefined && v !== null && v !== '') out[k] = v
  }
  return out as FurtherReferralInput
}

/** A4b: the API's refusal when a new referral matches the person's open enquiry. */
export function openEnquiryConflict(err: unknown): { message: string; matches: OpenEnquiryMatch[] } | null {
  const e = err as { status?: number; body?: { code?: string; message?: string; matches?: OpenEnquiryMatch[] } }
  if (e?.status !== 409 || e.body?.code !== 'OPEN_ENQUIRY_EXISTS' || !e.body.matches?.length) return null
  return { message: e.body.message ?? '', matches: e.body.matches }
}
