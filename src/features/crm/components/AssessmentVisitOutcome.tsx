import * as React from 'react'
import { CalendarX2, CheckCircle2 } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { useRecordAssessmentOutcome } from '@/features/crm/hooks/useCrm'
import type { Enquiry } from '@/features/crm/types/crm.types'

/**
 * RP-09: a booked assessment visit is not an assessment. Once the visit time has passed, staff
 * record what happened: attended (then the initial assessment is submitted) or it did not happen,
 * which asks for a new booking. The assessment counts as done only from the initial assessment.
 */
export function AssessmentVisitOutcome({
  enquiry,
  canManage,
  onRebook,
  now = new Date(),
}: {
  enquiry: Enquiry
  canManage: boolean
  onRebook?: () => void
  now?: Date
}) {
  const record = useRecordAssessmentOutcome(enquiry.id)
  const [note, setNote] = React.useState('')
  if (!enquiry.assessmentAt) return null
  const passed = new Date(enquiry.assessmentAt).getTime() <= now.getTime()
  const decided = enquiry.stage === 'WON' || enquiry.stage === 'LOST'

  if (enquiry.assessmentOutcome === 'ATTENDED') {
    return (
      <p className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400" data-testid="assessment-visit-attended">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Visit attended. The assessment counts once the initial assessment is submitted.
      </p>
    )
  }
  if (enquiry.assessmentOutcome === 'NO_SHOW') {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs text-red-700 dark:text-red-400" data-testid="assessment-visit-no-show">
        <CalendarX2 className="h-3.5 w-3.5" aria-hidden />
        The visit did not happen{enquiry.assessmentOutcomeNote ? ` (${enquiry.assessmentOutcomeNote})` : ''}. Book it again.
        {canManage && onRebook ? (
          <Button size="sm" variant="outline" className="h-7" onClick={onRebook}>
            Book again
          </Button>
        ) : null}
      </div>
    )
  }
  if (!passed || decided) return null
  const submit = (outcome: 'ATTENDED' | 'NO_SHOW') =>
    record.mutate(
      { outcome, ...(note.trim() ? { note: note.trim() } : {}) },
      {
        onSuccess: () => toastSuccess(outcome === 'ATTENDED' ? 'Visit recorded as attended' : 'Visit recorded as not happened: book it again'),
        onError: (e) => toastApiError(e, 'Could not record the visit'),
      },
    )
  return (
    <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs dark:border-amber-900 dark:bg-amber-950/30" data-testid="assessment-visit-outcome-due">
      <p className="font-medium text-amber-800 dark:text-amber-300">The visit time has passed: record what happened.</p>
      {canManage ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input className="h-7 flex-1 text-xs" placeholder="Note (optional)" aria-label="Visit note" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button size="sm" className="h-7" disabled={record.isPending} onClick={() => submit('ATTENDED')} data-testid="assessment-visit-attended-button">
            Attended
          </Button>
          <Button size="sm" variant="outline" className="h-7" disabled={record.isPending} onClick={() => submit('NO_SHOW')} data-testid="assessment-visit-no-show-button">
            Did not happen
          </Button>
        </div>
      ) : null}
    </div>
  )
}
