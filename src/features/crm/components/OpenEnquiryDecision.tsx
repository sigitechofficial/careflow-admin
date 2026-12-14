import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Textarea } from '@/shared/ui/form-field'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import { STAGE_LABELS } from '@/features/crm/crm-labels'
import type { EnquiryStage } from '@/features/crm/types/crm.types'

export type OpenEnquiryRef = {
  id: string
  referenceNumber: string
  stage: EnquiryStage | string
  openedAt: string
  match: string
}

/** "This person's referral is already in our system: ENQ-…, opened …, stage …." */
export function openEnquiryNoticeText(m: OpenEnquiryRef) {
  const stage = STAGE_LABELS[m.stage as EnquiryStage] ?? m.stage
  return { before: "This person's referral is already in our system: ", after: `, opened ${formatOrganisationDate(m.openedAt)}, stage ${stage}.` }
}

/**
 * A4b: a new referral matches the person's open enquiry. Staff either add it to that enquiry as a
 * further referral, or say why it is someone else (recorded on the new enquiry). Nothing happens by
 * itself. Used by the new-enquiry form and the referral inbox.
 */
export function OpenEnquiryDecision({
  match,
  others = [],
  onAdd,
  onNotSame,
  adding,
  creating,
  onCancel,
  addLabel = 'Add to this referral',
}: {
  match: OpenEnquiryRef
  /** Further open enquiries that also matched (shown for reference). */
  others?: OpenEnquiryRef[]
  onAdd: () => void
  onNotSame: (reason: string) => void
  adding?: boolean
  creating?: boolean
  onCancel?: () => void
  addLabel?: string
}) {
  const [notSame, setNotSame] = React.useState(false)
  const [reason, setReason] = React.useState('')
  const text = openEnquiryNoticeText(match)
  const tooShort = reason.trim().length < 10

  return (
    <div className="space-y-3 rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm" data-testid="open-enquiry-decision" role="alert">
      <p className="font-medium">
        {text.before}
        <Link to="/crm/$enquiryId" params={{ enquiryId: match.id }} className="text-primary hover:underline" data-testid="open-enquiry-link">
          {match.referenceNumber}
        </Link>
        {text.after}
      </p>
      <p className="text-muted-foreground">
        Matched on: {match.match.toLowerCase()}.
        {others.length ? ` Also open: ${others.map(o => o.referenceNumber).join(', ')}.` : ''} Add this referral to it, or confirm it is
        someone else.
      </p>
      {!notSame ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" disabled={adding || creating} onClick={onAdd} data-testid="open-enquiry-add">
            {adding ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
            {addLabel}
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={adding || creating} onClick={() => setNotSame(true)} data-testid="open-enquiry-not-same">
            Not the same person
          </Button>
          {onCancel ? (
            <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-2">
          <label htmlFor="not-same-reason" className="block font-medium">
            Why is this someone else?
          </label>
          <Textarea
            id="not-same-reason"
            rows={2}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="e.g. different address and GP; the family confirmed it is her sister"
            data-testid="open-enquiry-not-same-reason"
          />
          <p className="text-xs text-muted-foreground">Recorded on the new enquiry's activity and in the audit log.</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={tooShort || creating}
              onClick={() => onNotSame(reason.trim())}
              data-testid="open-enquiry-create-anyway"
            >
              {creating ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
              Create a new enquiry
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setNotSame(false)}>
              Back
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
