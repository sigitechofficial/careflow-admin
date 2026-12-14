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
import { cn } from '@/shared/lib/utils'
import { useAuthStore } from '@/features/auth/store'
import { useResetHousekeepingJobTask } from '@/features/scheduling/hooks/useSchedulingMutations'
import { fetchVisitTaskResetPreview, type VisitTaskResetPreview } from '@/features/scheduling/api/scheduling.api'
import { formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'

/** Manager action (RP-93): the same permission as resetting the whole visit. */
export const VISIT_TASK_RESET_PERMISSION = 'scheduling.visit.reset'

const MIN = 20

type DialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  jobId: string
  assignmentId: string
  taskName: string
  serviceUserId?: string | null
  onReset?: () => void
}

/**
 * RP-93: reset one task so the carer records it again. Nothing is deleted: the task's earlier record is kept in
 * the visit history, marked superseded. Medicine, observations and body maps are never changed by it; while one
 * hangs on the task the API holds the reset and says where to correct it. The API decides everything shown.
 */
export function ScheduleJobResetTaskDialog({
  open,
  onOpenChange,
  jobId,
  assignmentId,
  taskName,
  serviceUserId,
  onReset,
}: DialogProps) {
  const resetTask = useResetHousekeepingJobTask()
  const [reason, setReason] = React.useState('')
  const [overrideReason, setOverrideReason] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!open) return
    setReason('')
    setOverrideReason('')
    setError(null)
  }, [open, assignmentId])

  const previewQuery = useQuery({
    queryKey: ['scheduling', 'visit-task-reset-preview', jobId, assignmentId],
    queryFn: () => fetchVisitTaskResetPreview(jobId, assignmentId),
    enabled: open,
    staleTime: 0,
  })
  const preview: VisitTaskResetPreview | null = previewQuery.data ?? null
  const min = preview?.reasonMinLength ?? MIN
  const needsOverride = Boolean(preview?.requiresOverride)
  const ready =
    preview != null &&
    preview.canReset &&
    reason.trim().length >= min &&
    (!needsOverride || overrideReason.trim().length >= min) &&
    !resetTask.isPending

  const handleSubmit = async () => {
    setError(null)
    try {
      await resetTask.mutateAsync({
        jobId,
        assignmentId,
        reason: reason.trim(),
        ...(needsOverride ? { overrideReason: overrideReason.trim() } : {}),
        serviceUserId,
      })
      toastSuccess(
        needsOverride ? 'Task reset by override' : 'Task reset',
        'The earlier record is kept in the visit history, marked superseded. The carer can record the task again.',
      )
      onReset?.()
      onOpenChange(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reset task')
      toastApiError(e, 'Could not reset task')
      void previewQuery.refetch()
    }
  }

  return (
    <Dialog open={open} onOpenChange={o => !resetTask.isPending && onOpenChange(o)}>
      <DialogContent size="md" data-testid="visit-task-reset-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-amber-600" aria-hidden />
            Reset task
          </DialogTitle>
          <DialogDescription>{taskName}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          {previewQuery.isLoading || (!preview && !previewQuery.error) ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Checking what a reset would keep…
            </div>
          ) : previewQuery.error && !preview ? (
            <p className="text-sm text-destructive">
              {previewQuery.error instanceof Error ? previewQuery.error.message : 'Could not load the reset preview.'}
            </p>
          ) : preview ? (
            <>
              <p className="text-sm text-muted-foreground">
                Nothing is deleted. This task&rsquo;s record is kept in the visit history, marked as superseded, and the
                carer can record the task again. Clock-in and other tasks stay. Medicine, observations and body maps are
                never changed by a task reset.
              </p>

              {preview.holds.length ? (
                <section className="rounded-md border border-destructive/40 bg-destructive/5 p-3" data-testid="visit-task-reset-holds">
                  <h3 className="text-sm font-semibold text-foreground">This task cannot be reset yet</h3>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
                    {preview.holds.map(h => (
                      <li key={h.code}>{h.label}</li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {preview.supersede.length ? (
                <section className="rounded-md border border-border bg-muted/30 p-3" data-testid="visit-task-reset-supersede">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <History className="h-4 w-4" aria-hidden />
                    Kept in the visit history as superseded
                  </h3>
                  <ul className="mt-1 space-y-0.5 text-sm text-muted-foreground">
                    {preview.supersede.map(r => (
                      <li key={r.key}>
                        {r.count} {r.label}
                      </li>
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
                <Label htmlFor={`reset-task-reason-${assignmentId}`} className="text-xs text-muted-foreground">
                  Reason (required)
                </Label>
                <Textarea
                  id={`reset-task-reason-${assignmentId}`}
                  className="mt-1 min-h-[80px]"
                  placeholder="For example: the carer ticked this task on the wrong visit"
                  value={reason}
                  disabled={!preview.canReset || resetTask.isPending}
                  onChange={e => setReason(e.target.value)}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {reason.trim().length}/{min} characters minimum. Recorded with your name on the reset and in the audit log.
                </p>
              </div>

              {needsOverride && !preview.holds.length ? (
                <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30" data-testid="visit-task-reset-override">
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
                      <Label htmlFor={`reset-task-override-${assignmentId}`} className="text-sm">
                        Manager override reason
                      </Label>
                      <Textarea
                        id={`reset-task-override-${assignmentId}`}
                        rows={2}
                        value={overrideReason}
                        disabled={resetTask.isPending}
                        onChange={e => setOverrideReason(e.target.value)}
                        placeholder="Why this reset must go ahead"
                      />
                      <p className="text-xs text-muted-foreground">
                        {overrideReason.trim().length}/{min} characters minimum. Audited as a task reset by override.
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Ask a manager with the visit reset override permission.</p>
                  )}
                </div>
              ) : null}
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
            </>
          ) : null}
        </DialogBody>
        <DialogFooter className="border-t border-border">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={resetTask.isPending}>
            Close
          </Button>
          <Button
            type="button"
            variant="destructive"
            data-testid="visit-task-reset-submit"
            onClick={() => void handleSubmit()}
            disabled={!ready}
          >
            {resetTask.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {needsOverride ? 'Reset task by override' : 'Reset task'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

type ButtonProps = {
  jobId: string
  assignmentId: string
  taskName: string
  serviceUserId?: string | null
  disabled?: boolean
  className?: string
}

/** Manager action (scheduling.visit.reset): hidden without the permission. The API enforces it as well. */
export function VisitJobTaskResetButton({
  jobId,
  assignmentId,
  taskName,
  serviceUserId,
  disabled,
  className,
}: ButtonProps) {
  const [open, setOpen] = React.useState(false)
  const allowed = useAuthStore(s => s.can(VISIT_TASK_RESET_PERMISSION))
  if (!allowed) return null

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cn(
          'h-7 shrink-0 px-2 text-xs text-destructive hover:text-destructive',
          className,
        )}
        disabled={disabled}
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setOpen(true)
        }}
        onMouseDown={(event) => event.stopPropagation()}
        data-testid={`visit-task-reset-${assignmentId}`}
        aria-label={`Reset task ${taskName}`}
      >
        <RotateCcw className="mr-1 h-3 w-3" aria-hidden />
        Reset task
      </Button>
      <ScheduleJobResetTaskDialog
        open={open}
        onOpenChange={setOpen}
        jobId={jobId}
        assignmentId={assignmentId}
        taskName={taskName}
        serviceUserId={serviceUserId}
      />
    </>
  )
}
