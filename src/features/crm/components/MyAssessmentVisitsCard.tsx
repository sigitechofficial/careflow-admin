import { Link } from '@tanstack/react-router'
import { CalendarClock } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import { useMyAssessmentVisits } from '@/features/crm/hooks/useCrm'
import { useOrganisationDisplayFormat } from '@/shared/context/organisation-display-format.context'

/**
 * B2: the enquiry assessment visits I am the assessor for, on My tasks. Read live from the enquiries,
 * so a rebooked or cancelled visit is never out of date. A visit whose time has passed stays until
 * "Record what happened" is done.
 */
export function MyAssessmentVisitsCard() {
  const canRead = useAuthStore((s) => s.can('crm.read') || s.can('crm.manage'))
  const { data = [], isError } = useMyAssessmentVisits(canRead)
  const { formatDate, formatTime } = useOrganisationDisplayFormat()
  if (!canRead || (!data.length && !isError)) return null
  return (
    <section
      className="overflow-hidden rounded-xl border border-border bg-card shadow-sm"
      data-testid="my-assessment-visits"
      aria-label="My assessment visits"
    >
      <h2 className="flex items-center gap-2 border-b border-border px-4 py-2.5 text-sm font-semibold">
        <CalendarClock className="h-4 w-4 text-muted-foreground" aria-hidden />
        My assessment visits
        <span className="rounded-full bg-muted px-1.5 text-[11px] font-semibold leading-5 text-muted-foreground">
          {data.length}
        </span>
      </h2>
      {isError ? (
        <p className="px-4 py-3 text-sm text-destructive">Could not load your assessment visits.</p>
      ) : (
        <ul className="divide-y divide-border">
          {data.map((v) => (
            <li key={v.enquiryId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
              <div className="min-w-0">
                <Link
                  to="/crm/$enquiryId"
                  params={{ enquiryId: v.enquiryId }}
                  className="font-medium text-primary hover:underline"
                >
                  {v.name}
                </Link>
                <span className="text-muted-foreground"> · {v.referenceNumber}</span>
                {v.location || v.postcode ? (
                  <p className="truncate text-xs text-muted-foreground">{v.location || v.postcode}</p>
                ) : null}
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <span>
                  {formatDate(v.assessmentAt)} {formatTime(v.assessmentAt)}
                </span>
                {v.needsOutcome ? (
                  <span className="rounded-full bg-amber-100 px-2 text-[11px] font-semibold leading-5 text-amber-900">
                    Record what happened
                  </span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
