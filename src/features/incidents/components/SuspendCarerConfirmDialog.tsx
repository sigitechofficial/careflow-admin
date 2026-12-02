import * as React from 'react'
import { AlertTriangle, Smartphone, UserX } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import {
  formatOrganisationDate,
  formatOrganisationIsoDateLong,
  formatOrganisationTime,
} from '@/shared/lib/organisation-display-format.store'
import { useIncidentSuspensionPreview } from '@/features/incidents/hooks/useIncidents'
import type { IncidentSuspensionPreviewVisit } from '@/features/incidents/types'

/** Visits shown before "See all visits". */
const FIRST_VISITS = 4

export type SuspendConfirmInput = {
  employeeId: string
  name: string
  suspendFrom: string
  suspendTo: string
}

function VisitRow({ v }: { v: IncidentSuspensionPreviewVisit }) {
  const time = v.end
    ? `${formatOrganisationTime(v.start)}–${formatOrganisationTime(v.end)}`
    : formatOrganisationTime(v.start)
  return (
    <li className="flex items-start justify-between gap-3 px-3 py-2 text-sm" data-testid="suspend-confirm-visit">
      <span className="min-w-0">
        <span className="text-foreground">
          {formatOrganisationDate(v.start)} · {time}
        </span>
        {(v.afterSuspension || v.doubleUp) && (
          <span className="ml-1.5 inline-flex gap-1 align-middle">
            {v.afterSuspension && (
              <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">after suspension</span>
            )}
            {v.doubleUp && (
              <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">double-up</span>
            )}
          </span>
        )}
      </span>
      <span className="shrink-0 text-muted-foreground">{v.serviceUserName ?? v.jobName}</span>
    </li>
  )
}

/**
 * Suspend confirmation (2 Dec 2026): which visits suspending this carer unassigns (every not-yet-started
 * visit from the start date, not only the suspension period), and that the Care app is switched off.
 * Shows the first few visits; "See all visits" opens the full, scrolling list.
 */
export function SuspendCarerConfirmDialog({
  incidentId,
  input,
  onCancel,
  onConfirm,
}: {
  incidentId: string
  input: SuspendConfirmInput | null
  onCancel: () => void
  onConfirm: () => void
}) {
  const [showAll, setShowAll] = React.useState(false)
  const preview = useIncidentSuspensionPreview(
    incidentId,
    input ? { employeeId: input.employeeId, suspendFrom: input.suspendFrom, suspendTo: input.suspendTo } : null,
  )
  React.useEffect(() => {
    if (!input) setShowAll(false)
  }, [input])

  if (!input) return null
  const data = preview.data
  const visits = data?.visits ?? []
  const startsNow = data?.startsNow ?? true
  const startLabel = formatOrganisationIsoDateLong(input.suspendFrom)
  const shown = showAll ? visits : visits.slice(0, FIRST_VISITS)
  const more = visits.length - shown.length
  const count = visits.length
  const plural = count === 1 ? 'visit' : 'visits'

  return (
    <Dialog open onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-w-lg" data-testid="suspend-confirm-dialog">
        <DialogHeader>
          <DialogTitle>{startsNow ? `Suspend ${input.name}?` : `Schedule suspension for ${input.name}?`}</DialogTitle>
          <DialogDescription>
            {startLabel} → {formatOrganisationIsoDateLong(input.suspendTo)}
            {startsNow ? ' · starts today' : ''}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          {preview.isLoading ? (
            <p className="text-sm text-muted-foreground">Checking their upcoming visits…</p>
          ) : preview.isError ? (
            <p className="text-sm text-destructive dark:text-red-400">
              Couldn’t load their upcoming visits. You can still go ahead: every upcoming visit will be unassigned.
            </p>
          ) : count === 0 ? (
            <p className="text-sm text-muted-foreground">No upcoming visits to unassign.</p>
          ) : (
            <>
              <div className="flex gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  {startsNow
                    ? `${count} upcoming ${plural} will be unassigned`
                    : `On ${startLabel}, these ${count} ${plural} (as of today) will be unassigned`}{' '}
                  — all of them, including visits after the suspension ends. They’ll show as unassigned on the
                  rota.
                  {!startsNow && ' Visits added before then will be unassigned too.'}
                </p>
              </div>
              <ul
                className={
                  'divide-y divide-border rounded-md border border-border' +
                  (showAll ? ' max-h-64 overflow-y-auto' : '')
                }
                data-testid="suspend-confirm-visits"
              >
                {shown.map((v) => (
                  <VisitRow key={v.scheduledJobId} v={v} />
                ))}
              </ul>
              {more > 0 && (
                <button
                  type="button"
                  className="text-sm font-medium text-primary hover:underline"
                  onClick={() => setShowAll(true)}
                  data-testid="suspend-confirm-see-all"
                >
                  +{more} more · See all visits
                </button>
              )}
            </>
          )}
          <div className="space-y-1 text-sm text-muted-foreground">
            {(data?.appAccessOn ?? true) && (
              <p className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 shrink-0" />
                Care app access switched off — signed out of the app{startsNow ? ' now' : ` on ${startLabel}`}.
              </p>
            )}
            <p className="flex items-center gap-2">
              <UserX className="h-4 w-4 shrink-0" />
              Set inactive — can’t be given new visits while suspended.
            </p>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={preview.isLoading}>
            {preview.isLoading
              ? 'Checking visits…'
              : !startsNow
              ? 'Schedule suspension'
              : count > 0
                ? `Suspend and unassign ${count} ${plural}`
                : 'Suspend carer'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
