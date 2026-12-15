import { Link } from '@tanstack/react-router'
import { AlertTriangle } from 'lucide-react'
import type { IncidentCqcOutcome } from '@/features/incidents/api/incidents.api'
import { formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'

/** One line for a toast: what CQC must be told after an incident was saved (I-1). */
export function incidentCqcSummary(outcome: IncidentCqcOutcome | null): string | null {
  if (!outcome) return null
  const drafted = outcome.drafted.map(d => `${d.label} (${d.referenceNumber})`)
  const suggested = outcome.suggested.map(s => s.label)
  if (drafted.length)
    return `A CQC notification draft was started: ${drafted.join(', ')}. Send it to CQC within 24 hours.`
  if (suggested.length) return `This needs a CQC notification: ${suggested.join(', ')}. Start it now from the incident.`
  return null
}

/**
 * I-1: after reporting a notifiable incident (death, serious injury, abuse, police), say plainly that
 * CQC must be told, with the draft started for it or a link to start one (Care policies › When an
 * incident needs a CQC notification).
 */
export function IncidentCqcNotice({ outcome, canOpen }: { outcome: IncidentCqcOutcome | null; canOpen: boolean }) {
  if (!outcome || (!outcome.drafted.length && !outcome.suggested.length)) return null
  return (
    <div
      role="alert"
      className="mt-4 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-left text-sm"
      data-testid="incident-cqc-notice"
    >
      <p className="flex items-center gap-1.5 font-semibold text-destructive">
        <AlertTriangle className="h-4 w-4" aria-hidden />
        This needs a CQC notification
      </p>
      <p className="mt-1 text-muted-foreground">
        The law requires CQC to be told without delay. Send it on the CQC portal, then record it here.
      </p>
      <ul className="mt-2 space-y-1">
        {outcome.drafted.map(d => (
          <li key={d.id} className="flex flex-wrap justify-between gap-x-3">
            <span className="text-foreground">
              {d.label} <span className="text-muted-foreground">({d.reason})</span>
            </span>
            {canOpen ? (
              <Link
                to="/governance/cqc-notifications/$notificationId"
                params={{ notificationId: d.id }}
                className="font-medium text-primary hover:underline"
              >
                Open draft {d.referenceNumber} · due {formatOrganisationDateTime(d.dueAt)}
              </Link>
            ) : (
              <span className="text-muted-foreground">
                Draft {d.referenceNumber} · due {formatOrganisationDateTime(d.dueAt)}
              </span>
            )}
          </li>
        ))}
        {outcome.suggested.map(s => (
          <li key={s.type} className="flex flex-wrap justify-between gap-x-3">
            <span className="text-foreground">
              {s.label} <span className="text-muted-foreground">({s.reason})</span>
            </span>
            {canOpen ? (
              <Link
                to="/governance/cqc-notifications"
                search={{ view: 'possible' }}
                className="font-medium text-primary hover:underline"
              >
                Start it now
              </Link>
            ) : (
              <span className="text-muted-foreground">Tell your manager</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
