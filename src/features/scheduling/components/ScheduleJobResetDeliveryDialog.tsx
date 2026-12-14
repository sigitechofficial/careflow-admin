import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { History, Loader2, RotateCcw, ShieldAlert } from 'lucide-react'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/button'
import { Label, Textarea } from '@/shared/ui/form-field'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import type { TimelineJob } from '@/features/scheduling/types/scheduling.types'
import { useResetHousekeepingJobDelivery } from '@/features/scheduling/hooks/useSchedulingMutations'
import { fetchVisitResetPreview, type VisitResetPreview } from '@/features/scheduling/api/scheduling.api'
import { formatJobTimeRange, serviceUserLabel } from '@/features/scheduling/utils/scheduling-format'
import { formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  job: TimelineJob | null
  onReset?: () => void
}

const MIN = 20

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}

/**
 * JRY-183: "Reset to planned" for one visit. Shows what the reset keeps as superseded history, what it never
 * changes, what stops it, and the manager override; requires a reason. The API decides everything shown.
 */
export function ScheduleJobResetDeliveryDialog({ open, onOpenChange, job, onReset }: Props) {
  const resetDelivery = useResetHousekeepingJobDelivery()
  const [reason, setReason] = React.useState('')
  const [overrideReason, setOverrideReason] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!open) return
    setReason('')
    setOverrideReason('')
    setError(null)
  }, [open, job?.id])

  const previewQuery = useQuery({
    queryKey: ['scheduling', 'visit-reset-preview', job?.id],
    queryFn: () => fetchVisitResetPreview(job!.id),
    enabled: open && Boolean(job?.id),
    staleTime: 0,
  })
  const preview: VisitResetPreview | null = previewQuery.data ?? null

  if (!job) return null

  const min = preview?.reasonMinLength ?? MIN
  const needsOverride = Boolean(preview?.requiresOverride)
  const ready =
    preview != null &&
    preview.canReset &&
    reason.trim().length >= min &&
    (!needsOverride || overrideReason.trim().length >= min) &&
    !resetDelivery.isPending

  const handleSubmit = async () => {
    setError(null)
    try {
      await resetDelivery.mutateAsync({
        jobId: job.id,
        reason: reason.trim(),
        ...(needsOverride ? { overrideReason: overrideReason.trim() } : {}),
      })
      toastSuccess(
        needsOverride ? 'Visit reset by override' : 'Visit reset to planned',
        'The earlier delivery is kept in the visit history, marked superseded. The carer can deliver the visit again.',
      )
      onReset?.()
      onOpenChange(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reset visit')
      toastApiError(e, 'Could not reset visit')
      void previewQuery.refetch()
    }
  }

  return (
    <Dialog open={open} onOpenChange={o => !resetDelivery.isPending && onOpenChange(o)}>
      <DialogContent size="lg" data-testid="visit-reset-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-amber-600" aria-hidden />
            Reset visit to planned
          </DialogTitle>
          <DialogDescription>
            {serviceUserLabel(job.serviceUser)} · {formatJobTimeRange(job)}
            {job.visitPlan?.label ? ` · ${job.visitPlan.label}` : ''}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          {previewQuery.isLoading || (!preview && !previewQuery.error) ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Working out what a reset would keep…
            </div>
          ) : previewQuery.error && !preview ? (
            <p className="text-sm text-destructive">
              {previewQuery.error instanceof Error ? previewQuery.error.message : 'Could not load the reset preview.'}
            </p>
          ) : preview ? (
            <>
              <p className="text-sm text-muted-foreground">
                Nothing is deleted. This visit&rsquo;s delivery so far is kept in its history, marked as superseded, and
                the visit goes back to planned so the carer can deliver it again. Allocations and planned times stay.
              </p>

              {preview.holds.length ? (
                <section className="rounded-md border border-destructive/40 bg-destructive/5 p-3" data-testid="visit-reset-holds">
                  <h3 className="text-sm font-semibold text-foreground">This visit cannot be reset</h3>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
                    {preview.holds.map(h => (
                      <li key={h.code}>{h.label}</li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <section className="rounded-md border border-border bg-muted/30 p-3" data-testid="visit-reset-supersede">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <History className="h-4 w-4" aria-hidden />
                  Kept in the visit history as superseded
                </h3>
                {preview.supersede.length ? (
                  <ul className="mt-1 space-y-0.5 text-sm text-muted-foreground">
                    {preview.supersede.map(r => (
                      <li key={r.key}>
                        {r.count} {r.label}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-sm text-muted-foreground">No delivery records yet.</p>
                )}
              </section>

              <section className="rounded-md border border-emerald-300/70 bg-emerald-50/60 p-3 dark:border-emerald-900 dark:bg-emerald-950/20" data-testid="visit-reset-kept">
                <h3 className="text-sm font-semibold text-foreground">Never changed by a reset</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plural(preview.kept.safeguardingAlerts.length, 'SOS or welfare alert')},{' '}
                  {plural(preview.kept.medicationEvents, 'medication record')}, {plural(preview.kept.observations, 'observation')}{' '}
                  and {plural(preview.kept.bodyMaps, 'body map')} stay exactly as recorded. Correct a clinical record that was
                  entered in error from that record itself.
                </p>
              </section>

              {preview.consequences?.length ? (
                <section className="rounded-md border border-amber-300 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30" data-testid="visit-reset-consequences">
                  <h3 className="text-sm font-semibold text-foreground">After the reset</h3>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
                    {preview.consequences.map(c => (
                      <li key={c.code}>{c.label}</li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {preview.previousResets.length ? (
                <p className="text-xs text-muted-foreground">
                  Reset before:{' '}
                  {preview.previousResets
                    .map(r => `attempt ${r.attemptNumber} on ${formatOrganisationDateTime(r.resetAt)}${r.override ? ' (override)' : ''}`)
                    .join('; ')}
                  .
                </p>
              ) : null}

              <div>
                <Label htmlFor="reset-delivery-reason" className="text-xs text-muted-foreground">
                  Reason (required)
                </Label>
                <Textarea
                  id="reset-delivery-reason"
                  className="mt-1 min-h-[80px]"
                  placeholder="For example: the carer clocked into the wrong visit and completed it by mistake"
                  value={reason}
                  disabled={!preview.canReset || resetDelivery.isPending}
                  onChange={e => setReason(e.target.value)}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {reason.trim().length}/{min} characters minimum. Recorded with your name on the reset and in the audit log.
                </p>
              </div>

              {needsOverride && !preview.holds.length ? (
                <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30" data-testid="visit-reset-override">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden />
                    A manager override is needed
                  </p>
                  <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
                    {preview.blocks.map(b => (
                      <li key={b.code}>{b.label}</li>
                    ))}
                  </ul>
                  {preview.canOverride ? (
                    <>
                      <Label htmlFor="reset-delivery-override-reason" className="text-sm">
                        Manager override reason
                      </Label>
                      <Textarea
                        id="reset-delivery-override-reason"
                        rows={2}
                        value={overrideReason}
                        disabled={resetDelivery.isPending}
                        onChange={e => setOverrideReason(e.target.value)}
                        placeholder="Why this reset must go ahead"
                      />
                      <p className="text-xs text-muted-foreground">
                        {overrideReason.trim().length}/{min} characters minimum. Audited as a reset by override.
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Ask a manager with the visit reset override permission, or someone who can edit General settings.
                    </p>
                  )}
                </div>
              ) : null}
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
            </>
          ) : null}
        </DialogBody>
        <DialogFooter className="border-t border-border">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={resetDelivery.isPending}>
            Close
          </Button>
          <Button
            type="button"
            variant="destructive"
            data-testid="visit-reset-submit"
            onClick={() => void handleSubmit()}
            disabled={!ready}
          >
            {resetDelivery.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {needsOverride ? 'Reset visit by override' : 'Reset visit'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
