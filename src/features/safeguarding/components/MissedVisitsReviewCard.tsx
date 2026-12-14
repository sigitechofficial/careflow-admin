import * as React from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { CalendarX, Plus } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { formatOrganisationDate, formatOrganisationTime } from '@/shared/lib/organisation-display-format.store'
import {
  ListSection,
  PersonCell,
  TABLE_HEAD_ROW,
  TBODY,
  TH,
  TR,
  ToneBadge,
  daysAgo,
} from '@/features/safeguarding/components/SafeguardingListUi'
import { useDecideMissedVisit, useMissedVisitsForReview } from '@/features/safeguarding/hooks/useSafeguarding'
import type { MissedVisitForReview } from '@/features/safeguarding/types/safeguarding.types'

/** Rows shown before "Show all" (newest first). */
const VISIBLE_VISITS = 10

const COLUMNS = ['Person', 'When', 'Visit', 'Carer', 'Address', 'Reason missed', 'Decision'] as const

function visitDay(iso: string): string {
  const ago = daysAgo(iso)
  return ago === 'today' ? 'Today' : ago === 'yesterday' ? 'Yesterday' : formatOrganisationDate(iso)
}

function visitTime(v: MissedVisitForReview): string {
  const start = formatOrganisationTime(v.scheduledStart)
  return v.scheduledEnd ? `${start} – ${formatOrganisationTime(v.scheduledEnd)}` : start
}

/** "2 Rose Cottage, Chingford, E4 7EN" → ["2 Rose Cottage, Chingford", "E4 7EN"]. */
function addressLines(address: string | null): [string, string | null] {
  if (!address) return ['—', null]
  const parts = address.split(',').map(p => p.trim()).filter(Boolean)
  if (parts.length < 2) return [address, null]
  return [parts.slice(0, -1).join(', '), parts[parts.length - 1] ?? null]
}

