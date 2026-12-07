import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import type {
  PaymentMatchStatus,
  PaymentRecordStatus,
  PaymentType,
} from '@/features/billing/types/billing.types'

export type PaymentRow = {
  id: string
  reference: string
  type: string
  amount: string
  received: string
  matched: string
  unmatched: string
  status: string
  recordStatus: PaymentRecordStatus
  matchStatus: PaymentMatchStatus
}

export type PaymentAllocationRow = {
  id: string
  invoiceRunId: string
  invoiceDocumentId?: string | null
  invoiceNumber?: string | null
  period: string
  amount: string
  notes: string | null
  createdAt?: string
  /** RP-35: a reversed allocation stays on the payment (who, when, why); only live ones count. */
  reversed?: boolean
  reversedAt?: string | null
  reversedById?: string | null
  reversalReason?: string | null
}

export type PaymentDetail = PaymentRow & {
  notes: string | null
  funderId: string | null
  allocations: PaymentAllocationRow[]
}

export type AgedDebtBucket = {
  bucket: string
  count: number
  amount: string
}

export type PaymentsSummary = {
  unmatchedPayments: number
  overdueInvoices: number
  overdueAmount: string
  agedDebt: AgedDebtBucket[]
}

/** RP-34: one payer's invoice with money outstanding (id = the invoice document). */
export type OutstandingInvoiceRun = {
  id: string
  invoiceDocumentId: string
  invoiceRunId: string
  invoiceNumber: string
  issuedAsNumber?: string | null
  serviceUserId: string
  serviceUserName: string
  funderId: string | null
  payerName: string
  period: string
  netTotal: string
  paidAmount: string
  creditedAmount?: string
  outstanding: string
  status?: 'OPEN' | 'PART_PAID' | 'PAID' | 'VOID'
  dueDate: string
}

export type PaymentAllocationInput = {
  /** RP-34: the one payer's invoice this money pays. */
  invoiceDocumentId: string
  amount: number
  notes?: string
}

/** RP-34: a person's statement of account (each payer's invoices, payments, credits, balance). */
export type ServiceUserStatement = {
  serviceUserId: string
  balance: string
  invoices: Array<{
    invoiceDocumentId: string
    invoiceNumber: string
    issuedAsNumber: string | null
    period: string
    invoiceDate: string
    dueDate: string | null
    payerKey: string
    payerName: string
    status: 'OPEN' | 'PART_PAID' | 'PAID' | 'VOID'
    total: string
    paid: string
    credited: string
    outstanding: string
    payments: Array<{ allocationId: string; reference: string; receivedDate: string | null; amount: string; reversed: boolean; reversalReason: string | null }>
  }>
}

export async function fetchServiceUserStatement(serviceUserId: string): Promise<ServiceUserStatement> {
  const res = await apiJson<ApiEnvelope<ServiceUserStatement>>(`/billing/payments/statement/${serviceUserId}`, { method: 'GET' })
  return res.data as ServiceUserStatement
}

export async function fetchPayments(params?: { locationId?: string }): Promise<PaymentRow[]> {
  const qs = new URLSearchParams()
  if (params?.locationId) qs.set('locationId', params.locationId)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const res = await apiJson<ApiEnvelope<PaymentRow[]>>(`/billing/payments${suffix}`, {
    method: 'GET',
  })
  return res.data
}

export async function fetchPayment(id: string): Promise<PaymentDetail> {
  const res = await apiJson<ApiEnvelope<PaymentDetail>>(`/billing/payments/${id}`, { method: 'GET' })
  return res.data
}

export async function fetchPaymentsSummary(): Promise<PaymentsSummary> {
  const res = await apiJson<ApiEnvelope<PaymentsSummary>>('/billing/payments/summary', {
    method: 'GET',
  })
  return res.data
}

export async function fetchAgedDebt(): Promise<AgedDebtBucket[]> {
  const res = await apiJson<ApiEnvelope<AgedDebtBucket[]>>('/billing/payments/aged-debt', {
    method: 'GET',
  })
  return res.data
}

export async function fetchOutstandingInvoiceRuns(
  locationId?: string,
): Promise<OutstandingInvoiceRun[]> {
  const qs = locationId ? `?locationId=${encodeURIComponent(locationId)}` : ''
  const res = await apiJson<ApiEnvelope<OutstandingInvoiceRun[]>>(
    `/billing/payments/outstanding-invoices${qs}`,
    { method: 'GET' },
  )
  return res.data
}

export async function createPayment(body: {
  reference: string
  paymentType: PaymentType
  amount: number
  receivedDate?: string
  recordStatus?: PaymentRecordStatus
  funderId?: string
  serviceUserId?: string
  notes?: string
  allocations?: PaymentAllocationInput[]
}): Promise<PaymentRow> {
  const res = await apiJson<ApiEnvelope<PaymentRow>>('/billing/payments', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return res.data
}

export async function addPaymentAllocation(
  paymentId: string,
  body: PaymentAllocationInput,
): Promise<PaymentRow> {
  const res = await apiJson<ApiEnvelope<PaymentRow>>(`/billing/payments/${paymentId}/allocations`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return res.data
}

/** RP-35: an allocation is never deleted: it is reversed, with a reason (audited). */
export async function reversePaymentAllocation(paymentId: string, allocationId: string, reason: string): Promise<void> {
  await apiJson(`/billing/payments/${paymentId}/allocations/${allocationId}/reverse`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}
