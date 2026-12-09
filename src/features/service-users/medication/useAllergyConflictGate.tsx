import * as React from 'react'
import { AlertTriangle } from 'lucide-react'
import { ApiError } from '@/shared/api/api-client'
import { Button } from '@/shared/ui/button'
import { FormField, Textarea } from '@/shared/ui/form-field'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'

/** API 409 when a medicine conflicts with a recorded allergy and the organisation blocks it (JRY-134). */
export const MEDICATION_ALLERGY_CONFLICT_CODE = 'MEDICATION_ALLERGY_CONFLICT'
const OVERRIDE_REASON_MIN_LENGTH = 10

type AllergyMatch = { allergy: string; kind: 'direct' | 'caution'; classLabel: string | null }
type ConflictBody = { code: string; message?: string; matches?: AllergyMatch[]; canOverride?: boolean }

function conflictBody(e: unknown): ConflictBody | null {
  if (!(e instanceof ApiError) || e.status !== 409 || !e.body || typeof e.body !== 'object') return null
  const body = e.body as Partial<ConflictBody>
  return body.code === MEDICATION_ALLERGY_CONFLICT_CODE ? (body as ConflictBody) : null
}

type Pending = {
  conflict: ConflictBody
  resolve: (reason: string | null) => void
}

/**
 * Wraps a medicine save. When the API refuses it for an allergy conflict, shows the matched
 * allergies; a user with the override permission can give a reason and the save is sent again
 * with `allergyOverrideReason`. Resolves `null` when the user cancels.
 */
export function useAllergyConflictGate() {
  const [pending, setPending] = React.useState<Pending | null>(null)
  const [reason, setReason] = React.useState('')
  const [tried, setTried] = React.useState(false)

  const askForReason = React.useCallback(
    (conflict: ConflictBody) =>
      new Promise<string | null>((resolve) => {
        setReason('')
        setTried(false)
        setPending({ conflict, resolve })
      }),
    [],
  )

  const run = React.useCallback(
    async <T,>(attempt: (allergyOverrideReason?: string) => Promise<T>): Promise<T | null> => {
      try {
        return await attempt()
      } catch (e) {
        const conflict = conflictBody(e)
        if (!conflict) throw e
        const given = await askForReason(conflict)
        if (!given) return null
        return await attempt(given)
      }
    },
    [askForReason],
  )

  const close = (value: string | null) => {
    pending?.resolve(value)
    setPending(null)
  }

  const conflict = pending?.conflict
  const tooShort = reason.trim().length < OVERRIDE_REASON_MIN_LENGTH

  const dialog = (
    <Dialog open={!!pending} onOpenChange={(open) => !open && close(null)}>
      <DialogContent className="max-w-lg" data-testid="medication-allergy-conflict-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden />
            Allergy conflict
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3">
          {conflict?.matches?.length ? (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {conflict.matches.map((m) => (
                <li key={`${m.allergy}-${m.kind}`}>
                  {m.kind === 'caution' ? 'Possible cross-sensitivity with ' : 'Recorded allergy: '}
                  <span className="font-medium">{m.allergy}</span>
                  {m.classLabel ? ` (${m.classLabel})` : ''}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-sm text-muted-foreground">{conflict?.message}</p>
          {conflict?.canOverride ? (
            <FormField
              label="Override reason"
              htmlFor="allergy-override-reason"
              required
              hint="Kept in the audit log with your name. For example, the prescriber confirmed it is safe."
              error={tried && tooShort ? `Give a reason of at least ${OVERRIDE_REASON_MIN_LENGTH} characters` : undefined}
            >
              <Textarea
                id="allergy-override-reason"
                rows={3}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </FormField>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(null)}>
            {conflict?.canOverride ? 'Cancel' : 'Close'}
          </Button>
          {conflict?.canOverride ? (
            <Button
              variant="destructive"
              onClick={() => {
                setTried(true)
                if (!tooShort) close(reason.trim())
              }}
            >
              Prescribe anyway
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  return { run, dialog }
}
