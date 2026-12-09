import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Loader2, ShieldAlert, XCircle } from 'lucide-react'
import { formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'
import {
  fetchVisitConsentVoidPreview,
  voidVisitCareConsent,
  type VisitCareConsentRow,
} from '@/features/scheduling/api/scheduling.api'
import { schedulingKeys } from '@/features/scheduling/keys'
import { useAuthStore } from '@/features/auth/store'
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
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { cn } from '@/shared/lib/utils'

/** RP-94: voiding a consent record is a manager action. */
export const VISIT_CONSENT_VOID_PERMISSION = 'scheduling.visit.consent.void'

type Props = {
  jobId: string
  consents: VisitCareConsentRow[]
  loading?: boolean
  className?: string
}

export function VisitCareConsentSection({ jobId, consents, loading = false, className }: Props) {
  const recorded = consents.length > 0
  const canVoid = useAuthStore(s => s.can(VISIT_CONSENT_VOID_PERMISSION))
  const [open, setOpen] = React.useState(false)

  return (
    <section className={cn('rounded-lg border border-border bg-muted/20 px-4 py-3', className)}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-foreground">Consent to care</h3>
        {recorded && canVoid ? (
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)} data-testid="visit-consent-void">
            Void record…
          </Button>
        ) : null}
      </div>
      {loading ? (
        <p className="mt-2 text-sm text-muted-foreground">Loading consent…</p>
      ) : !recorded ? (
        <p className="mt-2 text-sm font-medium text-amber-700 dark:text-amber-400">
          Not recorded yet
        </p>
      ) : (
        <ul className="mt-2 space-y-2">
          {consents.map((row, index) => (
            <ConsentRow key={`${row.capturedByEmployeeId ?? 'row'}-${index}`} row={row} />
          ))}
        </ul>
      )}
      {canVoid ? <VoidConsentDialog jobId={jobId} open={open} onOpenChange={setOpen} /> : null}
    </section>
  )
}

/**
 * RP-94: void the visit's consent-to-care record when it was recorded wrongly. The record is kept with who
 * voided it, when and why, and the lead carer records consent again. Not the person withdrawing consent:
 * the carer records that as declined.
 */
function VoidConsentDialog({ jobId, open, onOpenChange }: { jobId: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient()
  const [reason, setReason] = React.useState('')
  const [overrideReason, setOverrideReason] = React.useState('')

  React.useEffect(() => {
    if (!open) return
    setReason('')
    setOverrideReason('')
  }, [open])

  const previewQuery = useQuery({
    queryKey: ['scheduling', 'consent-void-preview', jobId],
    queryFn: () => fetchVisitConsentVoidPreview(jobId),
    enabled: open,
    staleTime: 0,
  })
  const preview = previewQuery.data ?? null
  const min = preview?.reasonMinLength ?? 20
  const needsOverride = Boolean(preview?.requiresOverride)

  const mutation = useMutation({
    mutationFn: () =>
      voidVisitCareConsent(jobId, { reason: reason.trim(), ...(needsOverride ? { overrideReason: overrideReason.trim() } : {}) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: schedulingKeys.careConsents(jobId) })
      void queryClient.invalidateQueries({ queryKey: ['visit-timeline', jobId] })
      toastSuccess(
        needsOverride ? 'Consent record voided by override' : 'Consent record voided',
        'The record is kept with your reason. The lead carer will be asked for consent again.',
      )
      onOpenChange(false)
    },
    onError: (error) => {
      toastApiError(error, 'Could not void the consent record')
      void previewQuery.refetch()
    },
  })

  const ready =
    preview != null &&
    preview.canVoid &&
    reason.trim().length >= min &&
    (!needsOverride || overrideReason.trim().length >= min) &&
    !mutation.isPending

  return (
    <Dialog open={open} onOpenChange={o => !mutation.isPending && onOpenChange(o)}>
      <DialogContent size="md" data-testid="visit-consent-void-dialog">
        <DialogHeader>
          <DialogTitle>Void consent record</DialogTitle>
          <DialogDescription>For a consent recorded by mistake or on the wrong visit.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          {previewQuery.isLoading || (!preview && !previewQuery.error) ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Loading…
            </div>
          ) : previewQuery.error && !preview ? (
            <p className="text-sm text-destructive">
              {previewQuery.error instanceof Error ? previewQuery.error.message : 'Could not load the consent record.'}
            </p>
          ) : preview ? (
            <>
              <p className="text-sm text-muted-foreground">
                Nothing is deleted. The record stays in the person&rsquo;s history with your name and reason, and the lead
                carer is asked for consent again. If the person has withdrawn consent, do not void: the carer records it as
                declined.
              </p>
              {preview.holds.length ? (
                <section className="rounded-md border border-destructive/40 bg-destructive/5 p-3">
                  <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
                    {preview.holds.map(h => (
                      <li key={h.code}>{h.label}</li>
                    ))}
                  </ul>
                </section>
              ) : null}
              <div>
                <Label htmlFor="consent-void-reason" className="text-xs text-muted-foreground">
                  Reason (required)
                </Label>
                <Textarea
                  id="consent-void-reason"
                  className="mt-1 min-h-[80px]"
                  placeholder="For example: consent was recorded on the wrong person's visit"
                  value={reason}
                  disabled={!preview.canVoid || mutation.isPending}
                  onChange={e => setReason(e.target.value)}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {reason.trim().length}/{min} characters minimum. Recorded with your name and in the audit log.
                </p>
              </div>
              {needsOverride && !preview.holds.length ? (
                <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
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
                      <Label htmlFor="consent-void-override" className="text-sm">
                        Manager override reason
                      </Label>
                      <Textarea
                        id="consent-void-override"
                        rows={2}
                        value={overrideReason}
                        disabled={mutation.isPending}
                        onChange={e => setOverrideReason(e.target.value)}
                      />
                      <p className="text-xs text-muted-foreground">
                        {overrideReason.trim().length}/{min} characters minimum. Audited as voided by override.
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Ask a manager with the visit reset override permission.</p>
                  )}
                </div>
              ) : null}
            </>
          ) : null}
        </DialogBody>
        <DialogFooter className="border-t border-border">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>
            Close
          </Button>
          <Button type="button" variant="destructive" disabled={!ready} onClick={() => mutation.mutate()} data-testid="visit-consent-void-submit">
            {mutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {needsOverride ? 'Void by override' : 'Void record'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ConsentRow({ row }: { row: VisitCareConsentRow }) {
  const granted = row.status === 'GRANTED'
  const when = row.recordedAt ? formatOrganisationDateTime(row.recordedAt) : null
  const who = row.capturedByName

  return (
    <li
      className={cn(
        'rounded-md border px-3 py-2',
        granted
          ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30'
          : 'border-rose-200 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/30',
      )}
    >
      <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
        {granted ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
        ) : (
          <XCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden />
        )}
        {granted ? 'Yes — consents to today’s care' : 'No — consent declined'}
      </p>
      {who || when ? (
        <p className="mt-0.5 text-xs text-muted-foreground">
          {[who, when].filter(Boolean).join(' · ')}
        </p>
      ) : null}
      {!granted ? (
        <p className="mt-1.5 text-sm text-foreground">
          <span className="text-muted-foreground">Reason: </span>
          {row.reason?.trim() || 'No reason recorded'}
        </p>
      ) : null}
    </li>
  )
}
