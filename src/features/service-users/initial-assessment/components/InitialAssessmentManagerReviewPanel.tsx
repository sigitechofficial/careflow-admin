import { FileCode2, FileDown, Loader2, MapPinned } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/form-field'
import { InitialAssessmentTextarea as Textarea } from '@/features/service-users/initial-assessment/components/InitialAssessmentTextarea'
import { cn } from '@/shared/lib/utils'
import type { InitialAssessmentSubmission } from '@/features/service-users/initial-assessment/types'
import type { InitialAssessmentReviewCheck } from '@/features/service-users/initial-assessment/api'
import * as React from 'react'
import { parseSubmissionMetadata } from '@/features/service-users/initial-assessment/utils/submission-metadata'
import {
  formatInitialAssessmentDateTime,
  formatRichTextForDisplay,
} from '@/features/service-users/initial-assessment/utils/submission-display'

type Props = {
  serviceUserId?: string
  submission: InitialAssessmentSubmission | null | undefined
  reviewNotes: string
  onReviewNotesChange: (v: string) => void
  approvedForCareStart: boolean
  onApprovedForCareStartChange: (v: boolean) => void
  careStartConditions: string
  onCareStartConditionsChange: (v: string) => void
  canReview: boolean
  canReopen: boolean
  reviewing?: boolean
  /** DOM Care has no weekly contracted hours — the visit plan draft will be skipped (review still allowed). */
  weeklyHoursMissing?: boolean
  /** A3: what is missing, what blocks care and whether you may review (from the API). */
  reviewCheck?: InitialAssessmentReviewCheck | null
  /** A3: send it back to the assessor with a reason (back to In progress). */
  onReturnToAssessor?: (reason: string) => Promise<void> | void
  returning?: boolean
  onApprove: () => void
  onArchive: () => void
  onReopen: () => void
  canExport?: boolean
  onExportHtml?: () => void
  onExportPdf?: () => void
}

export function InitialAssessmentManagerReviewPanel({
  serviceUserId,
  submission,
  reviewNotes,
  onReviewNotesChange,
  approvedForCareStart,
  onApprovedForCareStartChange,
  careStartConditions,
  onCareStartConditionsChange,
  canReview,
  canReopen,
  reviewing,
  weeklyHoursMissing,
  reviewCheck,
  onReturnToAssessor,
  returning = false,
  onApprove,
  onArchive,
  onReopen,
  canExport = false,
  onExportHtml,
  onExportPdf,
}: Props) {
  if (!submission) {
    return (
      <p className="rounded-lg border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">
        Select a submission to review.
      </p>
    )
  }

  return (
    <ReviewPanelBody
      {...{
        serviceUserId,
        submission,
        reviewNotes,
        onReviewNotesChange,
        approvedForCareStart,
        onApprovedForCareStartChange,
        careStartConditions,
        onCareStartConditionsChange,
        canReview,
        canReopen,
        reviewing,
        weeklyHoursMissing,
        reviewCheck,
        onReturnToAssessor,
        returning,
        onApprove,
        onArchive,
        onReopen,
        canExport,
        onExportHtml,
        onExportPdf,
      }}
    />
  )
}

const RETURN_REASON_MIN = 10

/** The latest reason a manager gave when returning this assessment to the assessor. */
function returnedToAssessorReason(submission: InitialAssessmentSubmission): string | null {
  const meta = submission.metadata as Record<string, unknown> | null | undefined
  const returned = meta?.returnedToAssessor as { reason?: unknown } | undefined
  return typeof returned?.reason === 'string' && returned.reason.trim() ? returned.reason.trim() : null
}

