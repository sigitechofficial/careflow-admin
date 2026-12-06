import { History } from 'lucide-react'
import { useChargeCardVersions } from '@/features/billing/hooks/useChargeCards'
import { ApprovalStatusPanel } from '@/features/approvals/ApprovalStatusPanel'

function gbp(v: string | number) {
  return `£${Number(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/**
 * RP-07: a charge card's rate versions (newest first): from when each applies, its rates, and a rate
 * change waiting for someone else's approval. Earlier versions keep pricing visits dated before the
 * next version starts.
 */
export function ChargeCardVersionHistory({ cardId }: { cardId: string }) {
  const q = useChargeCardVersions(cardId)
  const data = q.data
  if (!data) return null
  return (
    <section className="space-y-3" data-testid="charge-card-version-history">
      {data.pending || data.approvals.length ? <ApprovalStatusPanel pending={data.pending} history={data.approvals} /> : null}
      {data.versions.length ? (
        <div className="rounded-lg border bg-card p-4">
          <div className="mb-2 flex items-center gap-2">
            <History className="h-4 w-4 text-muted-foreground" aria-hidden />
            <h3 className="text-sm font-semibold">Rate history</h3>
          </div>
          <ul className="space-y-2 text-sm">
            {data.versions.map((v, i) => (
              <li key={v.id} className="rounded-md border p-2" data-testid={`charge-card-version-${v.version}`}>
                <p className="font-medium">
                  Version {v.version} · from {v.effectiveFrom}
                  {i === 0 ? ' (latest)' : ''}
                </p>
                {v.changeNote ? <p className="text-xs text-muted-foreground">{v.changeNote}</p> : null}
                <p className="text-xs text-muted-foreground">
                  {v.rules.map((r) => `${r.label ?? r.dayType} ${gbp(r.amount)}${r.rateType === 'HOURLY' ? '/h' : ''}`).join(' · ') || 'No rates'}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}
