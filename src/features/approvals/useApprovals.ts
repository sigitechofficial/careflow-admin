import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  approveRequest,
  cancelRequest,
  fetchApprovalPolicy,
  fetchApprovals,
  fetchApprovalSummary,
  rejectRequest,
  updateApprovalPolicy,
} from './approvals.api'

export const approvalKeys = {
  all: ['approvals'] as const,
  list: (p: Record<string, string | undefined>) => ['approvals', 'list', p] as const,
  summary: () => ['approvals', 'summary'] as const,
  policy: () => ['approvals', 'policy'] as const,
}

export function useApprovals(
  params: { status?: string; kind?: string; locationId?: string; subjectId?: string; mine?: string },
  enabled = true,
) {
  return useQuery({ queryKey: approvalKeys.list(params), queryFn: () => fetchApprovals(params), enabled })
}

export function useApprovalSummary(enabled = true) {
  return useQuery({ queryKey: approvalKeys.summary(), queryFn: fetchApprovalSummary, enabled, staleTime: 30_000 })
}

export function useApprovalPolicy() {
  return useQuery({ queryKey: approvalKeys.policy(), queryFn: fetchApprovalPolicy })
}

export function useUpdateApprovalPolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: updateApprovalPolicy,
    onSuccess: () => qc.invalidateQueries({ queryKey: approvalKeys.all }),
  })
}

/**
 * Approve / reject / withdraw. Everything a decision can change (runs, funding, visits, quotes) is
 * refreshed afterwards, so the record pages show the new state.
 */
export function useDecideApproval() {
  const qc = useQueryClient()
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: approvalKeys.all }),
      qc.invalidateQueries({ queryKey: ['billing'] }),
      qc.invalidateQueries({ queryKey: ['service-users'] }),
      qc.invalidateQueries({ queryKey: ['crm-enquiries'] }),
      qc.invalidateQueries({ queryKey: ['crm', 'quotations'] }),
    ])
  return useMutation({
    mutationFn: async (input: { id: string; action: 'approve' | 'reject' | 'cancel'; reason?: string }) => {
      if (input.action === 'approve') return approveRequest(input.id, input.reason)
      if (input.action === 'reject') return rejectRequest(input.id, input.reason ?? '')
      return cancelRequest(input.id, input.reason)
    },
    onSettled: refresh,
  })
}
