import { Link } from '@tanstack/react-router'
import { ArrowRight, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { useAuthStore } from '@/features/auth/store'
import { useMissedVisitDecision } from '@/features/safeguarding/hooks/useSafeguarding'
import { fmtDateTime } from '@/features/safeguarding/safeguarding-labels'
import { StatusBadge } from '@/features/safeguarding/components/SafeguardingListUi'

/**
 * On a visit page: the safeguarding decision made on this visit (concern raised, with a link to the
 * case, or "no concern" with its reason). Shown only to people who can see safeguarding.
 */
export function VisitSafeguardingBanner({ scheduledJobId }: { scheduledJobId: string }) {
  const can = useAuthStore(s => s.can)
  const allowed = can('safeguarding.read') || can('safeguarding.manage')
  const { data } = useMissedVisitDecision(scheduledJobId, allowed)
  if (!allowed || !data) return null

  const who = [data.decidedByName, data.decidedAt ? fmtDateTime(data.decidedAt) : null].filter(Boolean).join(' · ')

  if (data.decision === 'RAISED') {
    return (
      <section
        className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-rose-900 dark:bg-rose-950/30"
        data-testid="visit-safeguarding-banner"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
              Safeguarding concern raised
              {data.referenceNumber && <span className="font-mono">{data.referenceNumber}</span>}
              {data.caseStatus && <StatusBadge status={data.caseStatus} />}
            </p>
            <p className="text-xs text-muted-foreground">
              Raised from this missed visit{who ? ` · ${who}` : ''}
            </p>
          </div>
        </div>
        {data.caseId ? (
          <Button asChild size="sm" variant="outline" className="shrink-0">
            <Link to="/safeguarding/$caseId" params={{ caseId: data.caseId }}>
              Open case <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">The case has been removed.</span>
        )}
      </section>
    )
  }

  return (
    <section
      className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-4"
      data-testid="visit-safeguarding-banner"
    >
      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">Reviewed for safeguarding: no concern needed</p>
        {data.note && <p className="mt-0.5 text-sm text-foreground">{data.note}</p>}
        {who && <p className="mt-0.5 text-xs text-muted-foreground">{who}</p>}
      </div>
    </section>
  )
}
