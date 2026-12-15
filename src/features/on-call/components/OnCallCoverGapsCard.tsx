import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useOnCallCoverGaps } from '@/features/on-call/hooks/useOnCall'
import type { OnCallCoverGaps } from '@/features/on-call/api'
import { formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'
import { figureStatus } from '@/shared/lib/figure-status'

export function coverGapLine(gap: OnCallCoverGaps['gaps'][number]): string {
  return `${formatOrganisationDateTime(gap.from)} to ${formatOrganisationDateTime(gap.to)}`
}

/**
 * OC-1: out-of-office hours in the coming days with no first-line on-call cover (Care policies ›
 * On-call cover). Nothing is shown until the answer arrives (GEN-2), or when the warning is off.
 */
export function OnCallCoverGapsCard({ onAddShift }: { onAddShift?: () => void }) {
  const query = useOnCallCoverGaps()
  if (figureStatus(query) !== 'ready' || !query.data || query.data.daysAhead == null) return null
  const { gaps, daysAhead } = query.data
  if (!gaps.length) {
    return (
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground" data-testid="on-call-cover-ok">
        <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />
        Every out-of-hours period in the next {daysAhead} days has first-line on-call cover.
      </p>
    )
  }
  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3"
      data-testid="on-call-cover-gaps"
    >
      <p className="flex items-center gap-1.5 text-sm font-semibold text-destructive">
        <AlertTriangle className="h-4 w-4" aria-hidden />
        No on-call cover for {gaps.length} out-of-hours period{gaps.length === 1 ? '' : 's'} in the next {daysAhead} days
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        A carer's SOS in these times would reach nobody on call. Add first-line shifts to cover them.
      </p>
      <ul className="mt-2 space-y-1 text-sm">
        {gaps.slice(0, 12).map(g => (
          <li key={`${g.locationId}-${g.from}`} className="flex flex-wrap justify-between gap-x-3">
            <span className="font-medium text-foreground">{g.locationName}</span>
            <span className="tabular-nums text-muted-foreground">{coverGapLine(g)}</span>
          </li>
        ))}
      </ul>
      {gaps.length > 12 ? <p className="mt-1 text-xs text-muted-foreground">and {gaps.length - 12} more.</p> : null}
      {onAddShift ? (
        <button
          type="button"
          onClick={onAddShift}
          className="mt-2 text-sm font-medium text-primary hover:underline"
        >
          Add an on-call shift
        </button>
      ) : null}
    </div>
  )
}
