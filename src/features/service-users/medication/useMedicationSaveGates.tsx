import * as React from 'react'
import { AlertTriangle, CalendarX } from 'lucide-react'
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
/** API 409 when a dose time falls in no visit and the organisation blocks it (JRY-144). */
export const MEDICATION_DOSE_NOT_ON_A_VISIT_CODE = 'MEDICATION_DOSE_NOT_ON_A_VISIT'
const MIN_LENGTH = 10

type AllergyMatch = { allergy: string; kind: 'direct' | 'caution'; classLabel: string | null }
type UncoveredDose = { dueTime: string; uncoveredDays: string[] }
export type DoseCoverageResolution = 'FAMILY_OR_SELF' | 'VISIT_TO_BE_ADDED'

type Conflict =
  | { code: typeof MEDICATION_ALLERGY_CONFLICT_CODE; message?: string; matches?: AllergyMatch[]; canOverride?: boolean }
  | { code: typeof MEDICATION_DOSE_NOT_ON_A_VISIT_CODE; message?: string; uncovered?: UncoveredDose[] }

/** Extra fields the API asks for; spread them into the save body. */
export type MedicationSaveExtras = {
  allergyOverrideReason?: string
  doseCoverageResolution?: DoseCoverageResolution
  doseCoverageNote?: string
}

function conflictOf(e: unknown): Conflict | null {
  if (!(e instanceof ApiError) || e.status !== 409 || !e.body || typeof e.body !== 'object') return null
  const code = (e.body as { code?: unknown }).code
  return code === MEDICATION_ALLERGY_CONFLICT_CODE || code === MEDICATION_DOSE_NOT_ON_A_VISIT_CODE
    ? (e.body as Conflict)
    : null
}

const RESOLUTION_LABELS: Record<DoseCoverageResolution, string> = {
  FAMILY_OR_SELF: 'Family or the person themselves give these doses',
  VISIT_TO_BE_ADDED: 'The office will add a visit at this time',
}

const dayList = (days: string[]) =>
  days.length === 7 ? 'every day' : days.map(d => d.charAt(0) + d.slice(1).toLowerCase()).join(', ')

/**
 * Wraps a medicine save. When the API refuses it for an allergy conflict (JRY-134) or for dose
 * times no visit covers (JRY-144), asks the user for what the API needs and sends the save again
 * with those fields. Resolves `null` when the user cancels.
 */
export function useMedicationSaveGates() {
  const [pending, setPending] = React.useState<{ conflict: Conflict; resolve: (v: MedicationSaveExtras | null) => void } | null>(null)
  const [text, setText] = React.useState('')
  const [resolution, setResolution] = React.useState<DoseCoverageResolution | null>(null)
  const [tried, setTried] = React.useState(false)

  const ask = React.useCallback(
    (conflict: Conflict) =>
      new Promise<MedicationSaveExtras | null>(resolve => {
        setText('')
        setResolution(null)
        setTried(false)
        setPending({ conflict, resolve })
      }),
    [],
  )

  const run = React.useCallback(
    async <T,>(attempt: (extras: MedicationSaveExtras) => Promise<T>): Promise<T | null> => {
      let extras: MedicationSaveExtras = {}
      // One answer per gate; a third refusal is a real error, not a prompt.
      for (let round = 0; round < 3; round++) {
        try {
          return await attempt(extras)
        } catch (e) {
          const conflict = conflictOf(e)
          if (!conflict || round === 2) throw e
          const answer = await ask(conflict)
          if (!answer) return null
          extras = { ...extras, ...answer }
        }
      }
      return null
    },
    [ask],
  )

  const close = (value: MedicationSaveExtras | null) => {
    pending?.resolve(value)
    setPending(null)
  }

  const conflict = pending?.conflict
  const isAllergy = conflict?.code === MEDICATION_ALLERGY_CONFLICT_CODE
  const canAnswer = conflict ? (conflict.code === MEDICATION_ALLERGY_CONFLICT_CODE ? !!conflict.canOverride : true) : false
  const tooShort = text.trim().length < MIN_LENGTH

  const submit = () => {
    setTried(true)
    if (tooShort) return
    if (isAllergy) close({ allergyOverrideReason: text.trim() })
    else if (resolution) close({ doseCoverageResolution: resolution, doseCoverageNote: text.trim() })
  }

  const dialog = (
    <Dialog open={!!pending} onOpenChange={open => !open && close(null)}>
      <DialogContent className="max-w-lg" data-testid="medication-save-gate-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isAllergy ? (
              <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden />
            ) : (
              <CalendarX className="h-5 w-5 text-amber-600" aria-hidden />
            )}
            {isAllergy ? 'Allergy conflict' : 'Dose times with no visit'}
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3">
          {conflict?.code === MEDICATION_ALLERGY_CONFLICT_CODE && conflict.matches?.length ? (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {conflict.matches.map(m => (
                <li key={`${m.allergy}-${m.kind}`}>
                  {m.kind === 'caution' ? 'Possible cross-sensitivity with ' : 'Recorded allergy: '}
                  <span className="font-medium">{m.allergy}</span>
                  {m.classLabel ? ` (${m.classLabel})` : ''}
                </li>
              ))}
            </ul>
          ) : null}
          {conflict?.code === MEDICATION_DOSE_NOT_ON_A_VISIT_CODE && conflict.uncovered?.length ? (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {conflict.uncovered.map(u => (
                <li key={u.dueTime}>
                  <span className="font-medium tabular-nums">{u.dueTime}</span>: no visit on {dayList(u.uncoveredDays)}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-sm text-muted-foreground">
            {isAllergy
              ? conflict?.message
              : 'No carer will see these doses. Cancel to move the time into a visit, or say how they will be given. The MAR shows them as not on a visit.'}
          </p>
          {!isAllergy && conflict ? (
            <fieldset className="space-y-2" aria-label="How these doses will be given">
              {(Object.keys(RESOLUTION_LABELS) as DoseCoverageResolution[]).map(r => (
                <label key={r} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="dose-coverage-resolution"
                    value={r}
                    checked={resolution === r}
                    onChange={() => setResolution(r)}
                  />
                  {RESOLUTION_LABELS[r]}
                </label>
              ))}
              {tried && !resolution ? <p className="text-sm text-destructive">Choose how these doses will be given</p> : null}
            </fieldset>
          ) : null}
          {canAnswer ? (
            <FormField
              label={isAllergy ? 'Override reason' : 'Note'}
              htmlFor="medication-save-gate-text"
              required
              hint={
                isAllergy
                  ? 'Kept in the audit log with your name. For example, the prescriber confirmed it is safe.'
                  : 'Who gives these doses, or when the visit will be added. Kept on the medicine and in the audit log.'
              }
              error={tried && tooShort ? `Give a reason of at least ${MIN_LENGTH} characters` : undefined}
            >
              <Textarea
                id="medication-save-gate-text"
                rows={3}
                maxLength={500}
                value={text}
                onChange={e => setText(e.target.value)}
              />
            </FormField>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(null)}>
            {canAnswer ? 'Cancel' : 'Close'}
          </Button>
          {canAnswer ? (
            <Button variant={isAllergy ? 'destructive' : 'default'} onClick={submit}>
              {isAllergy ? 'Prescribe anyway' : 'Save with this note'}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  return { run, dialog }
}
