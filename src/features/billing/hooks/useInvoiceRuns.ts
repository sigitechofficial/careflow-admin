import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  approveInvoiceRun,
  fetchInvoiceRunApproval,
  calculateInvoiceRun,
  createInvoiceRun,
  deleteAllInvoiceRuns,
  fetchInvoiceRun,
  fetchInvoiceRuns,
  fetchInvoiceRunsSummary,
  fetchServiceUserInvoices,
  fetchServiceUserInvoicesOverview,
  lockInvoiceRun,
  emailInvoiceRun,
  fetchInvoiceRunEmailRecipients,
  sendInvoiceRun,
  emailInvoiceToServiceUser,
} from '@/features/billing/api/invoice-runs.api'
import { billingKeys } from '@/features/billing/keys'

export function useInvoiceRuns(filters?: { locationId?: string }) {
  return useQuery({
    queryKey: billingKeys.invoiceRuns(filters),
    queryFn: () => fetchInvoiceRuns(filters),
  })
}

export function useInvoiceRunsSummary(locationId?: string | null, enabled = true) {
  return useQuery({
    queryKey: billingKeys.invoiceRunsSummary(locationId),
    queryFn: () => fetchInvoiceRunsSummary(locationId ?? undefined),
    enabled,
  })
}

export function useInvoiceRun(id: string | undefined, locationId?: string | null) {
  return useQuery({
    queryKey: billingKeys.invoiceRun(id ?? '', locationId),
    queryFn: () =>
      fetchInvoiceRun(id!, {
        locationId: locationId ?? undefined,
      }),
    enabled: Boolean(id),
  })
}

export function useServiceUserInvoices(serviceUserId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: billingKeys.serviceUserInvoices(serviceUserId ?? ''),
    queryFn: () => fetchServiceUserInvoices(serviceUserId!),
    enabled: enabled && Boolean(serviceUserId),
  })
}

export function useServiceUserInvoicesOverview(month?: string, locationId?: string | null) {
  return useQuery({
    queryKey: billingKeys.serviceUserInvoicesOverview(month, locationId),
    queryFn: () =>
      fetchServiceUserInvoicesOverview(month, locationId ?? undefined),
  })
}

export function useCreateInvoiceRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createInvoiceRun,
    onSuccess: () => void qc.invalidateQueries({ queryKey: billingKeys.all }),
  })
}

export function useDeleteAllInvoiceRuns() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteAllInvoiceRuns,
    onSuccess: () => void qc.invalidateQueries({ queryKey: billingKeys.all }),
  })
}

export function useCalculateInvoiceRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: calculateInvoiceRun,
    onSuccess: () => void qc.invalidateQueries({ queryKey: billingKeys.all }),
  })
}

export function useApproveInvoiceRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: string | { id: string; exceptionsReason?: string }) =>
      typeof args === 'string'
        ? approveInvoiceRun(args)
        : approveInvoiceRun(args.id, { exceptionsReason: args.exceptionsReason }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: billingKeys.all }),
  })
}

/** RP-37: approval requests on the run and whether this user may approve it. */
export function useInvoiceRunApproval(id: string | undefined) {
  return useQuery({
    queryKey: billingKeys.invoiceRunApproval(id ?? ''),
    queryFn: () => fetchInvoiceRunApproval(id as string),
    enabled: Boolean(id),
  })
}

export function useLockInvoiceRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: lockInvoiceRun,
    onSuccess: () => void qc.invalidateQueries({ queryKey: billingKeys.all }),
  })
}

export function useSendInvoiceRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: sendInvoiceRun,
    onSuccess: () => void qc.invalidateQueries({ queryKey: billingKeys.all }),
  })
}

/** RP-26: the run's bill-to recipients, loaded while the email dialog is open. */
export function useInvoiceRunEmailRecipients(runId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: billingKeys.invoiceRunEmailRecipients(runId ?? ''),
    queryFn: () => fetchInvoiceRunEmailRecipients(runId!),
    enabled: Boolean(runId) && enabled,
    staleTime: 0,
  })
}

export function useEmailInvoiceRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: {
      runId: string
      recipients?: Array<{ serviceUserId: string; funderId?: string }>
      markSent?: boolean
    }) => emailInvoiceRun(args.runId, { recipients: args.recipients, markSent: args.markSent }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: billingKeys.all }),
  })
}

export function useEmailInvoiceToServiceUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: {
      runId: string
      serviceUserId: string
      funderId?: string
      toEmail?: string
      markSent?: boolean
    }) =>
      emailInvoiceToServiceUser(args.runId, {
        serviceUserId: args.serviceUserId,
        funderId: args.funderId,
        toEmail: args.toEmail,
        markSent: args.markSent,
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: billingKeys.all }),
  })
}
