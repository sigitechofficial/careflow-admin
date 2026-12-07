import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileMinus2 } from 'lucide-react'
import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import { useAuthStore } from '@/features/auth/store'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { billingKeys } from '@/features/billing/keys'

/** RP-27: one payer's invoice with its corrections (API /billing/invoices). */
export type PayerInvoice = {
  invoiceDocumentId: string
  invoiceNumber: string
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

type Action = 'void' | 'credit' | 'supplementary' | 'dispute' | 'resolve'

const STATUS_LABEL = { OPEN: 'Open', PART_PAID: 'Part paid', PAID: 'Paid', VOID: 'Void' } as const

/** £1,234.50 from an exact decimal string. */
function gbp(v: string | null | undefined) {
  if (v == null) return '—'
  const [whole, pence = '00'] = v.split('.')
  return `£${whole!.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${pence.padEnd(2, '0')}`
}
const ACTION_TITLE: Record<Action, string> = {
  void: 'Void invoice',
  credit: 'Credit note',
  supplementary: 'Supplementary charge',
  dispute: 'Record a dispute',
  resolve: 'Resolve the dispute',
}

const post = <T,>(path: string, body: unknown) =>
  apiJson<ApiEnvelope<T> & { approval?: { outcome: string } }>(path, { method: 'POST', body: JSON.stringify(body) })

/**
 * RP-27: invoice corrections on the run page. A sent invoice is never edited: it is voided (only before
 * it is sent or paid), credited (full or partial; someone else approves; own CN number), topped up with a
 * supplementary charge billed on the next run, or put in dispute with a reason and later resolved.
 */
export function InvoiceCorrectionsSection({ runId }: { runId: string }) {
  const qc = useQueryClient()
  const can = useAuthStore((s) => s.can)
  const canCorrect = can('billing.invoices.correct')
  const q = useQuery({
    queryKey: [...billingKeys.all, 'invoice-corrections', runId],
    queryFn: async () => (await apiJson<ApiEnvelope<PayerInvoice[]>>(`/billing/invoices/run/${runId}`, { method: 'GET' })).data ?? [],
  })
  const [open, setOpen] = React.useState<{ action: Action; invoice: PayerInvoice } | null>(null)
  const [reason, setReason] = React.useState('')
  const [amount, setAmount] = React.useState('')
  const [kind, setKind] = React.useState<'FULL' | 'PARTIAL'>('FULL')
  const [rebill, setRebill] = React.useState(false)
  const run = useMutation({
    mutationFn: async () => {
      if (!open) return null
      const id = open.invoice.invoiceDocumentId
      if (open.action === 'void') return post(`/billing/invoices/${id}/void`, { reason })
      if (open.action === 'credit')
        return post(`/billing/invoices/${id}/credit-notes`, {
          kind,
          amount: kind === 'PARTIAL' ? Number(amount) : undefined,
          reason,
          rebillVisits: kind === 'FULL' ? rebill : undefined,
        })
      if (open.action === 'supplementary') return post(`/billing/invoices/${id}/supplementary-charges`, { amount: Number(amount), description: reason })
      if (open.action === 'dispute') return post(`/billing/invoices/${id}/dispute`, { reason })
      return post(`/billing/invoices/${id}/resolve-dispute`, { resolution: reason })
    },
    onSuccess: (res) => {
      toastSuccess(
        open?.action === 'credit'
          ? res?.approval?.outcome === 'PENDING'
            ? 'Credit note waiting for approval by someone else (Finance › Approvals)'
            : 'Credit note issued'
          : open?.action === 'void'
            ? 'Invoice voided'
            : open?.action === 'supplementary'
              ? 'Supplementary charge added: it is billed on the next run'
              : 'Saved',
      )
      setOpen(null)
      void qc.invalidateQueries({ queryKey: billingKeys.all })
      void qc.invalidateQueries({ queryKey: ['approvals'] })
    },
    onError: (e) => toastApiError(e, 'Could not correct the invoice'),
  })
  const invoices = q.data ?? []
  if (!invoices.length) return null
  const start = (action: Action, invoice: PayerInvoice) => {
    setOpen({ action, invoice })
    setReason('')
    setAmount('')
    setKind('FULL')
    setRebill(false)
  }
  const amountNeeded = open && (open.action === 'supplementary' || (open.action === 'credit' && kind === 'PARTIAL'))
  const valid = reason.trim().length >= 5 && (!amountNeeded || Number(amount) > 0)

  return (
    <section className="rounded-lg border bg-card p-4" data-testid="invoice-corrections">
      <div className="mb-2 flex items-center gap-2">
        <FileMinus2 className="h-4 w-4 text-muted-foreground" aria-hidden />
        <h3 className="text-sm font-semibold">Invoices by payer and corrections</h3>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">
        Each payer has its own invoice. A sent invoice is never changed: correct it with a credit note (approved by someone else)
        or a supplementary charge. An invoice can be voided only before it is sent or paid.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-1 pr-3">Invoice</th>
              <th className="py-1 pr-3">Person · payer</th>
              <th className="py-1 pr-3 text-right">Total</th>
              <th className="py-1 pr-3 text-right">Paid</th>
              <th className="py-1 pr-3 text-right">Credited</th>
              <th className="py-1 pr-3 text-right">Outstanding</th>
              <th className="py-1 pr-3">Status</th>
              <th className="py-1">Correct</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv.invoiceDocumentId} className="border-t align-top" data-testid={`payer-invoice-${inv.invoiceNumber}`}>
                <td className="py-1 pr-3 font-mono text-xs">
                  {inv.invoiceNumber}
                  {inv.issuedAsNumber && inv.issuedAsNumber !== inv.invoiceNumber ? <div className="text-[11px] text-muted-foreground">issued as {inv.issuedAsNumber}</div> : null}
                </td>
                <td className="py-1 pr-3">
                  {inv.serviceUserName} · {inv.payerName}
                  {inv.creditNotes.map((c) => (
                    <div key={c.id} className="text-[11px] text-muted-foreground">
                      {c.creditNumber ?? 'Credit note'} {gbp(c.amount)} — {c.status === 'ISSUED' ? 'issued' : c.status === 'PENDING_APPROVAL' ? 'waiting for approval' : c.status.toLowerCase()}: {c.reason}
                    </div>
                  ))}
                  {inv.supplementaryCharges.map((x) => (
                    <div key={x.id} className="text-[11px] text-muted-foreground">Supplementary {gbp(x.amount)} ({x.chargeDate}): {x.description}</div>
                  ))}
                  {inv.voided ? <div className="text-[11px] text-muted-foreground">Voided: {inv.voided.reason}</div> : null}
                  {inv.dispute ? (
                    <div className="text-[11px] text-amber-700">
                      {inv.dispute.resolvedAt ? `Dispute resolved: ${inv.dispute.resolution}` : `In dispute: ${inv.dispute.reason}`}
                    </div>
                  ) : null}
                </td>
                <td className="py-1 pr-3 text-right tabular-nums">{gbp(inv.total)}</td>
                <td className="py-1 pr-3 text-right tabular-nums">{gbp(inv.paid)}</td>
                <td className="py-1 pr-3 text-right tabular-nums">{gbp(inv.credited)}</td>
                <td className="py-1 pr-3 text-right tabular-nums">{gbp(inv.outstanding)}</td>
                <td className="py-1 pr-3">
                  <Badge variant={inv.status === 'PAID' ? 'success' : inv.status === 'VOID' ? 'destructive' : inv.status === 'PART_PAID' ? 'warning' : 'secondary'}>
                    {STATUS_LABEL[inv.status]}
                  </Badge>
                </td>
                <td className="py-1">
                  {canCorrect && inv.status !== 'VOID' ? (
                    <div className="flex flex-wrap gap-1">
                      <Button size="sm" variant="outline" onClick={() => start('credit', inv)} data-testid={`credit-${inv.invoiceNumber}`}>
                        Credit note
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => start('supplementary', inv)}>
                        Add charge
                      </Button>
                      {inv.canVoid ? (
                        <Button size="sm" variant="outline" onClick={() => start('void', inv)} data-testid={`void-${inv.invoiceNumber}`}>
                          Void
                        </Button>
                      ) : (
                        <span className="self-center text-[11px] text-muted-foreground" title={inv.voidRefusal ?? undefined}>
                          {inv.sent ? 'Sent: cannot be voided' : null}
                        </span>
                      )}
                      {inv.dispute && !inv.dispute.resolvedAt ? (
                        <Button size="sm" variant="ghost" onClick={() => start('resolve', inv)}>
                          Resolve dispute
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" onClick={() => start('dispute', inv)}>
                          Dispute
                        </Button>
                      )}
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={open !== null} onOpenChange={(o) => (!o ? setOpen(null) : undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{open ? ACTION_TITLE[open.action] : ''}</DialogTitle>
            <DialogDescription>
              {open ? `${open.invoice.invoiceNumber} · ${open.invoice.serviceUserName} · ${open.invoice.payerName} · ${gbp(open.invoice.outstanding)} outstanding` : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-3">
            {open?.action === 'void' ? (
              <p className="text-sm text-muted-foreground">The invoice is cancelled before it was sent. Its visits go to the next run.</p>
            ) : null}
            {open?.action === 'credit' ? (
              <>
                <div className="flex gap-3 text-sm">
                  <label className="flex items-center gap-1">
                    <input type="radio" checked={kind === 'FULL'} onChange={() => setKind('FULL')} /> Full (everything still owed)
                  </label>
                  <label className="flex items-center gap-1">
                    <input type="radio" checked={kind === 'PARTIAL'} onChange={() => setKind('PARTIAL')} /> Part
                  </label>
                </div>
                {kind === 'FULL' ? (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={rebill} onChange={(e) => setRebill(e.target.checked)} />
                    Send the visits to the next run to be billed again (after correcting their charge)
                  </label>
                ) : null}
                <p className="text-xs text-muted-foreground">Someone other than you approves the credit note in Finance › Approvals; it then gets its CN number.</p>
              </>
            ) : null}
            {amountNeeded ? (
              <label className="block text-sm">
                <span className="mb-1 block text-xs font-medium text-muted-foreground">Amount (£)</span>
                <Input type="number" min={0.01} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount" data-testid="correction-amount" />
              </label>
            ) : null}
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">
                {open?.action === 'supplementary' ? 'What is being charged' : open?.action === 'resolve' ? 'How it was resolved' : 'Reason'} (at least 5 characters)
              </span>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason" data-testid="correction-reason" />
            </label>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(null)}>
              Back
            </Button>
            <Button disabled={!valid || run.isPending} loading={run.isPending} onClick={() => run.mutate()} data-testid="correction-confirm">
              {open ? ACTION_TITLE[open.action] : ''}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
