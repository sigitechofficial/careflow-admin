import * as React from 'react'
import { useAuthStore } from '@/features/auth/store'
import type { ComplianceChecklistItem } from '@/features/employees/types'
import { useDecideEmployeeCompliance } from '@/features/employees/hooks/useEmployeeCompliance'
import { apiErrorMessage } from '@/shared/lib/api-error-message'
import { Button } from '@/shared/ui/button'

/**
 * Approve or reject a compliance item that is waiting to be checked: a first document, or a new file the carer sent
 * for an item decided before. While General settings › Employee holds new
 * employees back until their compliance is approved, this is where it is approved.
 */
export function ComplianceDecisionButtons({
  employeeId,
  item,
  onBanner,
}: {
  employeeId: string
  item: ComplianceChecklistItem
  onBanner: (banner: { type: 'success' | 'error'; text: string }) => void
}) {
  const canApprove = useAuthStore(s => s.can('employees.compliance.verify'))
  const canReject = useAuthStore(s => s.can('employees.compliance.reject'))
  const decide = useDecideEmployeeCompliance()
  const [rejecting, setRejecting] = React.useState(false)
  const [reason, setReason] = React.useState('')
  const reasonId = React.useId()

  const record = item.record
  const waiting = record ? (record.awaitingApproval ?? record.status === 'PENDING_REVIEW') : false
  if (!record || record.isNoLongerRequired || !waiting || (!canApprove && !canReject)) return null
  /** Approved before, and that approval still counts until someone decides. */
  const approvedNow = record.status === 'VALID' || record.status === 'EXPIRING_SOON'
  const newFile = record.status !== 'PENDING_REVIEW'

  const send = (rejectionReason?: string) =>
    decide.mutate(
      { employeeId, complianceId: record.id, rejectionReason },
      {
        onSuccess: () => {
          setRejecting(false)
          setReason('')
          onBanner({
            type: 'success',
            text: `${item.name} ${rejectionReason === undefined ? 'approved' : 'rejected'}.`,
          })
        },
        onError: e => onBanner({ type: 'error', text: apiErrorMessage(e) }),
      },
    )

  if (rejecting) {
    return (
      <form
        className="mt-2 w-48 space-y-1.5"
        onSubmit={e => {
          e.preventDefault()
          if (reason.trim()) send(reason.trim())
        }}
      >
        <label htmlFor={reasonId} className="text-xs text-muted-foreground">
          Why is it rejected?
        </label>
        <textarea
          id={reasonId}
          value={reason}
          onChange={e => setReason(e.target.value)}
          rows={2}
          className="w-full rounded-md border border-input bg-background px-2 py-1 text-xs"
        />
        {approvedNow ? (
          <p className="text-xs text-warning">This also ends the approval it has now. To keep that, remove the new file instead.</p>
        ) : null}
        <div className="flex gap-1.5">
          <Button type="submit" size="sm" variant="destructive" disabled={!reason.trim() || decide.isPending}>
            Reject
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setRejecting(false)}>
            Cancel
          </Button>
        </div>
      </form>
    )
  }

  return (
    <div className="mt-2 space-y-1">
      {newFile ? (
        <p className="max-w-[12rem] text-xs text-muted-foreground">
          {record.status === 'EXPIRED'
            ? 'New file from the carer. Change the expiry date, then approve it.'
            : 'New file from the carer to check.'}
        </p>
      ) : null}
      <div className="flex gap-1.5">
        {canApprove ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={`Approve ${item.name}`}
            disabled={decide.isPending}
            onClick={() => send()}
          >
            Approve
          </Button>
        ) : null}
        {canReject ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={`Reject ${item.name}`}
            disabled={decide.isPending}
            onClick={() => setRejecting(true)}
          >
            Reject
          </Button>
        ) : null}
      </div>
    </div>
  )
}
