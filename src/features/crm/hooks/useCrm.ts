import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { crmKeys } from '@/features/crm/keys'
import { serviceUserKeys } from '@/features/service-users/keys'
import { toastWarning } from '@/shared/lib/toast'
import {
  addFurtherReferral,
  getPossibleDuplicates,
  mergeEnquiry,
  addEnquiryNote,
  createEnquiry,
  fetchEnquiryDuplicates,
  fetchEnquiryCarePlans,
  fetchEnquiryFundingTypes,
  fetchEnquiryOwners,
  fetchQuoteFunders,
  startEnquiryInitialAssessment,
  fetchEnquiryPossiblePeople,
  linkEnquiryServiceUser,
  type EnquiryPersonChoice,
  createEnquiryPreAdmission,
  convertEnquiry,
  type ConvertEnquiryInput,
  getEnquiry,
  getEnquirySummary,
  listEnquiries,
  moveEnquiry,
  recordAssessmentOutcome,
  reopenEnquiry,
  requestEnquiryConversion,
  updateEnquiry,
  fetchMyAssessmentVisits,
  type DuplicateQuery,
} from '@/features/crm/api/crm.api'
import type { FurtherReferralInput } from '@/features/crm/open-enquiry'
import type {
  CreateEnquiryInput,
  EnquiryStage,
  ListEnquiriesParams,
  MoveEnquiryInput,
  UpdateEnquiryInput,
} from '@/features/crm/types/crm.types'

export function useEnquiries(params?: ListEnquiriesParams) {
  return useQuery({ queryKey: crmKeys.list(params), queryFn: () => listEnquiries(params) })
}

export function useEnquirySummary(locationId?: string) {
  return useQuery({
    queryKey: crmKeys.summary(locationId),
    queryFn: () => getEnquirySummary(locationId),
  })
}

/** Possible duplicates for the person being entered; runs only when there is enough to match on. */
export function useEnquiryDuplicates(q: DuplicateQuery, enabled: boolean) {
  return useQuery({
    queryKey: crmKeys.duplicates(q),
    queryFn: () => fetchEnquiryDuplicates(q),
    enabled,
    staleTime: 30_000,
  })
}

export function useEnquiryOwners() {
  return useQuery({
    queryKey: crmKeys.owners(),
    queryFn: () => fetchEnquiryOwners(),
    staleTime: 5 * 60 * 1000,
  })
}

export function useEnquiryCarePlans() {
  return useQuery({
    queryKey: crmKeys.carePlans(),
    queryFn: () => fetchEnquiryCarePlans(),
    staleTime: 10 * 60 * 1000,
  })
}

export function useEnquiryFundingTypes() {
  return useQuery({
    queryKey: crmKeys.fundingTypes(),
    queryFn: () => fetchEnquiryFundingTypes(),
    staleTime: 10 * 60 * 1000,
  })
}

export function useQuoteFunders() {
  return useQuery({
    queryKey: crmKeys.funders(),
    queryFn: () => fetchQuoteFunders(),
    staleTime: 10 * 60 * 1000,
  })
}

export function useEnquiry(id: string | undefined) {
  return useQuery({
    queryKey: crmKeys.detail(id ?? ''),
    queryFn: () => getEnquiry(id as string),
    enabled: !!id,
  })
}

function useInvalidateAll() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: crmKeys.all })
}

/** B2: a save the server allowed with a warning (assessment booked in the past) says so once it is through. */
function showSaveWarning(warning: string | null) {
  if (warning) toastWarning('Saved, with a warning', warning)
}

export function useCreateEnquiry() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: async (body: CreateEnquiryInput) => {
      const { enquiry, warning } = await createEnquiry(body)
      showSaveWarning(warning)
      return enquiry
    },
    onSuccess: invalidate,
  })
}

export function useUpdateEnquiry(id: string) {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: async (body: UpdateEnquiryInput) => {
      const { enquiry, warning } = await updateEnquiry(id, body)
      showSaveWarning(warning)
      return enquiry
    },
    onSuccess: invalidate,
  })
}

