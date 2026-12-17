import * as React from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/data-table'
import { useGlobalLocationScope } from '@/features/locations/hooks/useGlobalLocationScope'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import {
  useMedicationPeople,
  type MedicationPeopleFilter,
  type MedicationPerson,
  type SupportLevelBucket,
} from '@/features/emar/hooks/useEmar'
import {
  EmptyRows,
  FilterChip,
  MedicationPageHeader,
  ServiceUserMedicationLink,
  serviceUserName,
} from '@/features/emar/components/MedicationPageParts'

export const SUPPORT_LEVEL_LABEL: Record<SupportLevelBucket, string> = {
  selfAdministers: 'Self-administers',
  prompt: 'Prompt',
  assist: 'Assist',
  carerAdministers: 'Carer administers',
  othersProvide: 'Given by family or a nurse',
}

const EMPTY_TEXT: Record<MedicationPeopleFilter, string> = {
  NO_SUPPORT_LEVEL: 'Everyone on medication has a support level.',
  REVIEW_OVERDUE: 'No medication reviews are overdue.',
  REVIEW_DUE_SOON: 'No medication reviews are due soon.',
  NEVER_REVIEWED: 'Everyone on medication has had a review.',
}

function ReviewCell({ person }: { person: MedicationPerson }) {
  if (person.reviewState === 'NEVER_REVIEWED') return <Badge variant="warning" size="sm">Never reviewed</Badge>
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="tabular-nums">
        {person.nextReviewDate ? `Next ${formatOrganisationDate(person.nextReviewDate)}` : 'No next date'}
      </span>
      {person.reviewState === 'OVERDUE' ? <Badge variant="destructive" size="sm">Overdue</Badge> : null}
      {person.reviewState === 'DUE_SOON' ? <Badge variant="warning" size="sm">Due soon</Badge> : null}
    </div>
  )
}

/**
 * M-4 / M-2: everyone on medication with their support level and medication review, so the office
 * can open each gap the dashboard counts and fill it in. Nothing is guessed: no level stays blank.
 */
export default function MedicationPeoplePage() {
  const { show } = useSearch({ strict: false }) as { show?: MedicationPeopleFilter }
  const navigate = useNavigate()
  const { locationId } = useGlobalLocationScope()
  const q = useMedicationPeople({ locationId, filter: show })
  const counts = q.data?.counts
  const rows = q.data?.people ?? []
  const setShow = (next?: MedicationPeopleFilter) =>
    void navigate({ to: '/medication/people', search: next ? { show: next } : {}, replace: true })
  const chips: Array<{ id?: MedicationPeopleFilter; label: string; count?: number }> = [
    { label: 'Everyone on medication', count: q.data?.total },
    { id: 'NO_SUPPORT_LEVEL', label: 'No support level', count: counts?.noSupportLevel },
    { id: 'REVIEW_OVERDUE', label: 'Review overdue', count: counts?.reviewOverdue },
    {
      id: 'REVIEW_DUE_SOON',
      label: q.data ? `Review due in ${q.data.reviewDueSoonDays} days` : 'Review due soon',
      count: counts?.reviewDueSoon,
    },
    { id: 'NEVER_REVIEWED', label: 'Never reviewed', count: counts?.neverReviewed },
  ]

  return (
    <div className="space-y-5" data-testid="medication-people-page">
      <MedicationPageHeader
        title="Support levels & reviews"
        description="Everyone on medication, how they are supported and when their medicines were last reviewed."
        illustration="handshake"
      />
      <div className="flex flex-wrap items-center gap-2">
        {chips.map((c) => (
          <FilterChip key={c.label} active={show === c.id} onClick={() => setShow(c.id)} count={c.count}>
            {c.label}
          </FilterChip>
        ))}
        {q.isFetching ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Loading" /> : null}
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Service user</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Active medicines</TableHead>
              <TableHead>Support level</TableHead>
              <TableHead>Medication review</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isLoading ? (
              <EmptyRows colSpan={6} text="Loading…" />
            ) : q.isError ? (
              <EmptyRows colSpan={6} text="The list could not be loaded. Refresh the page to try again." />
            ) : rows.length === 0 ? (
              <EmptyRows colSpan={6} text={show ? EMPTY_TEXT[show] : 'Nobody is on medication in this branch.'} />
            ) : (
              rows.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <ServiceUserMedicationLink id={p.id}>{serviceUserName(p)}</ServiceUserMedicationLink>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.branch ?? '—'}</TableCell>
                  <TableCell className="tabular-nums">{p.activeMedicines}</TableCell>
                  <TableCell>
                    {p.supportLevel ? (
                      <div>
                        <span>{SUPPORT_LEVEL_LABEL[p.supportLevel]}</span>
                        <span className="block text-xs text-muted-foreground">
                          {p.supportSource === 'assessment' ? 'From the assessment' : 'From the support profile'}
                        </span>
                      </div>
                    ) : (
                      <div>
                        <Badge variant="destructive" size="sm">Not recorded</Badge>
                        {p.hasAssessment ? (
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            Not answered in the assessment (section 9)
                          </span>
                        ) : null}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <ReviewCell person={p} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild size="sm" variant="outline">
                      <Link
                        to="/service-users/$serviceUserId/medication"
                        params={{ serviceUserId: p.id }}
                        search={{ view: show && show !== 'NO_SUPPORT_LEVEL' ? 'med-reviews' : 'support' }}
                      >
                        {show && show !== 'NO_SUPPORT_LEVEL'
                          ? 'Record a review'
                          : p.supportLevel
                            ? 'Open support profile'
                            : 'Set support level'}
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
