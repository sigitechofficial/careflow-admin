import { useNavigate } from '@tanstack/react-router'
import { ClipboardList, Loader2 } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { useAuthStore } from '@/features/auth/store'
import { toastApiError } from '@/shared/lib/toast'
import { useStartEnquiryInitialAssessment } from '@/features/crm/hooks/useCrm'
import type { Enquiry } from '@/features/crm/types/crm.types'

import { formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'
import { useEnquiryDuplicatePrompt } from '@/features/crm/components/EnquiryDuplicatePerson'
const fmtDateTime = (iso: string) => formatOrganisationDateTime(iso)

const IA_STATUS: Record<NonNullable<Enquiry['initialAssessment']>['status'], { label: string; className: string }> = {
  DRAFT: { label: 'Draft', className: 'bg-muted text-muted-foreground' },
  IN_PROGRESS: { label: 'In progress', className: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200' },
  SUBMITTED: { label: 'Submitted · awaiting review', className: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200' },
  REVIEWED: { label: 'Reviewed', className: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200' },
}

/** A4: linked to a person already in care (not a Pre-admission record made for this enquiry). */
export function isExistingClient(enquiry: Enquiry): boolean {
  const code = enquiry.convertedServiceUser?.statusCode ?? null
  return Boolean(enquiry.convertedServiceUserId && code && code !== 'PRE_ADMISSION')
}

/** Start, continue or open the enquiry's full initial assessment (also used by the page header). */
export function useInitialAssessmentAction(enquiry: Enquiry, canManage: boolean) {
  const navigate = useNavigate()
  const can = useAuthStore(s => s.can)
  const start = useStartEnquiryInitialAssessment(enquiry.id)
  // A4: a likely existing person is offered for linking before a second record is made.
  const duplicates = useEnquiryDuplicatePrompt(enquiry.id)
  const ia = enquiry.initialAssessment
  const serviceUserId = enquiry.convertedServiceUserId
  const canOpen = Boolean(serviceUserId) && (can('service_users.initial_assessment.read') || can('service_users.read'))
  // A4: a referral linked to someone already in care leads to their reassessment (a new
  // assessment on the existing record), never a new admission.
  const existingClient = isExistingClient(enquiry)
  const unfinished = Boolean(ia && (ia.status === 'DRAFT' || ia.status === 'IN_PROGRESS' || ia.status === 'SUBMITTED'))
  const canAssess = can('service_users.initial_assessment.create') || can('service_users.update')
  const startsReassessment = existingClient && !unfinished && canManage && canAssess
  const canStart = (!serviceUserId && canManage && can('service_users.create') && canAssess) || startsReassessment

  const open = (id: string) => navigate({ to: '/service-users/initial-assessment', search: { serviceUserId: id } })
  const onClick = () => {
    if (serviceUserId && !startsReassessment) {
      void open(serviceUserId)
      return
    }
    const run = (confirmDuplicate: boolean) =>
      start.mutate(confirmDuplicate ? { confirmDuplicate: true } : undefined, {
        onSuccess: res => void open(res.serviceUserId),
        onError: err => {
          if (duplicates.handle(err, run)) return
          toastApiError(err, 'Could not start the initial assessment')
        },
      })
    run(false)
  }

  const label = startsReassessment
    ? 'Start reassessment'
    : !ia
    ? serviceUserId
      ? 'Open initial assessment'
      : 'Start full initial assessment'
    : ia.status === 'DRAFT' || ia.status === 'IN_PROGRESS'
      ? 'Continue initial assessment'
      : 'View initial assessment'

  return { visible: canOpen || canStart, label, pending: start.isPending, onClick, prompt: duplicates.prompt }
}

/**
 * The full initial assessment (the same one a service user has). It is kept on a service user, so
 * an enquiry without one first gets a Pre-admission service user made from its details.
 */
export function EnquiryInitialAssessment({ enquiry, canManage }: { enquiry: Enquiry; canManage: boolean }) {
  const { visible, label, pending, onClick, prompt } = useInitialAssessmentAction(enquiry, canManage)
  const ia = enquiry.initialAssessment
  const serviceUserId = enquiry.convertedServiceUserId

  return (
    <div className="mt-3 rounded-lg border border-border bg-muted/30 p-3" data-testid="crm-enquiry-initial-assessment">
      <div className="flex flex-wrap items-center gap-2">
        <ClipboardList className="h-4 w-4 text-muted-foreground" aria-hidden />
        <p className="text-sm font-medium">Full initial assessment</p>
        {ia ? (
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${IA_STATUS[ia.status].className}`}>
            {IA_STATUS[ia.status].label}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Not started</span>
        )}
      </div>
      {ia ? <p className="mt-1 text-xs text-muted-foreground">Last updated {fmtDateTime(ia.updatedAt)}</p> : null}
      {!serviceUserId ? (
        <p className="mt-1 text-xs text-muted-foreground">
          The same assessment as on a service user. Starting it makes a Pre-admission service user from this
          enquiry; the enquiry stays at its stage.
        </p>
      ) : null}
      {isExistingClient(enquiry) ? (
        <div className="mt-2 rounded-md border border-sky-200 bg-sky-50 p-2 text-xs text-sky-950 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100" data-testid="crm-existing-client-next-steps">
          <p className="font-medium">
            Already in care ({enquiry.convertedServiceUser?.statusName ?? 'existing service user'}): this referral is a
            review of their care, not a new admission.
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            <li>Reassess them here. Their status and records stay as they are.</li>
            <li>When the reassessment is submitted, the care plans it affects are flagged for review on their record.</li>
            <li>
              If the hours asked for change, make a new quote on this enquiry. Once accepted, it becomes a draft
              care package next to their current one, which is not touched.
            </li>
          </ul>
        </div>
      ) : null}
      {visible ? (
        <Button type="button" size="sm" variant="outline" className="mt-2" disabled={pending} onClick={onClick}>
          {pending ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
          {label}
        </Button>
      ) : null}
      {prompt}
    </div>
  )
}
