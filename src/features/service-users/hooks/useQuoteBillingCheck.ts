import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { serviceUserKeys } from '@/features/service-users/keys'
import { billingKeys } from '@/features/billing/keys'
import {
  applyAcceptedQuoteToBilling,
  getQuoteBillingCheck,
} from '@/features/service-users/api/quote-billing.api'

/** Under the funding key, so every funding change refreshes the check. */
const quoteBillingKey = (serviceUserId: string) =>
  [...serviceUserKeys.funding(serviceUserId), 'quote-billing-check'] as const

export function useQuoteBillingCheck(serviceUserId: string, enabled = true) {
  return useQuery({
    queryKey: quoteBillingKey(serviceUserId),
    queryFn: () => getQuoteBillingCheck(serviceUserId),
    enabled: enabled && Boolean(serviceUserId),
  })
}

export function useApplyAcceptedQuoteToBilling(serviceUserId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => applyAcceptedQuoteToBilling(serviceUserId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: serviceUserKeys.funding(serviceUserId) })
      void qc.invalidateQueries({ queryKey: serviceUserKeys.detail(serviceUserId) })
      // A new private payer account appears in this person's funder picker.
      void qc.invalidateQueries({ queryKey: serviceUserKeys.funders() })
      void qc.invalidateQueries({ queryKey: billingKeys.all })
    },
  })
}
