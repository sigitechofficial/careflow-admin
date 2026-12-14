import { ScrollText } from 'lucide-react'
import { useServiceUserStatement } from '@/features/billing/hooks/usePayments'
import { Badge } from '@/shared/ui/badge'

const STATUS_LABEL = { OPEN: 'Open', PART_PAID: 'Part paid', PAID: 'Paid', VOID: 'Void' } as const

/**
 * RP-34: statement of account for a person — each payer's invoice (council and client have their own
 * numbers), what was paid against it, credits, what is still owed, and the balance overall.
 */
export function StatementOfAccountCard({ serviceUserId }: { serviceUserId: string }) {
  const q = useServiceUserStatement(serviceUserId)
  if (q.isError || !q.data || q.data.invoices.length === 0) return null
  const s = q.data
  return (
    <section className="rounded-lg border bg-card p-4" data-testid="statement-of-account">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ScrollText className="h-4 w-4 text-muted-foreground" aria-hidden />
          <h3 className="text-sm font-semibold">Statement of account</h3>
        </div>
        <p className="text-sm">
          Outstanding: <span className="font-semibold tabular-nums" data-testid="statement-balance">{s.balance}</span>
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-1 pr-3">Invoice</th>
              <th className="py-1 pr-3">Payer</th>
              <th className="py-1 pr-3">Period</th>
              <th className="py-1 pr-3 text-right">Total</th>
              <th className="py-1 pr-3 text-right">Paid</th>
              <th className="py-1 pr-3 text-right">Credited</th>
              <th className="py-1 pr-3 text-right">Outstanding</th>
              <th className="py-1">Status</th>
            </tr>
          </thead>
          <tbody>
            {s.invoices.map((inv) => (
              <tr key={inv.invoiceDocumentId} className="border-t align-top" data-testid={`statement-row-${inv.invoiceNumber}`}>
                <td className="py-1 pr-3 font-mono text-xs">
                  {inv.invoiceNumber}
                  {inv.issuedAsNumber && inv.issuedAsNumber !== inv.invoiceNumber ? (
                    <div className="text-[11px] text-muted-foreground">issued as {inv.issuedAsNumber}</div>
                  ) : null}
                </td>
                <td className="py-1 pr-3">{inv.payerName}</td>
                <td className="py-1 pr-3">{inv.period}</td>
                <td className="py-1 pr-3 text-right tabular-nums">{inv.total}</td>
                <td className="py-1 pr-3 text-right tabular-nums">{inv.paid}</td>
                <td className="py-1 pr-3 text-right tabular-nums">{inv.credited}</td>
                <td className="py-1 pr-3 text-right tabular-nums">{inv.outstanding}</td>
                <td className="py-1">
                  <Badge variant={inv.status === 'PAID' ? 'success' : inv.status === 'PART_PAID' ? 'warning' : 'secondary'}>
                    {STATUS_LABEL[inv.status]}
                  </Badge>
                  {inv.payments.length ? (
                    <div className="mt-1 text-[11px] text-muted-foreground">
                      {inv.payments.map((p) => `${p.reference} ${p.amount}${p.reversed ? ' (reversed)' : ''}`).join(' · ')}
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
