import * as React from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { GitMerge, Loader2, Users } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import { STAGE_LABELS } from '@/features/crm/crm-labels'
import { useMergeEnquiry, usePossibleDuplicates } from '@/features/crm/hooks/useCrm'
import type { Enquiry, EnquiryMergeCard, EnquiryStage } from '@/features/crm/types/crm.types'

const day = (iso: string | null | undefined) => (iso ? formatOrganisationDate(iso) : '—')
const stageLabel = (s: string) => STAGE_LABELS[s as EnquiryStage] ?? s

/** A4b: this enquiry was merged into another; work carries on there. */
export function MergedIntoBanner({ enquiry }: { enquiry: Enquiry }) {
  if (!enquiry.mergedInto) return null
  return (
    <div className="flex items-center gap-2 rounded-md border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-sm" data-testid="enquiry-merged-into">
      <GitMerge className="h-4 w-4 shrink-0 text-sky-700 dark:text-sky-300" aria-hidden />
      <span>
        Merged into{' '}
        <Link to="/crm/$enquiryId" params={{ enquiryId: enquiry.mergedInto.id }} className="font-medium text-primary hover:underline">
          {enquiry.mergedInto.referenceNumber}
        </Link>
        {enquiry.mergedAt ? ` on ${day(enquiry.mergedAt)}` : ''}. Its activity, quotes and referral emails were moved there; continue on that enquiry.
      </span>
    </div>
  )
}

/** A4b: other open enquiries for the same person, each with Merge. */
export function PossibleDuplicateBanner({ enquiry, canManage }: { enquiry: Enquiry; canManage: boolean }) {
  const open = enquiry.stage !== 'WON' && enquiry.stage !== 'LOST'
  const q = usePossibleDuplicates(enquiry.id, open)
  const [merging, setMerging] = React.useState<string | null>(null)
  const data = q.data
  if (!open || !data?.current || !data.candidates.length) return null
  const chosen = data.candidates.find(c => c.id === merging) ?? null
  return (
    <div className="space-y-2 rounded-md border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-sm" data-testid="enquiry-possible-duplicate">
      {data.candidates.map(c => (
        <div key={c.id} className="flex flex-wrap items-center gap-2">
          <Users className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="font-medium">Possible duplicate of </span>
            <Link to="/crm/$enquiryId" params={{ enquiryId: c.id }} className="font-medium text-primary hover:underline">
              {c.referenceNumber}
            </Link>
            <span className="text-muted-foreground">
              {' '}
              ({c.match.toLowerCase()}{c.strong ? ', strong match' : ''}; {stageLabel(c.stage)}, opened {day(c.receivedAt ?? c.createdAt)})
            </span>
          </span>
          {canManage ? (
            <Button type="button" size="sm" variant="outline" onClick={() => setMerging(c.id)} data-testid="enquiry-merge-open">
              <GitMerge className="mr-1.5 h-3.5 w-3.5" aria-hidden />
              Merge
            </Button>
          ) : null}
        </div>
      ))}
      {chosen ? <MergeEnquiriesDialog current={data.current} other={chosen} onClose={() => setMerging(null)} /> : null}
    </div>
  )
}

const ROWS: Array<{ label: string; value: (c: EnquiryMergeCard) => React.ReactNode }> = [
  { label: 'Stage', value: c => stageLabel(c.stage) },
  { label: 'Referred by', value: c => [c.referredBy, c.referrerRole].filter(Boolean).join(' · ') || '—' },
  { label: 'Received', value: c => day(c.receivedAt) },
  { label: 'Recorded', value: c => day(c.createdAt) },
  { label: 'Person', value: c => [c.name, c.dateOfBirth ? `born ${day(c.dateOfBirth)}` : null, c.postcode].filter(Boolean).join(' · ') },
  { label: 'Reason', value: c => <span className="line-clamp-3 whitespace-pre-line">{c.reason?.trim() || '—'}</span> },
  {
    label: 'Hours asked for',
    value: c => [c.hoursPerWeek != null ? `${c.hoursPerWeek} h/week` : null, c.visitsPerDay != null ? `${c.visitsPerDay}/day` : null].filter(Boolean).join(' · ') || '—',
  },
  {
    label: 'Quote',
    value: c =>
      c.quotes.length
        ? c.quotes.map(q => `${q.quotationNumber}${q.versionNumber ? ` V${q.versionNumber}` : ''} ${q.accepted ? 'accepted' : (q.status ?? '').toLowerCase()}`).join(', ')
        : 'None',
  },
  { label: 'Assessment', value: c => (c.assessment ? `${c.assessment.status.toLowerCase().replace('_', ' ')} · ${day(c.assessment.updatedAt)}` : c.assessmentAt ? `visit ${day(c.assessmentAt)}` : 'None') },
  { label: 'Service user', value: c => (c.serviceUser ? `${c.serviceUser.name}${c.serviceUser.statusName ? ` (${c.serviceUser.statusName})` : ''}` : 'None yet') },
  { label: 'Activity', value: c => `${c.activityCount} entr${c.activityCount === 1 ? 'y' : 'ies'}${c.furtherReferralCount ? ` · ${c.furtherReferralCount} further referral${c.furtherReferralCount === 1 ? '' : 's'}` : ''}` },
]

/**
 * Side by side: staff choose which enquiry to keep. The other is closed as "Merged into …" (not
 * deleted) and its activity, quotes, referral emails and further referrals move to the kept one.
 */
