import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchSignInAccess, setShiftLoginOverride, setSignInAccess } from '@/features/employees/api/staff-sign-in-access.api'

/** Same key as the staff record's Sign-in access section, so both stay in step. */
const key = (employeeId: string) => ['employee-sign-in-access', employeeId] as const

/** Office login / Care app access of one staff member (Staff record › Sign-in access). */
export function useSignInAccessStatus(employeeId: string, enabled = true) {
  return useQuery({
    queryKey: key(employeeId),
    queryFn: () => fetchSignInAccess(employeeId),
    enabled: enabled && Boolean(employeeId),
    retry: false,
  })
}

/** Switch the Care app back on (same as Sign-in access › Care app › switch on). */
export function useSwitchCareAppOn(employeeId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => setSignInAccess(employeeId, { app: true }),
    onSuccess: (res) => qc.setQueryData(key(employeeId), res.status),
  })
}

/**
 * SET-2: let this carer sign in to the Care app outside shift times until `until` (null ends it). Audited.
 * Refreshes Sign-in access, which shows the override.
 */
export function useSetShiftLoginOverride(employeeId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { until: string | null; reason?: string }) => setShiftLoginOverride(employeeId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(employeeId) }),
  })
}
