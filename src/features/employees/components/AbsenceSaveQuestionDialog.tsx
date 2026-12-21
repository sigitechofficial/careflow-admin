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
import { formatOrganisationDay, formatOrganisationTime } from '@/shared/lib/organisation-display-format.store'
import type {
  AbsenceBookedVisitChoice,
  AbsenceOverlapResolution,
  AbsenceSaveQuestion,
} from '@/features/employees/api/employee-absences.api'

const when = (iso: string) => `${formatOrganisationDay(iso)} ${formatOrganisationTime(iso)}`

/**
 * AB-1 / AB-2: what saving an absence needs the office to decide. The overlap choices follow
 * Care policies › Overlapping absences; the visit choices follow Care policies › When an absence
 * is recorded ("ask").
 */
export function AbsenceSaveQuestionDialog({
  question,
  busy,
  onOverlap,
  onVisits,
  onCancel,
  what = 'absence',
}: {
  question: AbsenceSaveQuestion | null
  busy?: boolean
  onOverlap: (resolution: AbsenceOverlapResolution) => void
  onVisits: (choice: AbsenceBookedVisitChoice) => void
  onCancel: () => void
  what?: 'absence' | 'holiday'
}) {
  return (
    <Dialog open={Boolean(question)} onOpenChange={o => !o && onCancel()}>
      <DialogContent size="lg" data-testid="absence-save-question">
        {question?.code === 'ABSENCE_OVERLAP' ? (
          <>
            <DialogHeader>
              <DialogTitle>This overlaps another absence</DialogTitle>
              <DialogDescription>{question.message}</DialogDescription>
            </DialogHeader>
            <DialogBody className="space-y-2">
              <ul className="space-y-1.5 text-sm">
                {question.overlaps.map(o => (
                  <li key={o.id} className="rounded-md border border-border px-3 py-2">
                    <span className="font-medium text-foreground">
                      {o.recordId} · {o.absenceType}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {when(o.fromDateTime)} to {when(o.toDateTime)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {o.fromHoliday
                        ? 'From a holiday booking: change the dates on the holiday to replace part of it.'
                        : `If replaced: ${o.ifReplaced}.`}
                    </span>
                  </li>
                ))}
              </ul>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
                Change the dates
              </Button>
              {question.canSaveAnyway ? (
                <Button type="button" variant="outline" onClick={() => onOverlap('SAVE_ANYWAY')} disabled={busy}>
                  Keep both
                </Button>
              ) : null}
              {question.canReplace ? (
                <Button type="button" onClick={() => onOverlap('REPLACE')} disabled={busy}>
                  Replace the overlapping part
                </Button>
              ) : null}
            </DialogFooter>
          </>
        ) : question?.code === 'ABSENCE_HAS_BOOKED_VISITS' ? (
          <>
            <DialogHeader>
              <DialogTitle>Booked on visits during this {what}</DialogTitle>
              <DialogDescription>{question.message}</DialogDescription>
            </DialogHeader>
            <DialogBody className="space-y-2">
              <ul className="space-y-1 text-sm">
                {question.visits.map(v => (
                  <li key={v.scheduledJobId} className="flex justify-between gap-3">
                    <span className="text-foreground">{v.serviceUserName || v.jobName || 'Visit'}</span>
                    <span className="text-xs tabular-nums text-muted-foreground">{when(v.start)}</span>
                  </li>
                ))}
              </ul>
              {question.total > question.visits.length ? (
                <p className="text-xs text-muted-foreground">
                  and {question.total - question.visits.length} more.
                </p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                Visits they are taken off show as needing a carer on the rota, and they are told in the app.
              </p>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
                Cancel
              </Button>
              <Button type="button" variant="outline" onClick={() => onVisits('KEEP')} disabled={busy}>
                Keep the visits
              </Button>
              <Button type="button" onClick={() => onVisits('UNASSIGN')} disabled={busy}>
                Take them off
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
