export type EnquiryStage =
  | 'NEW'
  | 'CONTACTED'
  | 'ASSESSMENT'
  | 'OFFER'
  | 'WON'
  | 'LOST'

export type EnquirySource =
  | 'SELF'
  | 'FAMILY'
  | 'GP'
  | 'HOSPITAL'
  | 'LOCAL_AUTHORITY'
  | 'NHS'
  | 'SOCIAL_WORKER'
  | 'WEBSITE'
  | 'WORD_OF_MOUTH'
  | 'OTHER'

export type EnquiryType = 'PRIVATE' | 'LOCAL_AUTHORITY' | 'NHS' | 'HOSPITAL'
export type EnquiryUrgency = 'ROUTINE' | 'URGENT' | 'EMERGENCY'
/** An enquiry from the person or family, or a referral from a professional; both follow the same pipeline. */
export type EnquiryKind = 'ENQUIRY' | 'REFERRAL'
export type EnquiryReceivedVia =
  | 'PHONE'
  | 'EMAIL'
  | 'WEBSITE'
  | 'IN_PERSON'
  | 'LETTER'
  | 'FAX'
  | 'OTHER'

export type EnquiryOwner = { id: string; name: string }

export type EnquiryLostReason =
  | 'PRICE'
  | 'CHOSE_ANOTHER_PROVIDER'
  | 'NO_CAPACITY'
  | 'OUT_OF_AREA'
  | 'NEEDS_NOT_MET'
  | 'MOVED_TO_CARE_HOME'
  | 'NO_LONGER_NEEDED'
  | 'DECEASED'
  | 'NO_RESPONSE'
  | 'FUNDING_DECLINED'
  | 'OTHER'
  /** A4b: merged into another open enquiry for the same person (not a genuine loss). */
  | 'MERGED'

/** A4: `match` says why a record matched when it is a strong match ("Same NHS number"). */
export type EnquiryDuplicates = {
  enquiries: { id: string; referenceNumber: string; name: string; stage: EnquiryStage; match?: string; strong?: boolean }[]
  serviceUsers: { id: string; name: string; dateOfBirth: string | null; match?: string; strong?: boolean }[]
}

/** A published care plan (Settings → Care pathway) that an enquiry can list under care needs. */
export type CarePlanOption = { id: string; name: string }

/** Row from the shared funding-type lookup (Settings → Funding types). */
export type FundingTypeOption = { id: string; name: string; code: string }

/** A funder from Settings → Funders, with the quote payer type its funding type maps to. */
export type QuoteFunderOption = {
  id: string
  name: string
  fundingTypeName: string | null
  payerType: 'PRIVATE_CLIENT' | 'LOCAL_AUTHORITY' | 'NHS' | 'OTHER'
}

export type EnquiryEvent = {
  id: string
  action: string
  note: string | null
  userId: string | null
  at: string
}

export type Enquiry = {
  id: string
  referenceNumber: string
  stage: EnquiryStage
  kind: EnquiryKind
  /** Referral only. */
  referringOrganisation: string | null
  referrerRole: string | null
  referralReference: string | null
  referralDate: string | null
  firstName: string
  lastName: string
  dateOfBirth: string | null
  contactName: string | null
  contactRelationship: string | null
  contactPhone: string | null
  contactEmail: string | null
  source: EnquirySource
  sourceDetail: string | null
  enquiryType: EnquiryType | null
  urgency: EnquiryUrgency
  needs: string | null
  carePlanFormIds: string[]
  /** The chosen care plans that still exist, with their names. */
  carePlans: CarePlanOption[]
  ownerId: string | null
  ownerName: string | null
  receivedVia: EnquiryReceivedVia | null
  sentAt: string | null
  receivedAt: string | null
  addressLine: string | null
  postcode: string | null
  /** A4: NHS number (10 digits), optional. */
  nhsNumber?: string | null
  /** Map position of the address (from Google Places). */
  latitude: number | null
  longitude: number | null
  fundingTypeId: string | null
  fundingTypeName: string | null
  funderName: string | null
  hoursPerWeek: number | null
  visitsPerDay: number | null
  requestedStartDate: string | null
  nextFollowUpAt: string | null
  nextAction: string | null
  locationId: string | null
  locationName: string | null
  assessmentAt: string | null
  assessorId: string | null
  assessorName: string | null
  assessmentLocation: string | null
  // RP-35: exact pounds and pence from the API (e.g. "540.00").
  quoteWeeklyAmount: string | null
  quoteHourlyRate: string | null
  quoteSentAt: string | null
  quoteNotes: string | null
  lostReasonCode: EnquiryLostReason | null
  lostReason: string | null
  /** A4b: set when this enquiry was merged into another. */
  mergedIntoEnquiryId?: string | null
  mergedAt?: string | null
  mergedInto?: { id: string; referenceNumber: string } | null
  mergedFrom?: { id: string; referenceNumber: string; mergedAt: string | null }[]
  furtherReferrals?: EnquiryFurtherReferral[]
  convertedServiceUserId: string | null
  /** RP-05/RP-10: the converted person's status (never inferred from the stage). */
  convertedServiceUser?: { id: string; statusCode: string | null; statusName: string | null } | null
  /** RP-10: a council / NHS commissioned package converted on the commissioner's confirmation. */
  commissioning?: { reference: string; commissionedBy: string | null; confirmedOn: string | null; note: string | null; recordedAt: string | null } | null
  /** Latest full initial assessment of the linked service user (archived and cancelled ones left out). */
  initialAssessment: {
    id: string
    status: 'DRAFT' | 'IN_PROGRESS' | 'SUBMITTED' | 'REVIEWED'
    updatedAt: string
  } | null
  recordedById: string | null
  recordedByName: string | null
  stageChangedAt: string
  /** RP-09: what happened at the booked assessment visit (null until recorded; cleared on rebooking). */
  assessmentOutcome?: 'ATTENDED' | 'NO_SHOW' | null
  assessmentOutcomeAt?: string | null
  assessmentOutcomeNote?: string | null
  /** RP-16: the converted person's onboarding stage (Won enquiries only). */
  onboarding?: { stage: string; stageLabel: string; complete: boolean; blocker: string | null; daysInStage: number } | null
  /** RP-06: the enquiry's one accepted quote version (null until a quote is accepted). */
  acceptedQuotationVersionId?: string | null
  /** Files that came with the referral email(s), kept in storage (0 when none). */
  attachmentCount?: number
  /** C7: false for a self- or family-funded enquiry: it is won from an accepted quote, not a commissioner's reference. */
  commissioningAllowed?: boolean
  createdAt: string
  updatedAt: string
  events: EnquiryEvent[]
}

