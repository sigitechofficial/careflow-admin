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
import {
  useDecideMissedVisit,
  useMissedVisitsForReview,
  useSafeguardingRaiseRequirements,
} from '@/features/safeguarding/hooks/useSafeguarding'
import { DEFAULT_RAISE_REQUIREMENTS } from '@/features/safeguarding/safeguarding-raise-requirements'
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  RISK_LABELS,
  RISK_OPTIONS,
} from '@/features/safeguarding/safeguarding-labels'
import type {
  MissedVisitForReview,
  SafeguardingCategory,
  SafeguardingRisk,
} from '@/features/safeguarding/types/safeguarding.types'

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

export function MissedVisitRow({ visit, canManage }: { visit: MissedVisitForReview; canManage: boolean }) {
  const navigate = useNavigate()
  const decide = useDecideMissedVisit()
  // SG-2: "Raise concern" opens a short confirm form (pre-filled) instead of raising in one click.
  const [mode, setMode] = React.useState<'raise' | 'dismiss' | null>(null)
  const dismissing = mode === 'dismiss'
  const { data: req = DEFAULT_RAISE_REQUIREMENTS } = useSafeguardingRaiseRequirements()
  const [note, setNote] = React.useState('')
  const [category, setCategory] = React.useState<SafeguardingCategory | ''>('NEGLECT')
  const [riskLevel, setRiskLevel] = React.useState<SafeguardingRisk | ''>(
    visit.priority === 'HIGH' || visit.priority === 'URGENT' ? 'HIGH' : 'MEDIUM',
  )

  const raise = () =>
    decide.mutate(
      {
        jobId: visit.scheduledJobId,
        decision: 'RAISE',
        category: category || undefined,
        riskLevel: riskLevel || undefined,
        note: note.trim() || undefined,
      },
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
  // SG-4: with no carer there is nobody to check with; the visit was simply not covered.
  const notCovered = visit.source === 'NOT_ALLOCATED'
  const reason = notCovered
    ? 'No carer allocated – visit not covered'
    : notCheckedIn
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
              notCheckedIn || notCovered
                ? 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:ring-amber-900'
                : 'bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-950/30 dark:text-orange-400 dark:ring-orange-900'
            }
          >
            {reason}
          </ToneBadge>
          {notCheckedIn && <p className="mt-1 text-xs text-muted-foreground">Not marked missed yet – check with the carer</p>}
          {notCovered && <p className="mt-1 text-xs text-muted-foreground">Check the person is safe and how their care was met</p>}
          {visit.reasonNotes && <p className="mt-1 text-xs text-muted-foreground">{visit.reasonNotes}</p>}
          {visit.source === 'ECM_CONFIRMED' && visit.reason && (
            <p className="mt-1 text-xs text-muted-foreground">Confirmed missed in ECM</p>
          )}
        </td>
        <td className="whitespace-nowrap px-5 py-4 text-right">
          {canManage && !mode ? (
            <div className="inline-flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setMode('dismiss')} disabled={decide.isPending}>
                No concern
              </Button>
              <Button size="sm" onClick={() => setMode('raise')} disabled={decide.isPending}>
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
              <Button size="sm" variant="ghost" onClick={() => setMode(null)} disabled={decide.isPending}>
                Cancel
              </Button>
            </div>
          </td>
        </tr>
      )}
      {mode === 'raise' && (
        <tr className="bg-muted/30" data-testid="missed-visit-raise-form">
          <td colSpan={COLUMNS.length} className="px-5 py-3">
            <div className="flex flex-wrap items-end justify-end gap-2">
              <label className="flex flex-col gap-1 text-xs font-medium">
                Category
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm font-normal"
                  value={category}
                  onChange={e => setCategory(e.target.value as SafeguardingCategory | '')}
                >
                  <option value="">Choose a category…</option>
                  {CATEGORY_OPTIONS.map(c => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                Risk level
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm font-normal"
                  value={riskLevel}
                  onChange={e => setRiskLevel(e.target.value as SafeguardingRisk | '')}
                >
                  <option value="">Choose a risk level…</option>
                  {RISK_OPTIONS.map(r => (
                    <option key={r} value={r}>
                      {RISK_LABELS[r]}
                    </option>
                  ))}
                </select>
              </label>
              <Input
                className="max-w-md"
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Note for the case (optional)"
                aria-label="Note for the safeguarding case"
              />
              <Button
                size="sm"
                onClick={raise}
                disabled={decide.isPending || (req.category && !category) || (req.riskLevel && !riskLevel)}
              >
                {decide.isPending ? 'Raising…' : 'Raise concern'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setMode(null)} disabled={decide.isPending}>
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