/** B2: my booked assessment visits (My tasks). */
export function useMyAssessmentVisits(enabled = true) {
  return useQuery({
    queryKey: crmKeys.myAssessmentVisits(),
    queryFn: fetchMyAssessmentVisits,
    enabled,
  })
}

export function useMoveEnquiry(id: string) {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (body: MoveEnquiryInput) => moveEnquiry(id, body),
    onSuccess: invalidate,
  })
}

/** Move any enquiry (the board drags cards between stage columns). */
export function useMoveAnyEnquiry() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ id, ...body }: MoveEnquiryInput & { id: string }) => moveEnquiry(id, body),
    onSettled: invalidate,
  })
}

/** RP-09: record the booked assessment visit's outcome (attended / did not happen). */
export function useRecordAssessmentOutcome(id: string) {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (body: { outcome: 'ATTENDED' | 'NO_SHOW'; note?: string }) => recordAssessmentOutcome(id, body),
    onSuccess: invalidate,
  })
}

/** RP-05: reopen a lost enquiry (managers, with a reason). */
export function useReopenEnquiry() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; stage?: EnquiryStage; reason: string }) => reopenEnquiry(id, body),
    onSuccess: invalidate,
  })
}

/** RP-05: "please convert this enquiry" for people who cannot create service users. */
export function useRequestEnquiryConversion() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) => requestEnquiryConversion(id, { note }),
    onSuccess: invalidate,
  })
}

export function useStartEnquiryInitialAssessment(id: string) {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (body: EnquiryPersonChoice | void) => startEnquiryInitialAssessment(id, body ?? {}),
    onSuccess: invalidate,
  })
}

export function useCreateEnquiryPreAdmission(id: string) {
  const invalidate = useInvalidateAll()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: EnquiryPersonChoice | void) => createEnquiryPreAdmission(id, body ?? {}),
    // A new service user: the service user lists refresh too.
    onSuccess: () => Promise.all([invalidate(), qc.invalidateQueries({ queryKey: serviceUserKeys.all() })]),
  })
}

/** A4: existing people this enquiry is likely about (shown on the enquiry until it is linked). */
export function useEnquiryPossiblePeople(id: string, enabled: boolean) {
  return useQuery({
    queryKey: crmKeys.possiblePeople(id),
    queryFn: () => fetchEnquiryPossiblePeople(id),
    enabled: enabled && Boolean(id),
  })
}

/** A4: "Link to existing person". */
export function useLinkEnquiryServiceUser(id: string) {
  const invalidate = useInvalidateAll()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (serviceUserId: string) => linkEnquiryServiceUser(id, serviceUserId),
    onSuccess: () => Promise.all([invalidate(), qc.invalidateQueries({ queryKey: serviceUserKeys.all() })]),
  })
}

/** RP-10: convert the enquiry to a service user (the one flow every entry point launches). */
export function useConvertEnquiry(id: string) {
  const invalidate = useInvalidateAll()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ body, idempotencyKey }: { body: ConvertEnquiryInput; idempotencyKey: string }) => convertEnquiry(id, body, idempotencyKey),
    onSuccess: () =>
      Promise.all([invalidate(), qc.invalidateQueries({ queryKey: serviceUserKeys.all() }), qc.invalidateQueries({ queryKey: ['crm', 'quotations'] })]),
  })
}

export function useAddEnquiryNote(id: string) {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (note: string) => addEnquiryNote(id, note),
    onSuccess: invalidate,
  })
}

/* ─── A4b ─── */

export function useAddFurtherReferral() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ enquiryId, body }: { enquiryId: string; body: FurtherReferralInput }) => addFurtherReferral(enquiryId, body),
    onSuccess: invalidate,
  })
}

export function usePossibleDuplicates(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [...crmKeys.detail(id ?? ''), 'possible-duplicates'],
    queryFn: () => getPossibleDuplicates(id as string),
    enabled: !!id && enabled,
  })
}

export function useMergeEnquiry() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ keepId, mergeId }: { keepId: string; mergeId: string }) => mergeEnquiry(keepId, mergeId),
    onSuccess: invalidate,
  })
}