export type EnquirySummary = {
  total: number
  open: number
  won: number
  lost: number
  winRate: number
  followUpsDue: number
  byStage: Record<string, number>
  lostByReason: Record<string, number>
}

export type ListEnquiriesParams = {
  stage?: EnquiryStage
  kind?: EnquiryKind
  source?: EnquirySource
  ownerId?: string
  /** Header branch filter. */
  locationId?: string
  /** Reference, name, contact or postcode. */
  search?: string
}

/**
 * Write payload. Optional fields may be `null` on update to clear them
 * (the API treats `null` as "clear", `undefined` as "leave as is").
 */
export type EnquiryWriteInput = {
  kind?: EnquiryKind
  referringOrganisation?: string | null
  referrerRole?: string | null
  referralReference?: string | null
  referralDate?: string | null
  firstName: string
  lastName: string
  dateOfBirth?: string | null
  addressLine?: string | null
  postcode?: string | null
  nhsNumber?: string | null
  latitude?: number | null
  longitude?: number | null
  contactName?: string | null
  contactRelationship?: string | null
  contactPhone?: string | null
  contactEmail?: string | null
  source?: EnquirySource
  sourceDetail?: string | null
  enquiryType?: EnquiryType | null
  urgency?: EnquiryUrgency
  needs?: string | null
  carePlanFormIds?: string[]
  receivedVia?: EnquiryReceivedVia | null
  sentAt?: string | null
  receivedAt?: string | null
  fundingTypeId?: string | null
  funderName?: string | null
  hoursPerWeek?: number | null
  visitsPerDay?: number | null
  requestedStartDate?: string | null
  ownerId?: string | null
  nextFollowUpAt?: string | null
  nextAction?: string | null
  locationId?: string | null
  assessmentAt?: string | null
  assessorId?: string | null
  assessmentLocation?: string | null
  quoteWeeklyAmount?: number | null
  quoteHourlyRate?: number | null
  quoteSentAt?: string | null
  quoteNotes?: string | null
}

export type CreateEnquiryInput = EnquiryWriteInput & {
  /** A4b: the person matches an open enquiry and staff confirm this is someone else. */
  notSamePersonReason?: string
}
export type UpdateEnquiryInput = Partial<EnquiryWriteInput>

export type MoveEnquiryInput = {
  stage: EnquiryStage
  note?: string
  lostReasonCode?: EnquiryLostReason
  lostReason?: string
}

/** A4b: another referral for the person, added to their open enquiry (or kept from a merged one). */
export type EnquiryFurtherReferral = {
  id: string
  kind: EnquiryKind
  source: string
  referredBy: string | null
  referringOrganisation: string | null
  referrerRole: string | null
  referralReference: string | null
  referralDate: string | null
  contactName: string | null
  contactRelationship: string | null
  contactPhone: string | null
  contactEmail: string | null
  receivedAt: string
  reason: string | null
  hoursPerWeek: number | null
  visitsPerDay: number | null
  requestedStartDate: string | null
  notes: string | null
  referralEmailId: string | null
  mergedFrom: { id: string; referenceNumber: string | null } | null
  addedBy: string | null
  createdAt: string
}

/** A4b: the person's open enquiry a new referral matches ("already in our system"). */
export type OpenEnquiryMatch = {
  id: string
  referenceNumber: string
  kind: EnquiryKind
  stage: EnquiryStage
  name: string
  openedAt: string
  referredBy: string | null
  reasons: Array<'NHS_NUMBER' | 'DATE_OF_BIRTH' | 'POSTCODE'>
  match: string
  strong: boolean
}

/** A4b: one enquiry as shown side by side before a merge. */
export type EnquiryMergeCard = {
  id: string
  referenceNumber: string
  kind: EnquiryKind
  stage: EnquiryStage
  name: string
  dateOfBirth: string | null
  postcode: string | null
  nhsNumber: string | null
  referredBy: string | null
  referrerRole: string | null
  source: string
  reason: string | null
  hoursPerWeek: number | null
  visitsPerDay: number | null
  receivedAt: string | null
  createdAt: string
  nextFollowUpAt: string | null
  assessmentAt: string | null
  quotes: { quotationNumber: string; versionNumber: number | null; status: string | null; weeklyTotal: number | null; accepted: boolean }[]
  serviceUser: { id: string; name: string; statusName: string | null } | null
  assessment: { status: string; updatedAt: string } | null
  activityCount: number
  furtherReferralCount: number
}

export type EnquiryPossibleDuplicates = {
  current: EnquiryMergeCard | null
  candidates: Array<EnquiryMergeCard & { reasons: OpenEnquiryMatch['reasons']; match: string; strong: boolean }>
}
