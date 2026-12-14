import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, RotateCcw, ShieldAlert } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Textarea } from '@/shared/ui/form-field'
import { useAuthStore } from '@/features/auth/store'
import { serviceUserKeys } from '@/features/service-users/keys'
import { schedulingKeys } from '@/features/scheduling/keys'
import {
  fetchRotaResetPreview,
  resetServiceUserRota,
  type RotaResetPreview,
} from '@/features/service-users/visit-plan/api'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { formatOrganisationDate, formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'

const MIN = 20

/** Visit start in the organisation's date and time format. */
function when(iso: string): string {
  return formatOrganisationDateTime(iso)
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}

/**
 * RP-90: the confirmation for "Reset this person's rota". Shows what will be removed and what will be
 * kept (and why), requires a reason, and explains the Settings > Dom Care switch and the manager override.
 */
export function RotaResetDialog({
  open,
  preview,
  loading,
  pending,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean
  preview: RotaResetPreview | null
  loading?: boolean
  pending?: boolean
  error?: string | null
  onConfirm: (body: { reason: string; overrideReason?: string }) => void
  onClose: () => void
}) {
  const [reason, setReason] = React.useState('')
  const [overrideReason, setOverrideReason] = React.useState('')
  React.useEffect(() => {
    if (open) {
      setReason('')
      setOverrideReason('')
    }
  }, [open])

  const min = preview?.reasonMinLength ?? MIN
  const needsOverride = Boolean(preview?.requiresOverride)
  const nothingToRemove = preview != null && preview.remove.jobs === 0 && preview.remove.plans === 0
  const ready =
    preview != null &&
    preview.canReset &&
    !nothingToRemove &&
    reason.trim().length >= min &&
    (!needsOverride || overrideReason.trim().length >= min)

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent className="max-w-2xl" data-testid="rota-reset-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-amber-600" aria-hidden />
            Reset {preview?.serviceUserName ?? 'this person'}&rsquo;s rota
          </DialogTitle>
          <DialogDescription>
            Removes this person&rsquo;s future visits that nobody has worked, and their draft or not-yet-started visit
            plans. Visits are taken off the rota (soft delete) with your reason; carers on them are told. Other people
            are not affected.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          {loading || !preview ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Working out what would be removed…
            </div>
          ) : (
            <>
              <section className="rounded-md border border-destructive/40 bg-destructive/5 p-3" data-testid="rota-reset-remove">
                <h3 className="text-sm font-semibold text-foreground">Will be removed</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plural(preview.remove.visits, 'future visit')}, {plural(preview.remove.allocations, 'carer allocation')},{' '}
                  {plural(preview.remove.plans, 'draft or unstarted plan')}
                  {preview.remove.pendingHoursApprovals
                    ? `, ${plural(preview.remove.pendingHoursApprovals, 'pending hours request')} withdrawn`
                    : ''}
                  .
                </p>
                {preview.remove.items.length ? (
                  <ul className="mt-2 max-h-32 space-y-0.5 overflow-auto text-xs text-muted-foreground">
                    {preview.remove.items.slice(0, 50).map((i) => (
                      <li key={i.scheduledJobId}>
                        {when(i.start)} — {i.jobName}
                        {i.carers ? ` (${plural(i.carers, 'carer')})` : ''}
                      </li>
                    ))}
                    {preview.remove.items.length > 50 ? <li>…and {preview.remove.visits - 50} more</li> : null}
                  </ul>
                ) : null}
              </section>

              <section className="rounded-md border border-emerald-300/70 bg-emerald-50/60 p-3 dark:border-emerald-900 dark:bg-emerald-950/20" data-testid="rota-reset-keep">
                <h3 className="text-sm font-semibold text-foreground">Will be kept</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plural(preview.kept.visits, 'visit')} and {plural(preview.kept.plans.length, 'plan')}. Past, started,
                  checked-in, worked, priced, charge-locked, invoiced and paid visits are never touched, nor visits starting
                  within {preview.setting.noticeHours} hours.
                </p>
                {preview.kept.byReason.length ? (
                  <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                    {preview.kept.byReason.map((r) => (
                      <li key={r.code}>
                        {r.label}: {r.count}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {preview.kept.plans.length ? (
                  <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                    {preview.kept.plans.map((p) => (
                      <li key={p.planId}>
                        {p.status.toLowerCase()} plan from {formatOrganisationDate(p.effectiveFrom)}: {p.label}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {preview.kept.plans.some((p) => p.reason === 'IN_FORCE') ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    A plan in force will fill the rota again at the next rota extension. To stop visits, amend, suspend or end
                    the plan.
                  </p>
                ) : null}
              </section>

              <div className="space-y-2">
                <label htmlFor="rota-reset-reason" className="text-sm font-medium">
                  Reason for resetting this rota
                </label>
                <Textarea
                  id="rota-reset-reason"
                  rows={3}
                  value={reason}
                  disabled={pending || !preview.canReset}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="For example: rota generated from the wrong plan version"
                />
                <p className="text-xs text-muted-foreground">
                  {reason.trim().length}/{min} characters minimum. Recorded on the removed visits and in the audit log with your
                  name.
                </p>
              </div>

              {needsOverride ? (
                <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30" data-testid="rota-reset-override">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden />
                    Rota reset is turned off in Settings &rsaquo; General &rsaquo; Dom Care
                  </p>
                  {preview.canOverride ? (
                    <>
                      <label htmlFor="rota-reset-override-reason" className="text-sm">
                        Manager override reason
                      </label>
                      <Textarea
                        id="rota-reset-override-reason"
                        rows={2}
                        value={overrideReason}
                        disabled={pending}
                        onChange={(e) => setOverrideReason(e.target.value)}
                        placeholder="Why this reset must go ahead while rota reset is turned off"
                      />
                      <p className="text-xs text-muted-foreground">
                        {overrideReason.trim().length}/{min} characters minimum. Audited separately as a rota reset by override.
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Ask someone who can edit General settings to allow rota reset, or a manager with the rota reset override
                      permission to do this.
                    </p>
                  )}
                </div>
              ) : null}

              {nothingToRemove ? (
                <p className="text-sm text-muted-foreground">There is nothing a reset can remove for this person right now.</p>
              ) : null}
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={!ready || pending}
            data-testid="rota-reset-submit"
            onClick={() =>
              onConfirm({ reason: reason.trim(), ...(needsOverride ? { overrideReason: overrideReason.trim() } : {}) })
            }
          >
            {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
            {needsOverride ? 'Reset rota by override' : 'Reset rota'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * RP-90: "Reset this person's rota" on the Visit plan page. Only shown to people with
 * scheduling.rota.reset; the API enforces the permission, the organisation setting, the override and
 * branch scope whatever the page shows.
 */
export function VisitPlanRotaResetAction({ serviceUserId }: { serviceUserId: string }) {
  const allowed = useAuthStore((s) => s.can('scheduling.rota.reset'))
  const queryClient = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const previewQuery = useQuery({
    queryKey: [...serviceUserKeys.visitPlans(serviceUserId), 'rota-reset-preview'],
    queryFn: () => fetchRotaResetPreview(serviceUserId),
    enabled: allowed && open,
    staleTime: 0,
  })

  if (!allowed) return null

  const confirm = async (body: { reason: string; overrideReason?: string }) => {
    setPending(true)
    setError(null)
    try {
      const res = await resetServiceUserRota(serviceUserId, body)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: serviceUserKeys.visitPlans(serviceUserId) }),
        queryClient.invalidateQueries({ queryKey: serviceUserKeys.detail(serviceUserId) }),
        queryClient.invalidateQueries({ queryKey: schedulingKeys.all() }),
      ])
      const kept = res.data.kept.visits
      toastSuccess(
        res.data.override ? 'Rota reset by override' : 'Rota reset',
        `${plural(res.data.removed.visits, 'future visit')} removed, ${plural(kept, 'visit')} kept.`,
      )
      setOpen(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reset the rota')
      toastApiError(e, 'Could not reset the rota')
      void previewQuery.refetch()
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="shrink-0 gap-1.5 border-destructive/50 text-destructive hover:bg-destructive/10"
        data-testid="visit-plan-rota-reset-button"
        onClick={() => {
          setError(null)
          setOpen(true)
        }}
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden />
        Reset this person&rsquo;s rota
      </Button>
      <RotaResetDialog
        open={open}
        preview={previewQuery.data ?? null}
        loading={previewQuery.isLoading || previewQuery.isFetching}
        pending={pending}
        error={error ?? (previewQuery.error instanceof Error ? previewQuery.error.message : null)}
        onConfirm={(b) => void confirm(b)}
        onClose={() => setOpen(false)}
      />
    </>
  )
}
