import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { serviceUserKeys } from '@/features/service-users/keys'
import {
  activateServiceUser,
  changeServiceUserStatus,
  fetchCareStartPolicy,
  fetchCareStartReadiness,
  readmitServiceUser,
  recordCareAgreement,
  revokeCareStartOverride,
  updateCareStartPolicy,
  type CareStartPolicy,
} from './care-start.api'

export const careStartKeys = {
  readiness: (serviceUserId: string) => ['service-users', 'care-start-readiness', serviceUserId] as const,
  policy: () => ['settings', 'care-start-readiness'] as const,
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
    mutationFn: (body: Partial<Omit<CareStartPolicy, 'labels'>>) => updateCareStartPolicy(body),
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

export function useRevokeCareStartOverride(serviceUserId: string) {
  const invalidate = useInvalidatePerson(serviceUserId)
  return useMutation({
    mutationFn: ({ overrideId, reason }: { overrideId: string; reason: string }) => revokeCareStartOverride(serviceUserId, overrideId, reason),
    onSuccess: invalidate,
  })
}

export function useReadmitServiceUser(serviceUserId: string) {
  const invalidate = useInvalidatePerson(serviceUserId)
  return useMutation({
    mutationFn: (body: { reason: string; serviceStartDate?: string }) => readmitServiceUser(serviceUserId, body),
    onSuccess: invalidate,
  })
}
