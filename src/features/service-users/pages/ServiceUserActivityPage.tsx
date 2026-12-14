import * as React from 'react'
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { Activity, CalendarClock, CheckCircle2, Loader2, ClipboardList } from 'lucide-react'
import {
  SERVICE_USER_MODULE_CONTENT_WIDE_CLASS,
  SERVICE_USER_MODULE_PAGE_CLASS,
  ServiceUserModuleHeader,
} from '@/features/service-users/components/ServiceUserModuleHeader'
import { ServiceUserModuleTabs } from '@/features/service-users/components/ServiceUserModuleTabs'
import { useServiceUser } from '@/features/service-users/hooks/useServiceUser'
import { useServiceUserVisitActivity } from '@/features/service-users/activity/hooks'
import { ServiceUserCancelledVisits } from '@/features/service-users/activity/ServiceUserCancelledVisits'
import { ServiceUserRejectedExtraVisits } from '@/features/service-users/activity/ServiceUserRejectedExtraVisits'
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { addDaysToOperationalIso, operationalTodayIso } from '@/shared/lib/operational-day.util'
import type { ServiceUserActivityVisit } from '@/features/service-users/activity/api'
import { getScheduledJob } from '@/features/scheduling/api/scheduling.api'
import type { TimelineJob } from '@/features/scheduling/types/scheduling.types'
import { ScheduleVisitWorkspaceSheet } from '@/features/scheduling/components/ScheduleVisitWorkspaceSheet'
import { ContentCard, contentBodyClass, contentHelperClass, contentTitleClass } from '@/shared/ui/content-section'
import { Button } from '@/shared/ui/button'
import { Badge } from '@/shared/ui/badge'
import { FormField } from '@/shared/ui/form-field'
import { cn, formatDateTime } from '@/shared/lib/utils'
import { getApiBaseUrl } from '@/shared/lib/api-base'
import { toastApiError } from '@/shared/lib/toast'

import { DateInput } from '@/shared/ui/date-time-input'
function visitStatusLabel(status: string): string {
  if (status === 'PARTIALLY_COMPLETED') return 'Partially completed'
  if (status === 'NOT_DELIVERED') return 'Not delivered'
  if (status === 'COMPLETED') return 'Completed'
  if (status === 'PLANNED') return 'Planned'
  if (status === 'STARTED') return 'In progress'
  if (status === 'NEEDS_ATTENTION') return 'Needs attention'
  return status.replace(/_/g, ' ')
}

type ActivityTab = 'upcoming' | 'cancelled' | 'rejected' | 'completed'

/** Rota visits that have not finished yet. */
const UPCOMING_STATUSES = ['PLANNED', 'STARTED', 'NEEDS_ATTENTION']

/** Default date range of each tab (organisation days). */
function defaultRange(tab: ActivityTab): { from: string; to: string; label: string } {
  const today = operationalTodayIso()
  if (tab === 'upcoming') return { from: today, to: addDaysToOperationalIso(today, 27), label: 'Next 28 days' }
  if (tab === 'cancelled' || tab === 'rejected') {
    return { from: addDaysToOperationalIso(today, -30), to: addDaysToOperationalIso(today, 90), label: 'Last 30 + next 90 days' }
  }
  return { from: addDaysToOperationalIso(today, -30), to: today, label: 'Last 30 days' }
}

const TAB_HELP: Record<ActivityTab, string> = {
  upcoming: 'Visits on the rota from today that have not finished yet. Open one to see who is going and what is due.',
  cancelled:
    'Visits cancelled on the visit plan (with who cancelled, the reason and billing — including dates not on the rota yet) and visits cancelled or called off on the rota.',
  rejected:
    'Extra visits a manager rejected because they went over the weekly contracted hours — never added to the rota. Shows who asked, who rejected, when and why.',
  completed:
    'Previous completed visits for this service user. Open a visit to see tasks, observations, medication, and body map recorded on that visit.',
}

function visitDateKey(iso: string): string {
  return iso.slice(0, 10)
}

