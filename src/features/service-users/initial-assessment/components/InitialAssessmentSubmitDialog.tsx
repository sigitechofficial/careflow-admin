import * as React from 'react'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/utils'
import type { HubTabId } from '@/features/service-users/initial-assessment/components/InitialAssessmentHubTabs'
import {
  isSkippableIncompleteBlock,
  type ValidationIssue,
} from '@/features/service-users/initial-assessment/utils/submit-validation'
import type { InitialAssessmentFlaggedItem } from '@/features/service-users/initial-assessment/types'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  blocks: ValidationIssue[]
  warnings: ValidationIssue[]
  canSubmit: boolean
  canSubmitIncomplete?: boolean
  /** Settings › General › Pre-assessment: consent / sign-off may be skipped on an incomplete submit. */
  allowWithoutConsentAndSignOff?: boolean
  submitting?: boolean
  validating?: boolean
  flaggedRiskCount?: number
  carePlanTriggerCount?: number
  /** The answers that triggered a care plan, listed under the count. */
  carePlanTriggers?: InitialAssessmentFlaggedItem[]
  /** Label for the tab a trigger's question is on (e.g. "Tab 5"). */
  triggerTabLabel?: (trigger: InitialAssessmentFlaggedItem) => string
  onGoToTrigger?: (trigger: InitialAssessmentFlaggedItem) => void
  openActionsCount?: number
  onGoToSection: (sectionNumber: number, message?: string) => void
  /** Label for the tab an issue lives on (e.g. "Tab 14"); falls back to the § number. */
  issueTabLabel?: (issue: ValidationIssue) => string
  /** Issue text as shown to the assessor (field issues use the form's question wording). */
  issueMessage?: (issue: ValidationIssue) => string
  onGoToHubTab?: (tab: HubTabId) => void
  onConfirm: () => void
  onConfirmIncomplete?: () => void
}

