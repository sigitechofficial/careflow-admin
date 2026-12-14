import { Link } from '@tanstack/react-router'
import { ChevronDown, ExternalLink, ShieldCheck, ShieldOff, UserX } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import {
  formatOrganisationDateTime,
  formatOrganisationIsoDate,
  formatOrganisationIsoDateLong,
} from '@/shared/lib/organisation-display-format.store'
import { operationalTodayIso } from '@/shared/lib/operational-day.util'
import { cn } from '@/shared/lib/utils'
import { useEmployeeIncidentSuspensions } from '@/features/incidents/hooks/useIncidents'
import type { EmployeeIncidentSuspension } from '@/features/incidents/types'

/** Whole days from a to b (YYYY-MM-DD, b − a). */
function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b.slice(0, 10)}T00:00:00Z`) - Date.parse(`${a.slice(0, 10)}T00:00:00Z`)) / 86_400_000)
}

/** Reason as a sentence, so text can follow it ("… under investigation. Until then …"). */
function sentence(text: string): string {
  const t = text.trim()
  return /[.!?]$/.test(t) ? t : `${t}.`
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

const EFFECTS_NOW = ['Inactive', 'Care app off', 'Can’t get visits']

function EffectChips({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((t) => (
        <span key={t} className="rounded-full bg-background/80 px-2 py-0.5 text-xs text-foreground">
          {t}
        </span>
      ))}
    </div>
  )
}

function IncidentLink({ s, label }: { s: EmployeeIncidentSuspension; label: string }) {
  return (
    <Button variant="outline" size="sm" asChild>
      <Link to="/incidents/$incidentId" params={{ incidentId: s.incidentId }}>
        {label}
        <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden />
      </Link>
    </Button>
  )
}

/** The open (active or scheduled) suspension, with what it means for the carer today. */
function CurrentStatusCard({ s, today }: { s: EmployeeIncidentSuspension; today: string }) {
  const scheduled = s.status === 'SCHEDULED'
  const tone = scheduled
    ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
    : 'border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200'
  const total = daysBetween(s.suspendFrom, s.suspendTo) + 1
  let title: string
  let right: string
  let body: string
  if (scheduled) {
    const inDays = daysBetween(today, s.suspendFrom)
    title = `Suspension starts ${formatOrganisationIsoDateLong(s.suspendFrom)}`
    right = `in ${plural(inDays, 'day')} · until ${formatOrganisationIsoDate(s.suspendTo)}`
    body = `${sentence(s.reason)} Until then the carer works as normal.`
  } else if (s.continuedAt) {
    title = 'Currently suspended'
    right = `continues after the incident · review ${formatOrganisationIsoDate(s.suspendTo)}`
    body = s.continueReason ? `${s.continueReason} (decided at Outcome & close)` : s.reason
  } else if (s.reviewDue) {
    const passed = daysBetween(s.suspendTo, today)
    title = 'Currently suspended · review due'
    right = `end date ${formatOrganisationIsoDate(s.suspendTo)} passed ${plural(passed, 'day')} ago`
    body = `${sentence(s.reason)} The suspension doesn’t end by itself — lift it or extend it.`
  } else {
    const day = Math.min(total, daysBetween(s.suspendFrom, today) + 1)
    title = 'Currently suspended'
    right = `Day ${day} of ${total} · ends ${formatOrganisationIsoDate(s.suspendTo)}`
    body = s.reason
  }
  return (
    <section className={cn('space-y-2 rounded-xl border p-4', tone)} data-testid="suspension-current">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="flex items-center gap-2 text-base font-semibold">
          <UserX className="h-4 w-4" aria-hidden />
          {title}
        </h4>
        <span className="text-sm tabular-nums">{right}</span>
      </div>
      <p className="whitespace-pre-wrap text-sm text-foreground">{body}</p>
      <EffectChips items={scheduled ? EFFECTS_NOW.map((e, i) => (i === 0 ? `From ${formatOrganisationIsoDate(s.suspendFrom)}: ${e}` : e)) : EFFECTS_NOW} />
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-xs text-muted-foreground">
          {s.incidentReference} · suspended {formatOrganisationDateTime(s.suspendedAt)}
          {s.suspendedByName ? ` by ${s.suspendedByName}` : ''}
        </span>
        <IncidentLink
          s={s}
          label={scheduled ? 'Open incident to cancel or change' : s.continuedAt ? 'Open incident' : 'Open incident to lift or extend'}
        />
      </div>
    </section>
  )
}

/** Lifted suspensions: one short row each; tap for the full reason and who lifted it. */
function HistoryTable({ rows }: { rows: EmployeeIncidentSuspension[] }) {
  return (
    <section className="space-y-2" data-testid="suspension-history">
      <div className="flex items-baseline justify-between gap-2">
        <h4 className="text-sm font-semibold text-foreground">History</h4>
        <span className="text-xs text-muted-foreground">{plural(rows.length, 'past suspension')}</span>
      </div>
      <div className="overflow-hidden rounded-lg border border-border">
        <div className="hidden grid-cols-[1.3fr_0.7fr_1.6fr_auto] gap-3 bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground sm:grid">
          <span>Dates</span>
          <span>Incident</span>
          <span>How it ended</span>
          <span className="sr-only">Details</span>
        </div>
        {rows.map((s) => {
          const liftedDay = s.liftedAt ? s.liftedAt.slice(0, 10) : null
          // A scheduled suspension cancelled before its start date never ran.
          const neverStarted = Boolean(liftedDay && liftedDay < s.suspendFrom.slice(0, 10))
          const days = daysBetween(s.suspendFrom, liftedDay ?? s.suspendTo) + 1
          return (
            <details key={s.id} className="group border-t border-border first:border-t-0 sm:[&:nth-child(2)]:border-t-0">
              <summary className="grid cursor-pointer list-none grid-cols-1 gap-1 px-3 py-2 text-sm hover:bg-muted/30 sm:grid-cols-[17rem_9.5rem_minmax(0,1fr)_1rem] sm:gap-3 [&::-webkit-details-marker]:hidden">
                <span className="whitespace-nowrap tabular-nums text-foreground">
                  {formatOrganisationIsoDate(s.suspendFrom)} → {formatOrganisationIsoDate(s.suspendTo)}
                  <span className="text-muted-foreground">
                    {' · '}
                    {neverStarted ? 'not started' : plural(Math.max(1, days), 'day')}
                  </span>
                </span>
                <span className="whitespace-nowrap text-primary">{s.incidentReference}</span>
                <span className="min-w-0 truncate text-muted-foreground">
                  {neverStarted ? 'Cancelled before start' : 'Lifted'}{' '}
                  {s.liftedAt ? formatOrganisationDateTime(s.liftedAt) : ''}
                  {s.liftReason ? ` · ${s.liftReason}` : ''}
                </span>
                <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <dl className="space-y-1 bg-muted/20 px-3 pb-3 pt-1 text-xs text-muted-foreground">
                <div>
                  <dt className="inline font-medium text-foreground">Reason: </dt>
                  <dd className="inline whitespace-pre-wrap">{s.reason}</dd>
                </div>
                <div>
                  Suspended {formatOrganisationDateTime(s.suspendedAt)}
                  {s.suspendedByName ? ` by ${s.suspendedByName}` : ''}
                </div>
                {s.continuedAt ? (
                  <div>
                    Continued {formatOrganisationDateTime(s.continuedAt)}
                    {s.continuedByName ? ` by ${s.continuedByName}` : ''}: {s.continueReason}
                  </div>
                ) : null}
                {s.liftedAt ? (
                  <div>
                    Lifted {formatOrganisationDateTime(s.liftedAt)}
                    {s.liftedByName ? ` by ${s.liftedByName}` : ''}: {s.liftReason}
                  </div>
                ) : null}
                <div>
                  <Link to="/incidents/$incidentId" params={{ incidentId: s.incidentId }} className="text-primary hover:underline">
                    Open {s.incidentReference}
                  </Link>
                </div>
              </dl>
            </details>
          )
        })}
      </div>
    </section>
  )
}

/**
 * Employee record → Suspensions (2 Dec 2026 redesign): the current status first (suspended now,
 * starting later, or not suspended), then a short history of lifted suspensions. Suspensions are
 * made and changed on the incident; only incidents the viewer may see are listed.
 */
export function EmployeeEditSuspensionsPanel({ employeeId }: { employeeId: string }) {
  const { data, isLoading, isError } = useEmployeeIncidentSuspensions(employeeId)
  const today = operationalTodayIso()

  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading suspensions" data-testid="suspension-loading">
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
        <div className="h-3 w-40 animate-pulse rounded bg-muted" />
        <div className="h-3 w-72 animate-pulse rounded bg-muted" />
      </div>
    )
  }
  if (isError) {
    return (
      <div className="rounded-xl border border-dashed border-border px-6 py-8 text-center" data-testid="suspension-no-access">
        <ShieldOff className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden />
        <p className="mt-2 text-sm font-medium text-foreground">You can’t see suspensions</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Suspensions come from incidents, and your role can’t view incidents. Ask a manager if you need this.
        </p>
      </div>
    )
  }

  const rows = data ?? []
  const open = rows.filter((s) => s.status !== 'LIFTED')
  const past = rows.filter((s) => s.status === 'LIFTED')
  const lastLifted = past
    .map((s) => s.liftedAt)
    .filter((x): x is string => Boolean(x))
    .sort()
    .at(-1)

  return (
    <div className="space-y-4" data-testid="employee-suspensions">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Suspensions</h3>
        <p className="text-xs text-muted-foreground">
          Interim suspensions from incidents. They’re added, lifted and extended on the incident.
        </p>
      </div>

      {open.length > 0 ? (
        open.map((s) => <CurrentStatusCard key={s.id} s={s} today={today} />)
      ) : (
        <div
          className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
          data-testid="suspension-not-suspended"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden />
          <span className="font-semibold">Not suspended</span>
          <span>
            {lastLifted
              ? `· last suspension lifted ${formatOrganisationDateTime(lastLifted)}`
              : '· no suspensions on record'}
          </span>
        </div>
      )}

      {past.length > 0 ? (
        <HistoryTable rows={past} />
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-6 py-8 text-center" data-testid="suspension-empty">
          <p className="text-sm font-medium text-foreground">No suspension history</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Suspensions are added from an incident, on the Investigate step. They show here with who, when and why.
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No past suspensions.</p>
      )}
    </div>
  )
}
