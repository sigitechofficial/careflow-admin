import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import { useServiceUserLookups } from '@/features/service-users/hooks/useServiceUserLookups'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Textarea } from '@/shared/ui/form-field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { CareStartBlockedDialog } from './CareStartBlockedDialog'
import { careStartRefusal, type CareStartRefusal } from './care-start.types'
import { useActivateServiceUser, useCareStartReadiness, useChangeServiceUserStatus, useReadmitServiceUser } from './useCareStart'
import { leftCareAppliedMessage } from './left-care'

type CurrentStatus = { id: string; code: string; name: string } | null

/**
 * RP-60 / RP-63: changing a person's status is its own action, never part of saving their details.
 *
 * - Active goes through the care-start checks (POST /activate, `service_users.care_start.activate`):
 *   refused with the unmet checks in the shared CareStartBlockedDialog, where a manager with the
 *   override permission can start care with a reason (recorded and audited).
 * - Any other status needs `service_users.status.update` (PATCH /status).
 * - A discharged person is re-admitted (reason, back to Pre-admission), not switched.
 * - Deceased is recorded by entering the date of death in Personal Details (one fact, one place).
 */
export function ServiceUserStatusChangeDialog({
  open,
  onOpenChange,
  serviceUserId,
  name,
  current,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  serviceUserId: string
  name: string
  current: CurrentStatus
}) {
  const can = useAuthStore((s) => s.can)
  const canActivate = can('service_users.care_start.activate')
  const canAnyStatus = can('service_users.status.update')
  const lookups = useServiceUserLookups()
  const readiness = useCareStartReadiness(serviceUserId, open)
  const activate = useActivateServiceUser(serviceUserId)
  const change = useChangeServiceUserStatus(serviceUserId)
  const readmit = useReadmitServiceUser(serviceUserId)
  const [statusId, setStatusId] = React.useState('')
  const [note, setNote] = React.useState('')
  const [refusal, setRefusal] = React.useState<CareStartRefusal | null>(null)

  React.useEffect(() => {
    if (open) {
      setStatusId('')
      setNote('')
    }
  }, [open])

  const statuses = lookups.data?.statuses ?? []
  const discharged = current?.code === 'DISCHARGED'
  const options = statuses.filter(
    (s) => s.id !== current?.id && s.code !== 'DECEASED' && (canAnyStatus || (canActivate && s.code === 'ACTIVE')),
  )
  const target = statuses.find((s) => s.id === statusId) ?? null
  const toActive = target?.code === 'ACTIVE'
  const pending = activate.isPending || change.isPending || readmit.isPending

  const done = (message: string, detail?: string) => {
    setRefusal(null)
    onOpenChange(false)
    toastSuccess(message, detail)
  }
  const failed = (e: unknown) => {
    const refused = careStartRefusal(e)
    if (refused) setRefusal(refused)
    else toastApiError(e, 'Could not change the status')
  }

  const submit = (overrideReason?: string) => {
    if (!target) return
    const reason = note.trim() || undefined
    const extra = overrideReason ? 'Started with a manager override (recorded in the audit log).' : undefined
    if (toActive && canActivate) {
      activate.mutate(
        { reason, ...(overrideReason ? { overrideReason } : {}) },
        { onSuccess: () => done(`${name} is now active`, extra), onError: failed },
      )
    } else {
      change.mutate(
        { statusId: target.id, reason, ...(overrideReason ? { overrideReason } : {}) },
        {
          // SU-1: with "cancel automatically" the API has already taken them off the rota; with "ask",
          // the Personal Details tab shows what is left.
          onSuccess: (res) =>
            done(
              `${name} is now ${target.name}`,
              [extra, res.leftCare?.applied ? leftCareAppliedMessage(res.leftCare.applied) : null].filter(Boolean).join(' ') ||
                undefined,
            ),
          onError: failed,
        },
      )
    }
  }

  return (
    <>
      <Dialog open={open && !refusal} onOpenChange={(o) => !pending && onOpenChange(o)}>
        <DialogContent data-testid="service-user-status-change-dialog">
          <DialogHeader>
            <DialogTitle>{discharged ? `Re-admit ${name}` : `Change ${name}'s status`}</DialogTitle>
            <DialogDescription>
              Now: <span className="font-medium text-foreground">{current?.name ?? 'No status'}</span>.{' '}
              {discharged
                ? 'A discharged person starts a new admission as Pre-admission, and becomes Active through the care-start checks.'
                : 'Making someone Active runs the care-start checks. Every change is recorded in the audit log.'}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            {discharged ? (
              canActivate ? null : <p className="text-sm text-muted-foreground">Only a manager who can start care can re-admit someone.</p>
            ) : (
              <div className="space-y-1">
                <label htmlFor="status-change-target" className="text-sm font-medium">
                  New status
                </label>
                <Select value={statusId} onValueChange={setStatusId}>
                  <SelectTrigger id="status-change-target" className="w-full" data-testid="status-change-target" aria-label="New status">
                    <SelectValue placeholder={options.length ? 'Choose a status' : 'No status you can change to'} />
                  </SelectTrigger>
                  <SelectContent>
                    {options.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {toActive && readiness.data && !readiness.data.ready ? (
                  <p className="text-xs text-amber-700 dark:text-amber-400" data-testid="status-change-not-ready">
                    {readiness.data.blocking.length} required care-start check{readiness.data.blocking.length === 1 ? ' is' : 's are'} not met:
                    you will see them next.
                  </p>
                ) : null}
                <p className="text-xs text-muted-foreground">To record a death, enter the date of death in Personal Details.</p>
              </div>
            )}
            {!discharged || canActivate ? (
              <div className="space-y-1">
                <label htmlFor="status-change-note" className="text-sm font-medium">
                  {discharged ? 'Why are they being re-admitted?' : 'Note (kept in the audit log)'}
                </label>
                <Textarea id="status-change-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
                {discharged ? <p className="text-xs text-muted-foreground">At least 10 characters.</p> : null}
              </div>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancel
            </Button>
            {discharged ? (
              canActivate ? (
                <Button
                  disabled={note.trim().length < 10 || pending}
                  onClick={() =>
                    readmit.mutate(
                      { reason: note.trim() },
                      { onSuccess: () => done(`${name} re-admitted as Pre-admission`), onError: (e) => toastApiError(e, 'Could not re-admit') },
                    )
                  }
                  data-testid="status-change-readmit"
                >
                  {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                  Re-admit as Pre-admission
                </Button>
              ) : null
            ) : (
              <Button disabled={!target || pending} onClick={() => submit()} data-testid="status-change-submit">
                {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                {toActive ? 'Make active' : 'Change status'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <CareStartBlockedDialog
        refusal={refusal}
        serviceUserId={serviceUserId}
        action={toActive ? `make ${name} active` : `change ${name}'s status`}
        minReasonLength={readiness.data?.overrideReasonMinLength}
        pending={pending}
        onOverride={(reason) => submit(reason)}
        onClose={() => setRefusal(null)}
      />
    </>
  )
}
