import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import type { Permission } from '@/features/auth/types'

/** RP-37: the maker / checker mechanism for money (one queue for every kind). */
export type ApprovalKind = 'INVOICE_RUN' | 'FUNDING' | 'BILLABLE_OVERRIDE' | 'QUOTE' | 'RATE_CHANGE' | 'CREDIT_NOTE'
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'SUPERSEDED'
export type ApprovalDecisionMode = 'SECOND_PERSON' | 'POLICY_SINGLE_PERSON' | 'SYSTEM'

export type ApprovalPerson = { id: string; name: string | null }

export type ApprovalRequest = {
  id: string
  kind: ApprovalKind
  kindLabel: string
  status: ApprovalStatus
  title: string
  amount: string | null
  measure: string | null
  unit: 'GBP' | 'PERCENT'
  subjectType: string
  subjectId: string
  serviceUserId: string | null
  locationId: string | null
  link: string | null
  snapshot: Record<string, unknown>
  policy: { requireSecondPerson: boolean; threshold: string | null }
  requestedBy: ApprovalPerson
  requestedAt: string
  requestReason: string | null
  preparedBy: ApprovalPerson[]
  decidedBy: ApprovalPerson | null
  decidedAt: string | null
  decisionMode: ApprovalDecisionMode | null
  decisionReason: string | null
  canApprove: boolean
  cannotApproveReason: string | null
  canCancel: boolean
}

export type ApprovalPolicyLine = {
  kind: ApprovalKind
  requireSecondPerson: boolean
  threshold: string | null
  label: string
  unit: 'GBP' | 'PERCENT'
  measureLabel: string
  approvePermission: string
}

export type ApprovalSummary = { pending: number; awaitingMe: number; byKind: Record<ApprovalKind, number> }

/** Whatever a feature returns after Approve / a change that needs approval. */
export type ApprovalOutcome = { outcome: 'APPLIED' | 'PENDING'; requestId: string }

async function data<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiJson<ApiEnvelope<T>>(path, init)
  return res.data as T
}

function qs(params: Record<string, string | undefined>) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v)
  const s = q.toString()
  return s ? `?${s}` : ''
}

export const fetchApprovals = (params: { status?: string; kind?: string; locationId?: string; subjectId?: string; mine?: string }) =>
  data<ApprovalRequest[]>(`/approvals${qs(params)}`, { method: 'GET' })

export const fetchApprovalSummary = () => data<ApprovalSummary>('/approvals/summary', { method: 'GET' })

export const fetchApproval = (id: string) => data<ApprovalRequest>(`/approvals/${id}`, { method: 'GET' })

export const approveRequest = (id: string, reason?: string) =>
  data<ApprovalRequest>(`/approvals/${id}/approve`, { method: 'POST', body: JSON.stringify({ reason: reason || undefined }) })

export const rejectRequest = (id: string, reason: string) =>
  data<ApprovalRequest>(`/approvals/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) })

export const cancelRequest = (id: string, reason?: string) =>
  data<ApprovalRequest>(`/approvals/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason: reason || undefined }) })

export const fetchApprovalPolicy = () => data<ApprovalPolicyLine[]>('/settings/financial-approvals', { method: 'GET' })

export const updateApprovalPolicy = (policy: Partial<Record<ApprovalKind, { requireSecondPerson: boolean; threshold: string | null }>>) =>
  data<ApprovalPolicyLine[]>('/settings/financial-approvals', { method: 'PUT', body: JSON.stringify({ policy }) })

export const APPROVAL_STATUS_LABEL: Record<ApprovalStatus, string> = {
  PENDING: 'Waiting for approval',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Withdrawn',
  SUPERSEDED: 'Superseded (record changed)',
}

export const DECISION_MODE_LABEL: Record<ApprovalDecisionMode, string> = {
  SECOND_PERSON: 'Approved by a second person',
  POLICY_SINGLE_PERSON: 'No second approver needed (organisation policy)',
  SYSTEM: 'Approved automatically within policy',
}

/** Permissions that open the Approvals queue (approvers, and the people who prepare records). */
export const APPROVALS_QUEUE_PERMISSIONS: Permission[] = [
  'billing.invoice_runs.approve',
  'service_users.funding.approve',
  'billing.visit_reconciliations.override_approve',
  'crm.quotes.approve',
  'billing.rates.approve',
  'billing.invoices.credit_approve',
  'billing.invoice_runs.manage',
  'billing.visit_reconciliations.manage',
  'service_users.funding.update',
  'crm.manage',
  'billing.charge_cards.manage',
]

export function formatApprovalAmount(r: Pick<ApprovalRequest, 'amount'>): string {
  if (r.amount == null) return '—'
  const n = Number(r.amount)
  return `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
