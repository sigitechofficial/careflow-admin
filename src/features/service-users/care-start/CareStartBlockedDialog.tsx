import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { Loader2, ShieldAlert, UserCheck } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Textarea } from '@/shared/ui/form-field'
import { CareStartGateList } from './CareStartGateList'
import { careStartRefusalSummary, type CareStartRefusal } from './care-start.types'

/**
 * RP-12: shown when starting care is refused. Lists the unmet gates (with links to fix them). A
 * manager with the override permission can start care anyway with a reason, which is recorded and
 * audited by the server; everyone else fixes the gaps first.
 */
export function CareStartBlockedDialog({
  refusal,
  serviceUserId,
  action,
  minReasonLength = 20,
  pending,
  onOverride,
  onClose,
}: {
  refusal: CareStartRefusal | null
  serviceUserId?: string
  /** What was refused, e.g. "make Ada active". */
  action: string
  minReasonLength?: number
  pending?: boolean
  onOverride: (reason: string) => void
  onClose: () => void
}) {
  const [reason, setReason] = React.useState('')
  React.useEffect(() => setReason(''), [refusal])
  const gates = refusal?.readiness?.gates.filter((g) => g.mode !== 'OFF') ?? []
  const overridable = refusal?.code === 'CARE_START_NOT_READY' && refusal.canOverride && (refusal.readiness?.blocking.length ?? 0) > 0
  const tooShort = reason.trim().length < minReasonLength
  return (
    <Dialog open={Boolean(refusal)} onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent size="lg" data-testid="care-start-blocked-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-red-600" aria-hidden />
            Not ready to {action}
          </DialogTitle>
          <DialogDescription data-testid="care-start-blocked-summary">{refusal ? careStartRefusalSummary(refusal) : null}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          {gates.length ? <CareStartGateList gates={gates} serviceUserId={serviceUserId} /> : null}
          {refusal?.reasons.length ? (
            <ul className="list-disc pl-5 text-sm text-muted-foreground">
              {refusal.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          ) : null}
          {refusal?.code === 'CARE_START_STATUS' && refusal.statusCode === 'PRE_ADMISSION' && serviceUserId ? (
            // C5: the fix is one step away: make the person active on their record, then come back.
            <p className="text-sm" data-testid="care-start-make-active-link">
              <Link
                to="/service-users/$serviceUserId"
                params={{ serviceUserId }}
                className="inline-flex items-center gap-1.5 font-medium text-teal-700 hover:underline"
              >
                <UserCheck className="h-4 w-4" aria-hidden />
                Make active
              </Link>
              <span className="text-muted-foreground"> on their record (Ready to start care), then activate the package again.</span>
            </p>
          ) : null}
          {overridable ? (
            <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
              <label htmlFor="care-start-override-reason" className="text-sm font-medium">
                Start care anyway (manager override)
              </label>
              <p className="text-xs text-muted-foreground">
                The reason is recorded with your name and kept in the audit log. It covers only the checks listed as not met, for a limited time.
              </p>
              <Textarea
                id="care-start-override-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="Why care must start before these checks are met"
              />
              <p className="text-xs text-muted-foreground">
                {reason.trim().length}/{minReasonLength} characters minimum
              </p>
            </div>
          ) : refusal?.code === 'CARE_START_NOT_READY' ? (
            <p className="text-sm text-muted-foreground">Fix the checks above, or ask a manager who can override them.</p>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={pending}>
            Close
          </Button>
          {overridable ? (
            <Button variant="destructive" disabled={tooShort || pending} onClick={() => onOverride(reason.trim())} data-testid="care-start-override-submit">
              {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
              Override and {action}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