export function MergeEnquiriesDialog({ current, other, onClose }: { current: EnquiryMergeCard; other: EnquiryMergeCard; onClose: () => void }) {
  const navigate = useNavigate()
  const merge = useMergeEnquiry()
  // Default: keep the one that came in first.
  const firstIn = (c: EnquiryMergeCard) => c.receivedAt ?? c.createdAt
  const [keepId, setKeepId] = React.useState(firstIn(current) <= firstIn(other) ? current.id : other.id)
  const keep = keepId === current.id ? current : other
  const close = keepId === current.id ? other : current
  const bothPeople = Boolean(current.serviceUser && other.serviceUser && current.serviceUser.id !== other.serviceUser.id)
  const cols = [current, other]

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-3xl" data-testid="enquiry-merge-dialog">
        <DialogHeader>
          <DialogTitle>Merge duplicate enquiries</DialogTitle>
          <DialogDescription>
            Choose which enquiry to keep. The other is closed as “Merged into {keep.referenceNumber}”, not deleted. Its activity, quotes, referral
            emails and attachments move to the kept one, and its referral details are kept there as a further referral.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="enquiry-merge-compare">
              <thead>
                <tr>
                  <th className="w-32" />
                  {cols.map(c => (
                    <th key={c.id} className="p-2 text-left align-top">
                      <label className="flex cursor-pointer items-center gap-2 font-semibold">
                        <input
                          type="radio"
                          name="keep"
                          checked={keepId === c.id}
                          onChange={() => setKeepId(c.id)}
                          data-testid={`enquiry-merge-keep-${c.referenceNumber}`}
                        />
                        Keep {c.referenceNumber}
                      </label>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map(r => (
                  <tr key={r.label} className="border-t border-border">
                    <th className="p-2 text-left align-top font-normal text-muted-foreground">{r.label}</th>
                    {cols.map(c => (
                      <td key={c.id} className={`p-2 align-top ${keepId === c.id ? 'bg-emerald-500/5' : ''}`}>
                        {r.value(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {bothPeople ? (
            <p className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" data-testid="enquiry-merge-two-people">
              Each enquiry already has its own service user record ({current.serviceUser!.name} and {other.serviceUser!.name}). Merging service
              users is a separate job, so these enquiries can't be merged here.
            </p>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              {close.referenceNumber} will be closed as merged. Blank details on {keep.referenceNumber} are filled from it, and the earlier
              follow-up date is kept. Quotes on both stay on {keep.referenceNumber}; you choose which to use.
            </p>
          )}
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={bothPeople || merge.isPending}
            data-testid="enquiry-merge-confirm"
            onClick={() =>
              merge.mutate(
                { keepId: keep.id, mergeId: close.id },
                {
                  onSuccess: r => {
                    toastSuccess(`${r.mergedReference} merged into ${r.keptReference}`)
                    onClose()
                    void navigate({ to: '/crm/$enquiryId', params: { enquiryId: r.keptId } })
                  },
                  onError: e => toastApiError(e, 'Could not merge'),
                },
              )
            }
          >
            {merge.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <GitMerge className="mr-2 h-4 w-4" aria-hidden />}
            Merge into {keep.referenceNumber}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** A4b: further referrals for this person (added to this enquiry, or kept from a merged one). */
export function FurtherReferralsCard({ enquiry }: { enquiry: Enquiry }) {
  const rows = enquiry.furtherReferrals ?? []
  const mergedFrom = enquiry.mergedFrom ?? []
  if (!rows.length && !mergedFrom.length) return null
  return (
    <Card data-testid="enquiry-further-referrals">
      <CardHeader>
        <CardTitle className="text-base">Further referrals ({rows.length})</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {mergedFrom.length ? (
          <p className="text-muted-foreground">
            Merged into this enquiry:{' '}
            {mergedFrom.map((m, i) => (
              <React.Fragment key={m.id}>
                {i ? ', ' : ''}
                <Link to="/crm/$enquiryId" params={{ enquiryId: m.id }} className="text-primary hover:underline">
                  {m.referenceNumber}
                </Link>
              </React.Fragment>
            ))}
          </p>
        ) : null}
        <ul className="divide-y divide-border">
          {rows.map(r => (
            <li key={r.id} className="py-2" data-testid="enquiry-further-referral">
              <p className="font-medium">
                {r.referredBy ?? 'Referrer not recorded'}
                {r.referrerRole ? <span className="font-normal text-muted-foreground"> · {r.referrerRole}</span> : null}
              </p>
              <p className="text-xs text-muted-foreground">
                Received {day(r.receivedAt)}
                {r.mergedFrom?.referenceNumber ? ` · from ${r.mergedFrom.referenceNumber} (merged)` : ''}
                {r.referralEmailId ? ' · from the referral inbox' : ''}
                {r.addedBy ? ` · added by ${r.addedBy}` : ''}
              </p>
              <dl className="mt-1 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-0.5 text-xs">
                <dt className="text-muted-foreground">Reason</dt>
                <dd className="whitespace-pre-line">{r.reason?.trim() || 'Not recorded'}</dd>
                <dt className="text-muted-foreground">Hours asked for</dt>
                <dd>
                  {r.hoursPerWeek != null ? `${r.hoursPerWeek} h/week` : 'Not recorded'}
                  {r.visitsPerDay != null ? ` · ${r.visitsPerDay} visit${r.visitsPerDay === 1 ? '' : 's'}/day` : ''}
                </dd>
                {r.contactName || r.contactPhone || r.contactEmail ? (
                  <>
                    <dt className="text-muted-foreground">Contact</dt>
                    <dd>{[r.contactName, r.contactPhone, r.contactEmail].filter(Boolean).join(' · ')}</dd>
                  </>
                ) : null}
                {r.notes ? (
                  <>
                    <dt className="text-muted-foreground">Notes</dt>
                    <dd className="whitespace-pre-line">{r.notes}</dd>
                  </>
                ) : null}
              </dl>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