function ReviewPanelBody({
  serviceUserId,
  submission,
  reviewNotes,
  onReviewNotesChange,
  approvedForCareStart,
  onApprovedForCareStartChange,
  careStartConditions,
  onCareStartConditionsChange,
  canReview,
  canReopen,
  reviewing,
  weeklyHoursMissing,
  reviewCheck,
  onReturnToAssessor,
  returning,
  onApprove,
  onArchive,
  onReopen,
  canExport = false,
  onExportHtml,
  onExportPdf,
}: Props & { submission: InitialAssessmentSubmission }) {
  const [returnOpen, setReturnOpen] = React.useState(false)
  const [returnReason, setReturnReason] = React.useState('')
  const status = submission.status
  const careBlocked = (reviewCheck?.careActivationBlockers.length ?? 0) > 0
  const reviewRefused = reviewCheck ? !reviewCheck.canMarkReviewed : false
  const { managerReviewRequired, approvedForCareStart: savedApproval, careStartConditions: savedConditions } =
    parseSubmissionMetadata(submission)

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold">Manager review</h3>
          {managerReviewRequired ? (
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs font-semibold',
                'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
              )}
            >
              Manager review required
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Status: <strong>{status.replace('_', ' ')}</strong>
          {submission.submittedAt ? (
            <> · Submitted {formatInitialAssessmentDateTime(submission.submittedAt)}</>
          ) : null}
        </p>

        {status === 'SUBMITTED' && reviewCheck ? (
          <div className="mt-4 space-y-2" data-testid="ia-review-check">
            {reviewCheck.submittedWithIncompleteFields || reviewCheck.incompleteItems.length > 0 ? (
              <div
                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
                role="status"
              >
                <p className="font-semibold">
                  {reviewCheck.submittedWithIncompleteFields ? 'Submitted incomplete' : 'Incomplete'}:{' '}
                  {reviewCheck.incompleteItems.length} item{reviewCheck.incompleteItems.length === 1 ? '' : 's'} missing
                </p>
                {reviewCheck.incompleteItems.length ? (
                  <ul className="mt-1 max-h-48 list-disc space-y-0.5 overflow-y-auto pl-4">
                    {reviewCheck.incompleteItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            {careBlocked ? (
              <div
                className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive"
                role="alert"
              >
                <p className="font-semibold">Care can’t start yet</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {reviewCheck.careActivationBlockers.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {reviewCheck.submittedByName ? (
              <p className="text-xs text-muted-foreground">
                Submitted by {reviewCheck.youSubmittedIt ? 'you' : reviewCheck.submittedByName}
              </p>
            ) : null}
            {reviewRefused && reviewCheck.markReviewedRefusal ? (
              <p className="text-xs font-medium text-amber-900 dark:text-amber-200">{reviewCheck.markReviewedRefusal}</p>
            ) : null}
          </div>
        ) : null}

        {status === 'SUBMITTED' && canReview ? (
          <div className="mt-4 space-y-3">
            <div>
              <Label htmlFor="ia-review-notes">Review notes</Label>
              <Textarea
                id="ia-review-notes"
                rows={4}
                className="mt-1"
                value={reviewNotes}
                onChange={(e) => onReviewNotesChange(e.target.value)}
                placeholder="Sign-off comments, actions required, or return reasons…"
              />
            </div>
            <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-3 dark:border-teal-900 dark:bg-teal-950/30">
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={approvedForCareStart && !careBlocked}
                  disabled={careBlocked || reviewRefused}
                  onChange={(e) => onApprovedForCareStartChange(e.target.checked)}
                />
                <span>
                  <span className="font-medium">Approve care package activation</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {careBlocked
                      ? 'Not available while the assessment blocks care (see above). Return it to the assessor to fix.'
                      : 'Required before domiciliary care visits can be activated for this service user.'}
                  </span>
                </span>
              </label>
              {approvedForCareStart && weeklyHoursMissing ? (
                <p
                  className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                  data-testid="ia-review-weekly-hours-warning"
                >
                  Weekly contracted hours are not set in DOM Care, so the visit plan draft will not be created yet. You
                  can still mark this reviewed — add the hours in DOM Care, then create the visit plan.
                </p>
              ) : null}
              {approvedForCareStart ? (
                <div className="mt-3">
                  <Label htmlFor="ia-care-conditions" className="text-xs">
                    Conditions (optional)
                  </Label>
                  <Textarea
                    id="ia-care-conditions"
                    rows={2}
                    className="mt-1"
                    value={careStartConditions}
                    onChange={(e) => onCareStartConditionsChange(e.target.value)}
                    placeholder="e.g. Double-up visits for first 2 weeks, equipment delivery pending…"
                  />
                </div>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={onApprove}
                disabled={reviewing || reviewRefused || (approvedForCareStart && careBlocked)}
              >
                {reviewing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Mark reviewed
              </Button>
              {onReturnToAssessor ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setReturnOpen((v) => !v)}
                  disabled={reviewing || returning}
                  aria-expanded={returnOpen}
                >
                  Return to assessor
                </Button>
              ) : null}
              <Button type="button" variant="outline" onClick={onArchive} disabled={reviewing}>
                Archive
              </Button>
            </div>
            {returnOpen && onReturnToAssessor ? (
              <div className="space-y-2 rounded-lg border border-border p-3" data-testid="ia-return-to-assessor">
                <Label htmlFor="ia-return-reason">What does the assessor need to fix?</Label>
                <Textarea
                  id="ia-return-reason"
                  rows={3}
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="e.g. Consent section and assessor sign-off are blank."
                />
                <p className="text-xs text-muted-foreground">
                  The assessment goes back to In progress with your reason, and the assessor is told.
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={returning || returnReason.trim().length < RETURN_REASON_MIN}
                    onClick={() =>
                      void Promise.resolve(onReturnToAssessor(returnReason.trim())).then(() => {
                        setReturnOpen(false)
                        setReturnReason('')
                      })
                    }
                  >
                    {returning ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Send back
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setReturnOpen(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {status === 'REVIEWED' ? (
          <div className="mt-4 space-y-2 text-sm">
            {submission.reviewNotes ? (
              <p>
                <span className="font-medium">Review notes:</span>{' '}
                {formatRichTextForDisplay(submission.reviewNotes)}
              </p>
            ) : null}
            <p>
              <span className="font-medium">Approved for care start:</span>{' '}
              {savedApproval ? 'Yes' : 'No'}
            </p>
            {savedConditions ? (
              <p className="text-muted-foreground">
                <span className="font-medium text-foreground">Conditions:</span>{' '}
                {formatRichTextForDisplay(savedConditions)}
              </p>
            ) : null}
            {submission.reviewedAt ? (
              <p className="text-muted-foreground">
                Reviewed {formatInitialAssessmentDateTime(submission.reviewedAt)}
              </p>
            ) : null}
            {savedApproval && serviceUserId ? (
              <div className="mt-3 rounded-lg border border-teal-200 bg-teal-50/50 p-3 dark:border-teal-900 dark:bg-teal-950/30">
                <p className="text-xs text-muted-foreground">
                  Care package approved — configure the authorised visit pattern and activate when ready.
                </p>
                <Link
                  to="/service-users/$serviceUserId/visit-plan"
                  params={{ serviceUserId }}
                  className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-teal-900 underline-offset-2 hover:underline dark:text-teal-100"
                >
                  <MapPinned className="h-4 w-4" aria-hidden />
                  Open visit plan
                </Link>
              </div>
            ) : null}
            {canReopen ? (
              <Button type="button" variant="outline" size="sm" className="mt-2" onClick={onReopen}>
                Reopen for edits
              </Button>
            ) : null}
          </div>
        ) : null}

        {status !== 'SUBMITTED' && status !== 'REVIEWED' ? (
          <>
            {returnedToAssessorReason(submission) ? (
              <p
                className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
                data-testid="ia-returned-reason"
              >
                <span className="font-semibold">Returned to the assessor:</span> {returnedToAssessorReason(submission)}
              </p>
            ) : null}
            <p className="mt-4 text-sm text-muted-foreground">
              Manager review is available after the assessment is submitted.
            </p>
          </>
        ) : null}
      </div>

      {canExport && onExportHtml && onExportPdf ? (
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <h3 className="text-sm font-semibold">Export full assessment</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Download the complete assessment with all answered questions, clinical summaries, risks, actions,
            sign-off, and manager review. HTML can be opened in a browser or archived; PDF is print-ready.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={onExportHtml}>
              <FileCode2 className="mr-2 h-4 w-4" />
              Preview HTML
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={onExportPdf}>
              <FileDown className="mr-2 h-4 w-4" />
              Export PDF
            </Button>
          </div>
        </div>
      ) : null}

      <div className="rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
        <p className="font-semibold text-foreground">Workflow</p>
        <p className="mt-1">
          Draft → In progress → Submitted → Reviewed (with care start approval) → Care package activation.
          Return to assessor sends a submitted assessment back to In progress with a reason. Reopen returns a
          reviewed submission to In progress.
        </p>
      </div>
    </div>
  )
}
