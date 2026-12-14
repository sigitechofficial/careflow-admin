import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Textarea } from '@/shared/ui/form-field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { useReopenEnquiry, useRequestEnquiryConversion } from '@/features/crm/hooks/useCrm'
import { STAGE_LABELS } from '@/features/crm/crm-labels'
import type { Enquiry, EnquiryStage } from '@/features/crm/types/crm.types'

const OPEN: EnquiryStage[] = ['NEW', 'CONTACTED', 'ASSESSMENT', 'OFFER']
const REOPEN_MIN = 10

/**
 * RP-05: a manager (crm.enquiries.reopen) reopens a lost enquiry at an open stage. The reason is
 * kept on the timeline and in the audit log.
 */
export function ReopenEnquiryDialog({
  enquiry,
  stage: initialStage,
  onClose,
}: {
  enquiry: Enquiry | null
  stage?: EnquiryStage
  onClose: () => void
}) {
  const reopen = useReopenEnquiry()
  const [stage, setStage] = React.useState<EnquiryStage>(initialStage ?? 'CONTACTED')
  const [reason, setReason] = React.useState('')
  React.useEffect(() => {
    setStage(initialStage && OPEN.includes(initialStage) ? initialStage : 'CONTACTED')
    setReason('')
  }, [enquiry, initialStage])
  if (!enquiry) return null
  const name = `${enquiry.firstName} ${enquiry.lastName}`
  return (
    <Dialog open onOpenChange={(o) => !o && !reopen.isPending && onClose()}>
      <DialogContent data-testid="reopen-enquiry-dialog">
        <DialogHeader>
          <DialogTitle>Reopen {name}</DialogTitle>
          <DialogDescription>
            This enquiry was lost{enquiry.lostReason ? ` (${enquiry.lostReason})` : ''}. Reopening it is recorded with your reason.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="reopen-stage" className="text-sm font-medium">
              Reopen at
            </label>
            <Select value={stage} onValueChange={(v) => setStage(v as EnquiryStage)}>
              <SelectTrigger id="reopen-stage" aria-label="Reopen at">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OPEN.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STAGE_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label htmlFor="reopen-reason" className="text-sm font-medium">
              Why is it being reopened?
            </label>
            <Textarea id="reopen-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
            <p className="text-xs text-muted-foreground">At least {REOPEN_MIN} characters.</p>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={reopen.isPending}>
            Cancel
          </Button>
          <Button
            disabled={reason.trim().length < REOPEN_MIN || reopen.isPending}
            data-testid="reopen-enquiry-submit"
            onClick={() =>
              reopen.mutate(
                { id: enquiry.id, stage, reason: reason.trim() },
                {
                  onSuccess: () => {
                    toastSuccess(`${name} reopened at ${STAGE_LABELS[stage]}`)
                    onClose()
                  },
                  onError: (e) => toastApiError(e, 'Could not reopen'),
                },
              )
            }
          >
            {reopen.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
            Reopen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * RP-05: for someone who works the enquiry but cannot create service users. Raises a task for the
 * roles that can convert; it closes when the enquiry is converted.
 */
export function RequestConversionDialog({ enquiry, onClose }: { enquiry: Enquiry | null; onClose: () => void }) {
  const request = useRequestEnquiryConversion()
  const [note, setNote] = React.useState('')
  React.useEffect(() => setNote(''), [enquiry])
  if (!enquiry) return null
  const name = `${enquiry.firstName} ${enquiry.lastName}`
  return (
    <Dialog open onOpenChange={(o) => !o && !request.isPending && onClose()}>
      <DialogContent data-testid="request-conversion-dialog">
        <DialogHeader>
          <DialogTitle>Ask for {name} to be converted</DialogTitle>
          <DialogDescription>
            An enquiry is won by converting it to a service user, which needs permission to create service users. This sends a task to the
            people who can.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <label htmlFor="request-conversion-note" className="text-sm font-medium">
            Note for them (optional)
          </label>
          <Textarea id="request-conversion-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Quote accepted by phone today" />
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={request.isPending}>
            Cancel
          </Button>
          <Button
            disabled={request.isPending}
            data-testid="request-conversion-submit"
            onClick={() =>
              request.mutate(
                { id: enquiry.id, note: note.trim() || undefined },
                {
                  onSuccess: (r) => {
                    toastSuccess(r.requested ? 'Conversion requested' : 'Conversion was already requested', r.requested ? `${r.openTasks} task(s) raised.` : undefined)
                    onClose()
                  },
                  onError: (e) => toastApiError(e, 'Could not request conversion'),
                },
              )
            }
          >
            {request.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
            Request conversion
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
