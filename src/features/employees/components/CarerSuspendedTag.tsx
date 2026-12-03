import { useCallback } from 'react'
import { Link } from '@tanstack/react-router'
import { formatOrganisationIsoDate } from '@/shared/lib/organisation-display-format.store'
import { cn } from '@/shared/lib/utils'
import { useOpenCarerSuspensions } from '@/features/incidents/hooks/useIncidents'
import type { CarerSuspensionStatus } from '@/features/incidents/types'

/** Text and tone for one open suspension. */
export function carerSuspensionLabel(s: CarerSuspensionStatus, compact = false): { text: string; title: string; tone: 'red' | 'amber' } {
  if (s.status === 'SCHEDULED') {
    return {
      text: compact ? 'Suspension soon' : `Suspension from ${formatOrganisationIsoDate(s.suspendFrom)}`,
      title: `Suspended from ${formatOrganisationIsoDate(s.suspendFrom)} to ${formatOrganisationIsoDate(s.suspendTo)} (${s.incidentReference}). Works as normal until then.`,
      tone: 'amber',
    }
  }
  return {
    text: compact ? 'Suspended' : s.reviewDue ? 'Suspended · review due' : `Suspended · until ${formatOrganisationIsoDate(s.suspendTo)}`,
    title: s.reviewDue
      ? `Suspended (${s.incidentReference}). End date ${formatOrganisationIsoDate(s.suspendTo)} has passed — lift or extend it on the incident. Can’t be given visits.`
      : `Suspended until ${formatOrganisationIsoDate(s.suspendTo)} (${s.incidentReference}). Can’t be given visits; Care app is off.`,
    tone: 'red',
  }
}

const TONE = {
  red: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300',
  amber: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300',
}

/** The carer's open suspension, if any (shared, cached list). */
export function useCarerSuspension(employeeId: string | null | undefined): CarerSuspensionStatus | null {
  const { data } = useOpenCarerSuspensions()
  return (employeeId && data?.get(employeeId)) || null
}

/**
 * For text-only lists (dropdown options), where a tag can't be drawn: returns " · Suspended" or
 * " · Suspension soon" to put after the carer's name, or "" when there is no open suspension.
 */
export function useCarerSuspensionSuffix(): (employeeId: string | null | undefined) => string {
  const { data } = useOpenCarerSuspensions()
  return useCallback(
    (employeeId: string | null | undefined) => {
      const s = employeeId ? data?.get(employeeId) : undefined
      return s ? ` · ${carerSuspensionLabel(s, true).text}` : ''
    },
    [data],
  )
}

/**
 * "Suspended" tag shown next to a carer's name everywhere in the admin (2 Dec 2026). Renders nothing
 * when the carer has no open suspension, or the viewer can't see suspensions. `compact` keeps it short
 * for tight spots (rota rows, chips); the full dates are in the hover text. `link` opens the carer's
 * Suspensions tab.
 */
export function CarerSuspendedTag({
  employeeId,
  compact = false,
  link = false,
  who,
  className,
}: {
  employeeId: string | null | undefined
  compact?: boolean
  link?: boolean
  /** Carer's name, shown in the tag where several carers share one cell (e.g. double-up visits). */
  who?: string
  className?: string
}) {
  const s = useCarerSuspension(employeeId)
  if (!s || !employeeId) return null
  const label = carerSuspensionLabel(s, compact)
  const text = who ? `${who}: ${label.text}` : label.text
  const { title, tone } = label
  const cls = cn(
    'inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-1.5 py-px text-[11px] font-medium leading-4',
    TONE[tone],
    className,
  )
  if (link) {
    return (
      <Link
        to="/employee/$employeeId/edit"
        params={{ employeeId }}
        search={{ tab: 'suspensions' }}
        className={cn(cls, 'hover:underline')}
        title={title}
        data-testid="carer-suspended-tag"
        onClick={(e) => e.stopPropagation()}
      >
        {text}
      </Link>
    )
  }
  return (
    <span className={cls} title={title} data-testid="carer-suspended-tag">
      {text}
    </span>
  )
}

/** One-line banner at the top of the carer's record while they are (or are about to be) suspended. */
export function CarerSuspendedBanner({ employeeId }: { employeeId: string | null | undefined }) {
  const s = useCarerSuspension(employeeId)
  if (!s || !employeeId) return null
  const scheduled = s.status === 'SCHEDULED'
  return (
    <div
      className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border px-3 py-2 text-sm', TONE[scheduled ? 'amber' : 'red'])}
      role="status"
      data-testid="carer-suspended-banner"
    >
      <span className="font-semibold">
        {scheduled
          ? `Suspension starts ${formatOrganisationIsoDate(s.suspendFrom)}`
          : s.reviewDue
            ? 'Suspended · review due'
            : `Suspended until ${formatOrganisationIsoDate(s.suspendTo)}`}
      </span>
      <span>
        {scheduled
          ? '— works as normal until then; from that day inactive, Care app off, can’t get visits.'
          : '— inactive, Care app off, can’t be given visits.'}
      </span>
      <Link
        to="/employee/$employeeId/edit"
        params={{ employeeId }}
        search={{ tab: 'suspensions' }}
        className="font-medium underline underline-offset-2"
      >
        View suspension
      </Link>
    </div>
  )
}

/**
 * Tags for a cell that lists several carers as one joined string (e.g. a rota "Carers" column).
 * Shows a tag only for those suspended; with more than one carer each tag names who it is.
 */
export function CarerSuspendedTags({
  carers,
  className,
}: {
  carers: Array<{ employeeId: string | null | undefined; name?: string | null }>
  className?: string
}) {
  const many = carers.length > 1
  return (
    <>
      {carers.map((c, i) =>
        c.employeeId ? (
          <CarerSuspendedTag
            key={`${c.employeeId}-${i}`}
            employeeId={c.employeeId}
            compact
            who={many && c.name ? c.name.trim().split(/\s+/)[0] : undefined}
            className={cn('ml-1.5 align-middle', className)}
          />
        ) : null,
      )}
    </>
  )
}