function MissedVisitRow({ visit, canManage }: { visit: MissedVisitForReview; canManage: boolean }) {
  const navigate = useNavigate()
  const decide = useDecideMissedVisit()
  const [dismissing, setDismissing] = React.useState(false)
  const [note, setNote] = React.useState('')

  const raise = () =>
    decide.mutate(
      { jobId: visit.scheduledJobId, decision: 'RAISE' },
      {
        onSuccess: res => {
          toastSuccess('Safeguarding concern raised')
          if (res.caseId) navigate({ to: '/safeguarding/$caseId', params: { caseId: res.caseId } })
        },
        onError: e => toastApiError(e, 'Could not raise concern'),
      },
    )

  const dismiss = () =>
    decide.mutate(
      { jobId: visit.scheduledJobId, decision: 'NOT_REQUIRED', note: note.trim() || undefined },
      {
        onSuccess: () => toastSuccess('No concern recorded'),
        onError: e => toastApiError(e, 'Could not save decision'),
      },
    )

  const urgent = visit.priority === 'HIGH' || visit.priority === 'URGENT'
  const notCheckedIn = visit.source === 'NOT_CHECKED_IN'
  const reason = notCheckedIn
    ? 'Time passed – no check-in'
    : visit.reason ?? (visit.source === 'ECM_CONFIRMED' ? 'Confirmed missed (ECM)' : 'No reason recorded')
  const [line1, line2] = addressLines(visit.address)

  return (
    <>
      <tr className={TR} data-testid="missed-visit-row">
        <td className="px-5 py-4">
          <PersonCell name={visit.serviceUserName}>
            <Link
              to="/service-users/$serviceUserId"
              params={{ serviceUserId: visit.serviceUserId }}
              className="whitespace-nowrap font-medium hover:text-primary hover:underline"
            >
              {visit.serviceUserName ?? 'Unknown person'}
            </Link>
            {visit.branchName && <p className="text-xs text-muted-foreground">{visit.branchName}</p>}
          </PersonCell>
        </td>
        <td className="whitespace-nowrap px-5 py-4">
          <p className="font-medium">{visitDay(visit.scheduledStart)}</p>
          <p className="text-xs text-muted-foreground">{visitTime(visit)}</p>
        </td>
        <td className="whitespace-nowrap px-5 py-4">
          <Link
            to="/scheduling/visits/$jobId"
            params={{ jobId: visit.scheduledJobId }}
            className="hover:text-primary hover:underline"
          >
            {visit.visitName ?? 'Visit'}
          </Link>
          <p className="text-xs text-muted-foreground">
            {[urgent ? (visit.priority === 'URGENT' ? 'Urgent' : 'High priority') : null,
              visit.durationMinutes ? `${visit.durationMinutes} min` : null]
              .filter(Boolean)
              .join(' · ') || '—'}
          </p>
        </td>
        <td className="whitespace-nowrap px-5 py-4">
          {visit.carers.length === 0 ? (
            <span className="text-amber-700 dark:text-amber-400">Not allocated</span>
          ) : (
            visit.carers.map(c => (
              <p key={c.name}>
                {c.name}
                {c.isLead && visit.carers.length > 1 && <span className="text-xs text-muted-foreground"> (lead)</span>}
              </p>
            ))
          )}
        </td>
        <td className="px-5 py-4">
          {line1}
          {line2 && <p className="text-xs text-muted-foreground">{line2}</p>}
        </td>
        <td className="px-5 py-4">
          <ToneBadge
            className={
              notCheckedIn
                ? 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:ring-amber-900'
                : 'bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-950/30 dark:text-orange-400 dark:ring-orange-900'
            }
          >
            {reason}
          </ToneBadge>
          {notCheckedIn && <p className="mt-1 text-xs text-muted-foreground">Not marked missed yet – check with the carer</p>}
          {visit.reasonNotes && <p className="mt-1 text-xs text-muted-foreground">{visit.reasonNotes}</p>}
          {visit.source === 'ECM_CONFIRMED' && visit.reason && (
            <p className="mt-1 text-xs text-muted-foreground">Confirmed missed in ECM</p>
          )}
        </td>
        <td className="whitespace-nowrap px-5 py-4 text-right">
          {canManage && !dismissing ? (
            <div className="inline-flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setDismissing(true)} disabled={decide.isPending}>
                No concern
              </Button>
              <Button size="sm" onClick={raise} disabled={decide.isPending}>
                <Plus className="h-4 w-4" aria-hidden /> Raise concern
              </Button>
            </div>
          ) : !canManage ? (
            <span className="text-xs text-muted-foreground">Awaiting decision</span>
          ) : null}
        </td>
      </tr>
      {dismissing && (
        <tr className="bg-muted/30">
          <td colSpan={COLUMNS.length} className="px-5 py-3">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Input
                className="max-w-md"
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Why is no concern needed? (optional)"
                aria-label="Reason no concern is needed"
              />
              <Button size="sm" onClick={dismiss} disabled={decide.isPending}>
                Confirm
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDismissing(false)} disabled={decide.isPending}>
                Cancel
              </Button>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

/** Missed visits waiting for a decision: raise a safeguarding concern, or record that none is needed. */
export function MissedVisitsReviewCard({ locationId, canManage }: { locationId?: string; canManage: boolean }) {
  const { data: visits = [] } = useMissedVisitsForReview(locationId)
  const [showAll, setShowAll] = React.useState(false)
  if (visits.length === 0) return null
  const shown = showAll ? visits : visits.slice(0, VISIBLE_VISITS)

  return (
    <ListSection
      testId="safeguarding-missed-visits"
      icon={<CalendarX className="h-[18px] w-[18px]" />}
      iconClass="bg-orange-50 text-orange-600 dark:bg-orange-950/40"
      title="Missed visits to review"
      count={visits.length}
      description="Missed visits, and visits whose time passed with no check-in. Decide whether each needs a safeguarding concern."
      footer={
        visits.length > VISIBLE_VISITS ? (
          <div className="flex items-center justify-between border-t border-border px-5 py-2 text-sm text-muted-foreground">
            <span>
              Showing {shown.length} of {visits.length} visits
            </span>
            <Button variant="ghost" size="sm" onClick={() => setShowAll(v => !v)}>
              {showAll ? 'Show less' : `Show all ${visits.length}`}
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1040px] text-sm">
          <thead>
            <tr className={TABLE_HEAD_ROW}>
              {COLUMNS.map(c => (
                <th key={c} className={`${TH} ${c === 'Decision' ? 'text-right' : ''}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={TBODY}>
            {shown.map(v => (
              <MissedVisitRow key={v.scheduledJobId} visit={v} canManage={canManage} />
            ))}
          </tbody>
        </table>
      </div>
    </ListSection>
  )
}