function VisitActivityRow({
  visit,
  onOpen,
  opening,
}: {
  visit: ServiceUserActivityVisit
  onOpen: (visit: ServiceUserActivityVisit) => void
  opening: boolean
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(visit)}
      disabled={opening}
      className={cn(
        'flex w-full items-start justify-between gap-3 rounded-lg border border-border/70 bg-card px-4 py-3 text-left transition-colors',
        'hover:border-teal-300 hover:bg-teal-50/40 dark:hover:border-teal-800 dark:hover:bg-teal-950/20',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-medium text-foreground">{visit.visitName}</p>
          <Badge variant={visit.status === 'COMPLETED' ? 'success' : 'secondary'} className="shrink-0">
            {visitStatusLabel(visit.status)}
          </Badge>
        </div>
        <p className={cn('mt-1', contentHelperClass)}>
          {formatDateTime(visit.scheduledStartDateTime)}
          {visit.scheduledEndDateTime ? ` – ${formatDateTime(visit.scheduledEndDateTime)}` : ''}
        </p>
        {visit.notes?.trim() ? (
          <p className={cn('mt-1 line-clamp-2', contentBodyClass)}>{visit.notes.trim()}</p>
        ) : null}
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-300">
        {opening ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ClipboardList className="h-3.5 w-3.5" />}
        Details
      </span>
    </button>
  )
}

export default function ServiceUserActivityPage() {
  const params = useParams({ strict: false }) as { serviceUserId?: string }
  const serviceUserId = params.serviceUserId ?? ''
  const apiConfigured = Boolean(getApiBaseUrl())
  const profileQuery = useServiceUser(serviceUserId)

  const search = useSearch({ strict: false }) as { tab?: ActivityTab }
  const navigate = useNavigate()
  const tab: ActivityTab = search.tab ?? 'completed'
  const initial = defaultRange(tab)
  const [dateFrom, setDateFrom] = React.useState(initial.from)
  const [dateTo, setDateTo] = React.useState(initial.to)
  const [appliedFrom, setAppliedFrom] = React.useState(initial.from)
  const [appliedTo, setAppliedTo] = React.useState(initial.to)

  // Each tab starts on its own range (past for completed, ahead for upcoming).
  React.useEffect(() => {
    const r = defaultRange(tab)
    setDateFrom(r.from)
    setDateTo(r.to)
    setAppliedFrom(r.from)
    setAppliedTo(r.to)
  }, [tab])

  const rangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo)

  const activityQuery = useServiceUserVisitActivity(serviceUserId, {
    page: 1,
    limit: tab === 'upcoming' ? 200 : 50,
    dateFrom: appliedFrom || undefined,
    dateTo: appliedTo || undefined,
    ...(tab === 'upcoming' ? { statuses: UPCOMING_STATUSES, sortOrder: 'asc' as const } : {}),
  })

  const [workspaceJob, setWorkspaceJob] = React.useState<TimelineJob | null>(null)
  const [workspaceDate, setWorkspaceDate] = React.useState('')
  const [workspaceOpen, setWorkspaceOpen] = React.useState(false)
  const [openingVisitId, setOpeningVisitId] = React.useState<string | null>(null)

  const visits = activityQuery.data?.data ?? []

  const applyRange = () => {
    if (rangeInvalid) {
      toastApiError(new Error('Invalid range'), 'From date must be on or before To date')
      return
    }
    setAppliedFrom(dateFrom)
    setAppliedTo(dateTo)
  }

  const resetRange = () => {
    const r = defaultRange(tab)
    setDateFrom(r.from)
    setDateTo(r.to)
    setAppliedFrom(r.from)
    setAppliedTo(r.to)
  }

  const setTab = (next: ActivityTab) => {
    void navigate({
      to: '/service-users/$serviceUserId/activity',
      params: { serviceUserId },
      search: { tab: next },
      replace: true,
    })
  }

  const openVisit = async (visit: ServiceUserActivityVisit) => {
    if (!visit.scheduledJobId) {
      toastApiError(new Error('Missing job'), 'This visit has no linked scheduled job')
      return
    }
    setOpeningVisitId(visit.id)
    try {
      const job = await getScheduledJob(visit.scheduledJobId)
      setWorkspaceJob(job)
      setWorkspaceDate(visitDateKey(visit.scheduledStartDateTime))
      setWorkspaceOpen(true)
    } catch (e) {
      toastApiError(e, 'Could not open visit details')
    } finally {
      setOpeningVisitId(null)
    }
  }

  if (!serviceUserId) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Missing service user id.{' '}
        <Link to="/service-users/all" className="text-primary underline">
          Back to list
        </Link>
      </div>
    )
  }

  return (
    <div className={SERVICE_USER_MODULE_PAGE_CLASS}>
      <ServiceUserModuleHeader
        serviceUserId={serviceUserId}
        detail={profileQuery.data ?? null}
        shellLayout="wide"
      />
      <ServiceUserModuleTabs serviceUserId={serviceUserId} shellLayout="wide" />

      <div className={SERVICE_USER_MODULE_CONTENT_WIDE_CLASS}>
        <ContentCard className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className={cn(contentTitleClass, 'inline-flex items-center gap-2')}>
                <Activity className="h-5 w-5 text-teal-700 dark:text-teal-300" aria-hidden />
                Visit activity
              </h2>
              <p className={cn('mt-1 max-w-2xl', contentHelperClass)}>{TAB_HELP[tab]}</p>
            </div>
            <Button type="button" variant="outline" size="sm" asChild>
              <Link to="/service-users/$serviceUserId/visit-plan" params={{ serviceUserId }}>
                Visit plan
              </Link>
            </Button>
          </div>

          <Tabs value={tab} onValueChange={(v) => setTab(v as ActivityTab)}>
            <TabsList>
              <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
              <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
              <TabsTrigger value="rejected">Rejected</TabsTrigger>
              <TabsTrigger value="completed">Completed</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border/70 bg-muted/15 px-3 py-3">
            <FormField label="From" className="min-w-[10rem]">
              <DateInput
               
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </FormField>
            <FormField label="To" className="min-w-[10rem]">
              <DateInput
               
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </FormField>
            <Button type="button" size="sm" onClick={applyRange} disabled={rangeInvalid}>
              Apply
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={resetRange}>
              {defaultRange(tab).label}
            </Button>
            {rangeInvalid ? (
              <p className="w-full text-xs text-destructive">From must be on or before To.</p>
            ) : null}
          </div>

          {!apiConfigured ? (
            <p className="text-sm text-muted-foreground">API is not configured.</p>
          ) : tab === 'rejected' ? (
            <ServiceUserRejectedExtraVisits serviceUserId={serviceUserId} dateFrom={appliedFrom} dateTo={appliedTo} />
          ) : tab === 'cancelled' ? (
            <ServiceUserCancelledVisits
              serviceUserId={serviceUserId}
              dateFrom={appliedFrom}
              dateTo={appliedTo}
              onOpenVisit={(v) => void openVisit(v)}
              openingVisitId={openingVisitId}
            />
          ) : activityQuery.isLoading || activityQuery.isFetching ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {tab === 'upcoming' ? 'Loading upcoming visits…' : 'Loading completed visits…'}
            </div>
          ) : activityQuery.isError ? (
            <p className="text-sm text-destructive">
              {activityQuery.error instanceof Error
                ? activityQuery.error.message
                : 'Could not load visit activity'}
            </p>
          ) : visits.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border/80 bg-muted/20 px-4 py-8 text-center">
              <CalendarClock className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
              <p className={cn('mt-3 font-medium', contentTitleClass)}>
                {tab === 'upcoming' ? 'No upcoming visits in this range' : 'No completed visits in this range'}
              </p>
              <p className={cn('mx-auto mt-1 max-w-md', contentHelperClass)}>
                {tab === 'upcoming'
                  ? 'Try a wider date range, or generate the rota from the visit plan.'
                  : 'Try a wider date range, or complete visits will appear here once carers finish them.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {visits.map((visit) => (
                <li key={visit.id}>
                  <VisitActivityRow
                    visit={visit}
                    onOpen={(v) => void openVisit(v)}
                    opening={openingVisitId === visit.id}
                  />
                </li>
              ))}
            </ul>
          )}

          {tab === 'cancelled' || tab === 'rejected' ? null : activityQuery.data?.meta?.total != null && activityQuery.data.meta.total > visits.length ? (
            <p className={contentHelperClass}>
              Showing {visits.length} of {activityQuery.data.meta.total} visits
              {appliedFrom || appliedTo
                ? ` (${appliedFrom || '…'} → ${appliedTo || '…'})`
                : ''}
              .
            </p>
          ) : visits.length > 0 ? (
            <p className={cn('inline-flex items-center gap-1.5', contentHelperClass)}>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
              {visits.length} {tab === 'upcoming' ? 'upcoming' : 'completed'} visit{visits.length === 1 ? '' : 's'}
              {appliedFrom || appliedTo
                ? ` · ${appliedFrom || '…'} → ${appliedTo || '…'}`
                : ''}
            </p>
          ) : null}
        </ContentCard>
      </div>

      <ScheduleVisitWorkspaceSheet
        open={workspaceOpen}
        onOpenChange={(open) => {
          setWorkspaceOpen(open)
          if (!open) setWorkspaceJob(null)
        }}
        job={workspaceJob}
        date={workspaceDate}
        defaultTab="tasks"
      />
    </div>
  )
}
