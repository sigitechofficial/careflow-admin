import * as React from 'react'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/form-field'

const MIN_REASON = 5

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Exception lines on the run. */
  exceptions: number
  period: string
  isPending: boolean
  onConfirm: (exceptionsReason: string) => Promise<unknown> | void
}

/**
 * RP-23: approving a run with exceptions takes the exception lines off it. Their visits are not
 * invoiced and go to the next run once fixed. A reason is required and kept in the audit trail.
 */
export function ApproveInvoiceRunWithExceptionsDialog({
  open,
  onOpenChange,
  exceptions,
  period,
  isPending,
  onConfirm,
}: Props) {
  const [reason, setReason] = React.useState('')
  React.useEffect(() => {
    if (!open) setReason('')
  }, [open])
  const trimmed = reason.trim()
  const valid = trimmed.length >= MIN_REASON

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" data-testid="approve-invoice-run-exceptions-dialog">
        <DialogHeader>
          <DialogTitle>Approve without the exceptions?</DialogTitle>
          <DialogDescription>{period}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-amber-300/70 bg-amber-50/50 px-3 py-2.5 text-sm dark:border-amber-700/50 dark:bg-amber-950/25">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
            <p className="text-amber-950 dark:text-amber-100">
              {exceptions} exception line{exceptions === 1 ? '' : 's'} will be taken off this run.
              Those visits are not invoiced here: fix the problem (for example add the funding)
              and they will be picked up by the next invoice run as late charges.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="approve-exceptions-reason">Reason (kept in the audit trail)</Label>
            <textarea
              id="approve-exceptions-reason"
              className="min-h-[88px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              value={reason}
              maxLength={2000}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Funding for these clients is still being agreed with the council"
              data-testid="approve-exceptions-reason"
            />
            {!valid && trimmed.length > 0 ? (
              <p className="text-xs text-muted-foreground">At least {MIN_REASON} characters.</p>
            ) : null}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button
            disabled={!valid || isPending}
            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
            onClick={async () => {
              await onConfirm(trimmed)
              onOpenChange(false)
            }}
            data-testid="approve-exceptions-confirm"
          >
            {isPending ? 'Approving…' : 'Approve without exceptions'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
