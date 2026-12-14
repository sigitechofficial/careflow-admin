import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { correctInvoice, fetchRunPayerInvoices } from '@/features/billing/api/invoice-corrections.api'
import { billingKeys } from '@/features/billing/keys'

/** RP-27: each payer's invoice on a run with its corrections. */
export function useRunPayerInvoices(runId: string) {
  return useQuery({ queryKey: [...billingKeys.all, 'invoice-corrections', runId], queryFn: () => fetchRunPayerInvoices(runId) })
}

export function useCorrectInvoice() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: correctInvoice,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: billingKeys.all })
      void qc.invalidateQueries({ queryKey: ['approvals'] })
    },
  })
}
