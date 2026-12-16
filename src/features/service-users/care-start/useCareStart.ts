import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { serviceUserKeys } from '@/features/service-users/keys'
import {
  activateServiceUser,
  applyLeftCareVisits,
  changeServiceUserStatus,
  fetchLeftCareVisits,
  fetchCareStartPolicy,
  fetchCareStartReadiness,
  keepServiceUserRecord,
  readmitServiceUser,
  recordCareAgreement,
  recordCareStartAnswer,
  revokeCareStartOverride,
  updateCareStartPolicy,
  type CareStartAnswerTopic,
  type CareStartPolicy,
} from './care-start.api'

export const careStartKeys = {
  readiness: (serviceUserId: string) => ['service-users', 'care-start-readiness', serviceUserId] as const,
  policy: () => ['settings', 'care-start-readiness'] as const,
  leftCare: (serviceUserId: string, fromDate?: string) =>
    ['service-users', 'left-care-visits', serviceUserId, fromDate ?? 'default'] as const,
}

/** SU-1: future visits still on the rota for someone who has left care (from `fromDate`, else the default day). */
export function useLeftCareVisits(serviceUserId: string | null | undefined, fromDate?: string, enabled = true) {
  return useQuery({
    queryKey: careStartKeys.leftCare(serviceUserId ?? '', fromDate),
    queryFn: () => fetchLeftCareVisits(serviceUserId as string, fromDate),
    enabled: Boolean(serviceUserId) && enabled,
  })
}

/** SU-1: cancel the person's future visits (carers told) and end their visit plans. */
export function useApplyLeftCareVisits(serviceUserId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (fromDate?: string) => applyLeftCareVisits(serviceUserId, fromDate),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['service-users', 'left-care-visits', serviceUserId] }),
        qc.invalidateQueries({ queryKey: serviceUserKeys.all() }),
      ]),
  })
}

export function useCareStartReadiness(serviceUserId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: careStartKeys.readiness(serviceUserId ?? ''),
    queryFn: () => fetchCareStartReadiness(serviceUserId as string),
    enabled: Boolean(serviceUserId) && enabled,
  })
}

export function useCareStartPolicy() {
  return useQuery({ queryKey: careStartKeys.policy(), queryFn: fetchCareStartPolicy, staleTime: 60_000 })
}

export function useUpdateCareStartPolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Partial<Omit<CareStartPolicy, 'labels' | 'unavailableForms'>>) => updateCareStartPolicy(body),
    onSuccess: (data) => {
      qc.setQueryData(careStartKeys.policy(), data)
      return qc.invalidateQueries({ queryKey: ['service-users', 'care-start-readiness'] })
    },
  })
}

/** Everything a status / agreement / override change can move: the person and their readiness. */
function useInvalidatePerson(serviceUserId: string) {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: serviceUserKeys.all() }),
      qc.invalidateQueries({ queryKey: careStartKeys.readiness(serviceUserId) }),
    ])
}

export function useChangeServiceUserStatus(serviceUserId: string) {
  const invalidate = useInvalidatePerson(serviceUserId)
  return useMutation({
    mutationFn: (body: { statusId: string; reason?: string; overrideReason?: string }) => changeServiceUserStatus(serviceUserId, body),
    onSuccess: invalidate,
  })
}

/** Make the person Active: the managers' care-start action (service_users.care_start.activate). */
export function useActivateServiceUser(serviceUserId: string) {
  const invalidate = useInvalidatePerson(serviceUserId)
  return useMutation({
    mutationFn: (body: { reason?: string; overrideReason?: string }) => activateServiceUser(serviceUserId, body),
    onSuccess: invalidate,
  })
}

export function useRecordCareAgreement(serviceUserId: string) {
  const invalidate = useInvalidatePerson(serviceUserId)
  return useMutation({
    mutationFn: (body: { signedOn?: string; reference?: string; clear?: boolean }) => recordCareAgreement(serviceUserId, body),
    onSuccess: invalidate,
  })
}

/** SET-2: "takes no medicines", Mental Health Act status or restraint. */
export function useRecordCareStartAnswer(serviceUserId: string) {
  const invalidate = useInvalidatePerson(serviceUserId)
  return useMutation({
    mutationFn: (body: { topic: CareStartAnswerTopic; answer: boolean; details?: string }) =>
      recordCareStartAnswer(serviceUserId, body),
    onSuccess: invalidate,
  })
}

export function useRevokeCareStartOverride(serviceUserId: string) {
  const invalidate = useInvalidatePerson(serviceUserId)
  return useMutation({
    mutationFn: ({ overrideId, reason }: { overrideId: string; reason: string }) => revokeCareStartOverride(serviceUserId, overrideId, reason),
    onSuccess: invalidate,
  })
}

export function useKeepServiceUserRecord(serviceUserId: string) {
  const invalidate = useInvalidatePerson(serviceUserId)
  return useMutation({ mutationFn: () => keepServiceUserRecord(serviceUserId), onSuccess: invalidate })
}

export function useReadmitServiceUser(serviceUserId: string) {
  const invalidate = useInvalidatePerson(serviceUserId)
  return useMutation({
    mutationFn: (body: { reason: string; serviceStartDate?: string }) => readmitServiceUser(serviceUserId, body),
    onSuccess: invalidate,
  })
}
