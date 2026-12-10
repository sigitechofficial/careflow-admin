import * as React from 'react'
import { Check, Undo2, X } from 'lucide-react'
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
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import type { ApprovalRequest } from './approvals.api'
import { useDecideApproval } from './useApprovals'

type Action = 'approve' | 'reject' | 'cancel'

const ACTION_TEXT: Record<Action, { title: string; button: string; done: string; reasonLabel: string; required: boolean }> = {
  approve: {
    title: 'Approve',
    button: 'Approve',
    done: 'Approved',
    reasonLabel: 'Note (optional)',
    required: false,
  },
  reject: {
    title: 'Reject',
    button: 'Reject',
    done: 'Rejected',
    reasonLabel: 'Why is it rejected? (the person who asked sees this)',
    required: true,
  },
  cancel: {
    title: 'Withdraw request',
    button: 'Withdraw',
    done: 'Request withdrawn',
    reasonLabel: 'Reason (optional)',
    required: false,
  },
}

/**
 * RP-37: Approve / Reject / Withdraw for one approval request. Approve and Reject show only to someone
 * who may decide (not the person who asked or prepared the record, with the approve permission); the
 * reason someone cannot is shown instead. Withdraw shows to the person who asked (and approvers).
 */
export function ApprovalDecisionControls({ request, compact }: { request: ApprovalRequest; compact?: boolean }) {
  const decide = useDecideApproval()
  const [action, setAction] = React.useState<Action | null>(null)
  const [reason, setReason] = React.useState('')
  if (request.status !== 'PENDING') return null
  const text = action ? ACTION_TEXT[action] : null
  const reasonOk = !text?.required || reason.trim().length >= 5

  return (
    <div className="flex flex-wrap items-center gap-2" data-testid={`approval-controls-${request.id}`}>
      {request.canApprove ? (
        <>
          <Button size="sm" onClick={() => setAction('approve')} data-testid="approval-approve" leftIcon={<Check className="h-4 w-4" />}>
            Approve
          </Button>
          <Button size="sm" variant="outline" onClick={() => setAction('reject')} data-testid="approval-reject" leftIcon={<X className="h-4 w-4" />}>
            Reject
          </Button>
        </>
      ) : request.cannotApproveReason && !compact ? (
        <span className="text-xs text-muted-foreground" data-testid="approval-cannot-approve">
          {request.cannotApproveReason}
        </span>
      ) : null}
      {request.canCancel ? (
        <Button size="sm" variant="ghost" onClick={() => setAction('cancel')} data-testid="approval-cancel" leftIcon={<Undo2 className="h-4 w-4" />}>
          Withdraw
        </Button>
      ) : null}

      <Dialog open={action !== null} onOpenChange={(o) => (!o ? (setAction(null), setReason('')) : undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{text?.title}</DialogTitle>
            <DialogDescription>{request.title}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">{text?.reasonLabel}</span>
              <textarea
                className="min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                aria-label={text?.reasonLabel}
                data-testid="approval-reason"
              />
            </label>
            {text?.required && !reasonOk ? <p className="mt-1 text-xs text-muted-foreground">At least 5 characters.</p> : null}
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAction(null)}>
              Back
            </Button>
            <Button
              variant={action === 'reject' ? 'destructive' : 'default'}
              disabled={!reasonOk || decide.isPending}
              loading={decide.isPending}
              data-testid="approval-confirm"
              onClick={() =>
                action &&
                decide.mutate(
                  { id: request.id, action, reason: reason.trim() || undefined },
                  {
                    onSuccess: () => {
                      toastSuccess(text?.done ?? 'Done')
                      setAction(null)
                      setReason('')
                    },
                    onError: (e) => toastApiError(e, 'Could not record the decision'),
                  },
                )
              }
            >
              {text?.button}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
