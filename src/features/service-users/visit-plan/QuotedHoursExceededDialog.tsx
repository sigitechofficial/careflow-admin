import * as React from 'react'
import { Loader2, Scale } from 'lucide-react'
import { ApiError } from '@/shared/api/api-client'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Textarea } from '@/shared/ui/form-field'

/** RP-14: a 409 QUOTED_HOURS_EXCEEDED from care package activation. */
export type QuotedHoursRefusal = { message: string; quotedHours: number | null; planHours: number | null; canOverride: boolean }

export function quotedHoursRefusal(e: unknown): QuotedHoursRefusal | null {
  if (!(e instanceof ApiError) || e.status !== 409 || !e.body || typeof e.body !== 'object') return null
  const b = e.body as { code?: unknown; message?: unknown; quotedHours?: unknown; planHours?: unknown; canOverride?: unknown }
  if (b.code !== 'QUOTED_HOURS_EXCEEDED') return null
  return {
    message: typeof b.message === 'string' ? b.message : e.message,
    quotedHours: typeof b.quotedHours === 'number' ? b.quotedHours : null,
    planHours: typeof b.planHours === 'number' ? b.planHours : null,
    canOverride: b.canOverride === true,
  }
}

const MIN = 20

/**
 * RP-14: the care package has more weekly hours than the client agreed on the accepted quote. Staff
 * bring the visits within the quote or revise the quote; a manager with the override permission can
 * activate anyway with a reason (recorded in the audit log).
 */
export function QuotedHoursExceededDialog({
  refusal,
  pending,
  onOverride,
  onClose,
}: {
  refusal: QuotedHoursRefusal | null
  pending?: boolean
  onOverride: (reason: string) => void
  onClose: () => void
}) {
  const [reason, setReason] = React.useState('')
  React.useEffect(() => setReason(''), [refusal])
  return (
    <Dialog open={Boolean(refusal)} onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent data-testid="quoted-hours-exceeded-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-amber-600" aria-hidden />
            More hours than the accepted quote
          </DialogTitle>
          <DialogDescription>
            {refusal?.planHours != null && refusal.quotedHours != null
              ? `This package is ${refusal.planHours}h a week; the client agreed ${refusal.quotedHours}h.`
              : refusal?.message}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <p className="text-sm text-muted-foreground">Bring the visits within the quote, or revise the quote with the client and record their acceptance.</p>
          {refusal?.canOverride ? (
            <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
              <label htmlFor="quoted-hours-reason" className="text-sm font-medium">
                Activate above the quote (manager override)
              </label>
              <Textarea id="quoted-hours-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why the package needs more hours than agreed" />
              <p className="text-xs text-muted-foreground">
                {reason.trim().length}/{MIN} characters minimum. Recorded with your name in the audit log.
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Only a manager who can override care-start checks can activate above the quote.</p>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={pending}>
            Close
          </Button>
          {refusal?.canOverride ? (
            <Button variant="destructive" disabled={reason.trim().length < MIN || pending} onClick={() => onOverride(reason.trim())} data-testid="quoted-hours-override-submit">
              {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
              Activate above the quote
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
