import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'

/** RP-27: one payer's invoice with its corrections (API /billing/invoices). */
export type PayerInvoice = {
  invoiceDocumentId: string
  /** Null while the run is a draft: numbered when it is approved. */
  invoiceNumber: string | null
  issuedAsNumber: string | null
  serviceUserName: string
  payerName: string
  status: 'OPEN' | 'PART_PAID' | 'PAID' | 'VOID'
  total: string
  paid: string
  credited: string
  outstanding: string
  sent: boolean
  canVoid: boolean
  voidRefusal: string | null
  voided: { at: string; reason: string | null } | null
  dispute: { at: string; reason: string | null; resolvedAt: string | null; resolution: string | null } | null
  creditNotes: Array<{ id: string; creditNumber: string | null; kind: string; amount: string; reason: string; status: string; rebillVisits: boolean }>
  supplementaryCharges: Array<{ id: string; amount: string | null; description: string; chargeDate: string; status: string }>
}

export type InvoiceCorrectionAction = 'void' | 'credit' | 'supplementary' | 'dispute' | 'resolve'

export type InvoiceCorrectionInput = {
  action: InvoiceCorrectionAction
  invoiceDocumentId: string
  reason: string
  amount?: number
  kind?: 'FULL' | 'PARTIAL'
  rebillVisits?: boolean
}

export async function fetchRunPayerInvoices(runId: string): Promise<PayerInvoice[]> {
  const res = await apiJson<ApiEnvelope<PayerInvoice[]>>(`/billing/invoices/run/${runId}`, { method: 'GET' })
  return res.data ?? []
}

/** Void, credit note (asked; approved by someone else), supplementary charge, dispute, resolve. */
export async function correctInvoice(input: InvoiceCorrectionInput): Promise<{ approval?: { outcome: string } }> {
  const id = input.invoiceDocumentId
  const post = (path: string, body: unknown) =>
    apiJson<ApiEnvelope<unknown> & { approval?: { outcome: string } }>(path, { method: 'POST', body: JSON.stringify(body) })
  if (input.action === 'void') return post(`/billing/invoices/${id}/void`, { reason: input.reason })
  if (input.action === 'credit')
    return post(`/billing/invoices/${id}/credit-notes`, {
      kind: input.kind,
      amount: input.kind === 'PARTIAL' ? input.amount : undefined,
      reason: input.reason,
      rebillVisits: input.kind === 'FULL' ? input.rebillVisits : undefined,
    })
  if (input.action === 'supplementary') return post(`/billing/invoices/${id}/supplementary-charges`, { amount: input.amount, description: input.reason })
  if (input.action === 'dispute') return post(`/billing/invoices/${id}/dispute`, { reason: input.reason })
  return post(`/billing/invoices/${id}/resolve-dispute`, { resolution: input.reason })
}
