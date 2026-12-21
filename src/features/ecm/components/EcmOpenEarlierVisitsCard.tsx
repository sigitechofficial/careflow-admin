import * as React from 'react'
import { useNavigate } from '@tanstack/react-router'
import { DoorOpen } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import type { EcmLiveVisitRow } from '@/features/ecm/types/ecm.types'
import {
  dayKeyFromInstant,
  formatOpsCalendarDate,
  formatOpsClockTime,
} from '@/shared/lib/operational-day.util'

const SHOWN_AT_FIRST = 5

/**
 * Visits a carer clocked in to on an earlier day and never clocked out of. Always shown on live
 * monitoring, whatever period is chosen, until each clock-out is recorded.
 */
export function EcmOpenEarlierVisitsCard({
  open,
  onOpenVisit,
}: {
  open: { total: number; visits: EcmLiveVisitRow[] } | undefined
  onOpenVisit: (jobId: string) => void
}) {
  const navigate = useNavigate()
  const [showAll, setShowAll] = React.useState(false)
  if (!open?.total) return null
  const { total, visits } = open
  const shown = showAll ? visits : visits.slice(0, SHOWN_AT_FIRST)

  return (
    <section
      className="overflow-hidden rounded-xl border border-destructive/50 bg-card shadow-sm"
      aria-label="Visits still open from earlier days"
      data-testid="ecm-open-earlier-visits"
    >
      <header className="flex items-start gap-2 bg-destructive/10 px-4 py-3 text-destructive">
        <DoorOpen className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
        <div>
          <h3 className="text-sm font-semibold">
            {total === 1
              ? '1 visit still open from an earlier day'
              : `${total} visits still open from earlier days`}
          </h3>
          <p className="text-xs">
            The carer clocked in but has not clocked out. Record the finish time on each visit. They
            stay here until you do, whichever period is chosen.
          </p>
        </div>
      </header>
      <ul className="divide-y divide-border">
        {shown.map((v) => (
          <li
            key={v.scheduledJobId}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
          >
            <div className="min-w-0 text-sm">
              <p className="font-medium text-foreground">
                {v.serviceUserName} · {v.slotLabel ?? v.jobName}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatOpsCalendarDate(v.plannedStartDateTime)}, planned{' '}
                {formatOpsClockTime(v.plannedStartDateTime)} to{' '}
                {formatOpsClockTime(v.plannedEndDateTime)} · clocked in{' '}
                {formatOpsClockTime(v.actualCheckInAt)}
                {v.carers?.length ? ` · ${v.carers.map((c) => c.name).join(', ')}` : ' · No carer'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  void navigate({
                    to: '/scheduling/schedule-jobs',
                    search: {
                      date: dayKeyFromInstant(v.plannedStartDateTime) || undefined,
                      visitAction: 'complete',
                      actionJobId: v.scheduledJobId,
                    },
                  })
                }
              >
                Record clock-out
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onOpenVisit(v.scheduledJobId)}
              >
                View visit
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {visits.length > SHOWN_AT_FIRST ? (
        <div className="border-t border-border px-4 py-2">
          <Button type="button" size="sm" variant="ghost" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Show fewer' : `Show all ${visits.length}`}
          </Button>
          {total > visits.length ? (
            <span className="ml-2 text-xs text-muted-foreground">
              The oldest {visits.length} of {total} are listed.
            </span>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