export function InitialAssessmentSubmitDialog({
  open,
  onOpenChange,
  blocks,
  warnings,
  canSubmit,
  canSubmitIncomplete = false,
  allowWithoutConsentAndSignOff = false,
  submitting,
  validating,
  flaggedRiskCount,
  carePlanTriggerCount,
  carePlanTriggers,
  triggerTabLabel,
  onGoToTrigger,
  openActionsCount,
  onGoToSection,
  issueTabLabel,
  issueMessage,
  onGoToHubTab,
  onConfirm,
  onConfirmIncomplete,
}: Props) {
  // Going to an issue moves focus into that field — stop the dialog handing focus back to the
  // "Submit for review" button as it closes.
  const goingToIssueRef = React.useRef(false)
  const goToSection = (sectionNumber: number, message: string) => {
    goingToIssueRef.current = true
    onGoToSection(sectionNumber, message)
  }

  const skippableBlocks = blocks.filter((b) => isSkippableIncompleteBlock(b, allowWithoutConsentAndSignOff))
  const hardBlocks = blocks.filter((b) => !isSkippableIncompleteBlock(b, allowWithoutConsentAndSignOff))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="xl"
        onOpenAutoFocus={() => {
          goingToIssueRef.current = false
        }}
        onCloseAutoFocus={(event) => {
          if (goingToIssueRef.current) event.preventDefault()
          goingToIssueRef.current = false
        }}
      >
        <DialogHeader>
          <DialogTitle>Submit for manager review</DialogTitle>
        </DialogHeader>
        <DialogBody className="max-h-[72vh] space-y-4 overflow-y-auto pe-1">
          {validating ? (
            <p className="text-sm text-muted-foreground">Checking submission rules…</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {hardBlocks.length ? (
              <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-900">
                {hardBlocks.length} must fix
              </span>
            ) : blocks.length ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
                {skippableBlocks.length} incomplete field{skippableBlocks.length === 1 ? '' : 's'}
              </span>
            ) : (
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900">
                No blocking issues
              </span>
            )}
            {warnings.length ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
                {warnings.length} warning{warnings.length > 1 ? 's' : ''}
              </span>
            ) : null}
          </div>

          {(flaggedRiskCount != null || carePlanTriggerCount != null || openActionsCount != null) && !validating ? (
            <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">On submit</p>
              <ul className="mt-1 list-inside list-disc space-y-0.5">
                {flaggedRiskCount != null && flaggedRiskCount > 0 ? (
                  <li>{flaggedRiskCount} flagged risk{flaggedRiskCount > 1 ? 's' : ''} will sync to the risk matrix</li>
                ) : null}
                {carePlanTriggerCount != null && carePlanTriggerCount > 0 ? (
                  <li>
                    {carePlanTriggerCount} care plan trigger{carePlanTriggerCount > 1 ? 's' : ''} identified
                    {carePlanTriggers?.length ? (
                      <ul
                        className="ms-5 mt-1 max-h-48 space-y-1 overflow-y-auto rounded-md border border-teal-200 bg-teal-50/60 p-2 text-teal-950 dark:border-teal-900 dark:bg-teal-950/30 dark:text-teal-100"
                        data-testid="ia-submit-care-plan-triggers"
                      >
                        {carePlanTriggers.map((t) => (
                          <li key={t.answerId} className="flex flex-wrap items-baseline gap-x-2">
                            <span>{t.questionText}</span>
                            {t.section?.carePlanArea ? (
                              <span className="text-xs text-muted-foreground">{t.section.carePlanArea}</span>
                            ) : null}
                            {onGoToTrigger ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="link"
                                className="h-auto p-0 text-teal-800 dark:text-teal-300"
                                onClick={() => onGoToTrigger(t)}
                              >
                                {triggerTabLabel?.(t) ?? 'Go to question'}
                              </Button>
                            ) : null}
                          </li>
                        ))}
                        {carePlanTriggerCount > carePlanTriggers.length ? (
                          <li className="text-muted-foreground">
                            +{carePlanTriggerCount - carePlanTriggers.length} more
                          </li>
                        ) : null}
                      </ul>
                    ) : null}
                  </li>
                ) : null}
                {openActionsCount != null && openActionsCount > 0 ? (
                  <li>{openActionsCount} open action{openActionsCount > 1 ? 's' : ''} on the register</li>
                ) : null}
                {(flaggedRiskCount ?? 0) === 0 && (carePlanTriggerCount ?? 0) === 0 && (openActionsCount ?? 0) === 0 ? (
                  <li>Action register and risk matrix will be auto-generated from flagged answers</li>
                ) : null}
              </ul>
            </div>
          ) : null}

          {hardBlocks.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-red-800">Must fix before submit</p>
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-3">
                {hardBlocks.map((b, i) => (
                  <li
                    key={`hard-${b.sectionNumber}-${i}`}
                    className="flex flex-col rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900"
                  >
                    <span className="leading-snug">{issueMessage?.(b) ?? b.message}</span>
                    {b.hubTab && onGoToHubTab ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="mt-3 w-fit bg-white/80"
                        onClick={() => onGoToHubTab(b.hubTab!)}
                      >
                        Open Waterlow
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="mt-3 w-fit bg-white/80"
                        onClick={() => goToSection(b.sectionNumber, b.message)}
                      >
                        {issueTabLabel ? `Go to ${issueTabLabel(b)}` : 'Go to section'}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {skippableBlocks.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-amber-900">
                {canSubmitIncomplete
                  ? 'Incomplete — you can submit without these'
                  : 'Missing required information'}
              </p>
              <ul className="max-h-48 space-y-1 overflow-y-auto rounded-md border border-amber-200 bg-amber-50/80 p-3 text-sm text-amber-950">
                {skippableBlocks.map((b, i) => (
                  <li key={`skip-${b.sectionNumber}-${i}`} className="flex flex-wrap items-baseline gap-2">
                    <span>{issueMessage?.(b) ?? b.message}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="link"
                      className="h-auto p-0 text-amber-900"
                      onClick={() => goToSection(b.sectionNumber, b.message)}
                    >
                      {issueTabLabel?.(b) ?? `Section ${b.sectionNumber}`}
                    </Button>
                  </li>
                ))}
              </ul>
              {canSubmitIncomplete ? (
                <p className="text-xs text-muted-foreground">
                  Use &quot;Submit incomplete assessment&quot; to send for manager review without answering the
                  items above. Safety rules (for example consent declined) still cannot be overridden.
                </p>
              ) : null}
            </div>
          ) : null}

          {warnings.length > 0 ? (
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Warnings (can still submit)</p>
              {warnings.map((w, i) => (
                <p key={`${w.sectionNumber}-${i}`} className={cn('text-sm text-amber-800')}>
                  {w.message}
                </p>
              ))}
            </div>
          ) : null}

          {!blocks.length && !warnings.length ? (
            <p className="text-sm text-emerald-800">
              All required checks passed. Submitting will lock answers until manager review completes or the
              assessment is reopened.
            </p>
          ) : null}
        </DialogBody>
        <DialogFooter className="flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Back to assessment
          </Button>
          {canSubmitIncomplete && onConfirmIncomplete ? (
            <Button
              type="button"
              variant="secondary"
              disabled={submitting || validating}
              onClick={onConfirmIncomplete}
            >
              Submit incomplete assessment
            </Button>
          ) : null}
          <Button type="button" disabled={!canSubmit || submitting || validating} onClick={onConfirm}>
            Submit for manager review
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
