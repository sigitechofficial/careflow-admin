import * as React from 'react'
import { Loader2, Mail } from 'lucide-react'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Button } from '@/shared/ui/button'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { useOrganisationDisplayFormat } from '@/shared/context/organisation-display-format.context'
import { dayKeyFromInstant } from '@/shared/lib/operational-day.util'
import type { InvoiceRunEmailRecipient } from '@/features/billing/types/invoice-run-email.types'
import {
  useEmailInvoiceRun,
  useInvoiceRunEmailRecipients,
} from '@/features/billing/hooks/useInvoiceRuns'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  runId: string | null
  period?: string
}

const keyOf = (r: Pick<InvoiceRunEmailRecipient, 'serviceUserId' | 'funderId'>) =>
  `${r.serviceUserId}|${r.funderId ?? 'direct'}`

/**
 * RP-26: email (or resend) a Locked or Sent run's invoices to its bill-to recipients. Every
 * recipient with an email address is ticked; untick to resend to some only. Each email is audited.
 */
export function EmailInvoiceRunDialog({ open, onOpenChange, runId, period }: Props) {
  const { formatDate, formatTime } = useOrganisationDisplayFormat()
  const emailMut = useEmailInvoiceRun()
  const query = useInvoiceRunEmailRecipients(runId, open)
  const data = open ? (query.data ?? null) : null
  const loading = query.isLoading
  const error = query.error ? (query.error instanceof Error ? query.error.message : 'Could not load recipients') : null
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [markSent, setMarkSent] = React.useState(true)

  // Every recipient with an email address is ticked when the dialog opens.
  React.useEffect(() => {
    if (!open || !query.data) return
    setSelected(new Set(query.data.recipients.filter((r) => r.toEmail).map(keyOf)))
    setMarkSent(query.data.canMarkSent)
  }, [open, query.data])

  const sendable = (data?.recipients ?? []).filter((r) => r.toEmail)
  const chosen = sendable.filter((r) => selected.has(keyOf(r)))
  const allChosen = sendable.length > 0 && chosen.length === sendable.length

  const when = (iso: string) => {
    const day = dayKeyFromInstant(iso)
    return day ? `${formatDate(day)} ${formatTime(iso)}` : '—'
  }

  const toggle = (r: InvoiceRunEmailRecipient) =>
    setSelected((prev) => {
      const next = new Set(prev)
      const k = keyOf(r)
      if (next.has(k)) next.delete(k)
      else next.add(k)
      return next
    })

  const handleSend = async () => {
    if (!runId || !chosen.length) return
    try {
      const res = await emailMut.mutateAsync({
        runId,
        recipients: allChosen
          ? undefined
          : chosen.map((r) => ({ serviceUserId: r.serviceUserId, funderId: r.funderId ?? 'direct' })),
        markSent: data?.canMarkSent ? markSent : false,
      })
      if (res.failed > 0) {
        const first = res.results.find((r) => r.status === 'FAILED')
        toastApiError(new Error(`${res.failed} email${res.failed === 1 ? '' : 's'} failed${first?.message ? `: ${first.message}` : ''}`))
      } else {
        toastSuccess(`${res.sent} invoice email${res.sent === 1 ? '' : 's'} sent${res.markedSent ? ' and the run recorded as sent' : ''}`)
      }
      onOpenChange(false)
    } catch (e) {
      toastApiError(e, 'Could not send invoice emails')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl" data-testid="email-invoice-run-dialog">
        <DialogHeader>
          <DialogTitle>Email invoices</DialogTitle>
          <DialogDescription>
            {period ? `${period} · ` : ''}Each invoice goes to the payer's billing contact. Every email is
            recorded in the audit trail.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          {loading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading recipients…
            </p>
          ) : error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : data && data.recipients.length === 0 ? (
            <p className="text-sm text-muted-foreground">This run has no invoices to send.</p>
          ) : data ? (
            <>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={allChosen}
                  onChange={() =>
                    setSelected(allChosen ? new Set() : new Set(sendable.map(keyOf)))
                  }
                />
                All recipients with an email ({sendable.length})
              </label>
              <div className="max-h-[50vh] overflow-y-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="w-8 px-2 py-2" />
                      <th className="px-2 py-2">Service user</th>
                      <th className="px-2 py-2">Payer</th>
                      <th className="px-2 py-2">Email</th>
                      <th className="px-2 py-2 text-right">Amount</th>
                      <th className="px-2 py-2">Last sent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recipients.map((r) => (
                      <tr key={keyOf(r)} className="border-t" data-testid="email-invoice-run-recipient">
                        <td className="px-2 py-2">
                          <input
                            type="checkbox"
                            disabled={!r.toEmail}
                            checked={selected.has(keyOf(r))}
                            onChange={() => toggle(r)}
                            aria-label={`Send to ${r.serviceUserName} – ${r.funderName}`}
                          />
                        </td>
                        <td className="px-2 py-2">{r.serviceUserName}</td>
                        <td className="px-2 py-2">{r.funderName}</td>
                        <td className="px-2 py-2">
                          {r.toEmail ?? (
                            <span className="text-xs text-muted-foreground">No billing contact email</span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">{r.subtotal}</td>
                        <td className="px-2 py-2 text-xs text-muted-foreground">
                          {r.lastSentAt ? `${when(r.lastSentAt)}${r.lastSentTo ? ` · ${r.lastSentTo}` : ''}` : 'Not sent'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {data.canMarkSent ? (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={markSent} onChange={(e) => setMarkSent(e.target.checked)} />
                  Record the run as sent once the emails have gone
                </label>
              ) : null}
            </>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={emailMut.isPending}>
            Cancel
          </Button>
          <Button
            leftIcon={emailMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
            disabled={!chosen.length || emailMut.isPending || loading}
            onClick={() => void handleSend()}
            data-testid="email-invoice-run-send"
          >
            {emailMut.isPending ? 'Sending…' : `Send ${chosen.length} email${chosen.length === 1 ? '' : 's'}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
