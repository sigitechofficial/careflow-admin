import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addPaymentAllocation,
  createPayment,
  fetchAgedDebt,
  fetchOutstandingInvoiceRuns,
  fetchServiceUserStatement,
  fetchPayment,
  fetchPayments,
  fetchPaymentsSummary,
  reversePaymentAllocation,
} from '@/features/billing/api/payments.api'
import { billingKeys } from '@/features/billing/keys'

export function usePayments(filters?: { locationId?: string }, enabled = true) {
  return useQuery({
    queryKey: billingKeys.payments(filters),
    queryFn: () => fetchPayments(filters),
    enabled,
  })
}

export function usePayment(id: string | undefined) {
  return useQuery({
    queryKey: billingKeys.payment(id ?? ''),
    queryFn: () => fetchPayment(id!),
    enabled: Boolean(id),
  })
}

/** RP-40: payments are organisation-wide; pass `enabled: false` for users without organisation billing scope. */
export function usePaymentsSummary(enabled = true) {
  return useQuery({
    queryKey: billingKeys.paymentsSummary(),
    queryFn: fetchPaymentsSummary,
    enabled,
  })
}

export function useAgedDebt() {
  return useQuery({
    queryKey: billingKeys.agedDebt(),
    queryFn: fetchAgedDebt,
  })
}

export function useOutstandingInvoiceRuns(enabled = true, locationId?: string | null) {
  return useQuery({
    queryKey: billingKeys.outstandingInvoiceRuns(locationId),
    queryFn: () => fetchOutstandingInvoiceRuns(locationId ?? undefined),
    enabled,
  })
}

export function useCreatePayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createPayment,
    onSuccess: () => void qc.invalidateQueries({ queryKey: billingKeys.all }),
  })
}

export function useAddPaymentAllocation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ paymentId, ...body }: { paymentId: string; invoiceDocumentId: string; amount: number; notes?: string }) =>
      addPaymentAllocation(paymentId, body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: billingKeys.all }),
  })
}

export function useReversePaymentAllocation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ paymentId, allocationId, reason }: { paymentId: string; allocationId: string; reason: string }) =>
      reversePaymentAllocation(paymentId, allocationId, reason),
    onSuccess: () => void qc.invalidateQueries({ queryKey: billingKeys.all }),
  })
}

/** RP-34: a person's statement of account. */
export function useServiceUserStatement(serviceUserId: string | undefined) {
  return useQuery({
    queryKey: [...billingKeys.all, 'statement', serviceUserId ?? ''],
    queryFn: () => fetchServiceUserStatement(serviceUserId as string),
    enabled: Boolean(serviceUserId),
  })
}
