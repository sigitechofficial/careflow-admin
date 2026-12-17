import { Link } from '@tanstack/react-router'
import { ArrowRight, CalendarClock, CalendarX, ClipboardList, MapPin, Users } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { formatOrganisationDate, formatOrganisationTime } from '@/shared/lib/organisation-display-format.store'
import { SectionCard } from '@/features/safeguarding/components/SafeguardingSections'
import type { MissedVisitForReview } from '@/features/safeguarding/types/safeguarding.types'

function Item({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 gap-2.5">
      <span className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
        <dd className="mt-0.5 break-words text-sm text-foreground">{children}</dd>
      </div>
    </div>
  )
}

const SOURCE_LABEL: Record<MissedVisitForReview['source'], string> = {
  MARKED_MISSED: 'Marked missed',
  ECM_CONFIRMED: 'Confirmed missed (ECM)',
  NOT_ALLOCATED: 'No carer allocated – visit not covered',
  NOT_CHECKED_IN: 'Time passed – no check-in',
}

/** The visit a safeguarding case was raised from, with a link back to it. */
export function SourceVisitCard({ visit }: { visit: MissedVisitForReview }) {
  const time = visit.scheduledEnd
    ? `${formatOrganisationTime(visit.scheduledStart)} – ${formatOrganisationTime(visit.scheduledEnd)}`
    : formatOrganisationTime(visit.scheduledStart)

  return (
    <SectionCard
      title="Raised from missed visit"
      icon={CalendarX}
      tone="rose"
      section="source-visit"
      testId="safeguarding-source-visit"
      action={
        <Button asChild size="sm" variant="outline">
          <Link to="/scheduling/visits/$jobId" params={{ jobId: visit.scheduledJobId }}>
            View visit <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
      }
    >
      <dl className="grid gap-5 sm:grid-cols-2">
        <Item icon={<CalendarClock className="h-4 w-4" />} label="When">
          {formatOrganisationDate(visit.scheduledStart)} · {time}
          {visit.durationMinutes ? <span className="text-muted-foreground"> ({visit.durationMinutes} min)</span> : null}
        </Item>
        <Item icon={<ClipboardList className="h-4 w-4" />} label="Visit">
          {visit.visitName ?? '—'}
        </Item>
        <Item icon={<Users className="h-4 w-4" />} label={visit.carers.length > 1 ? 'Carers' : 'Carer'}>
          {visit.carers.length === 0 ? (
            <span className="text-amber-700 dark:text-amber-400">Not allocated</span>
          ) : (
            visit.carers.map(c => c.name + (c.isLead && visit.carers.length > 1 ? ' (lead)' : '')).join(', ')
          )}
        </Item>
        <Item icon={<MapPin className="h-4 w-4" />} label="Address">
          {visit.address ?? '—'}
        </Item>
      </dl>
      <div className="mt-5 rounded-xl bg-rose-50 p-4 text-sm dark:bg-rose-950/30">
        <p className="text-xs font-medium uppercase tracking-wide text-rose-700 dark:text-rose-400">
          {SOURCE_LABEL[visit.source]}
        </p>
        <p className="mt-1 text-foreground">
          {visit.reason ?? (visit.source === 'NOT_ALLOCATED'
            ? 'No carer allocated – visit not covered'
            : visit.source === 'NOT_CHECKED_IN'
              ? 'Visit time passed with no check-in'
              : 'No reason recorded')}
          {visit.reasonNotes ? <span className="text-muted-foreground"> — {visit.reasonNotes}</span> : null}
        </p>
      </div>
    </SectionCard>
  )
}
