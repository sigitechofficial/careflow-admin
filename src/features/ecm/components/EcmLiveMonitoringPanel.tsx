import * as React from 'react'
import {
  AlarmClock,
  AlertTriangle,
  CircleAlert,
  CircleHelp,
  Clock,
  Hand,
  ListFilter,
  Loader2,
  LogOut,
  MapPinOff,
  RefreshCw,
  Search,
  Timer,
  XCircle,
} from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { ContentCard } from '@/shared/ui/content-section'
import { cn } from '@/shared/lib/utils'
import { useEcmLiveDashboard, useInvalidateEcmQueries } from '@/features/ecm/hooks/useEcm'
import { useEcmOperationalPeriod } from '@/features/ecm/hooks/useEcmOperationalPeriod'
import { useGlobalLocationScope } from '@/features/locations/hooks/useGlobalLocationScope'
import { EcmVisitDetailDialog } from '@/features/ecm/components/EcmVisitDetailDialog'
import { EcmOpenEarlierVisitsCard } from '@/features/ecm/components/EcmOpenEarlierVisitsCard'
import { EcmVisitsTable } from '@/features/ecm/components/EcmVisitsTable'
import { EcmHealthBanner } from '@/features/ecm/components/EcmHealthBanner'
import { EcmOperationalPeriodCard } from '@/features/ecm/components/EcmOperationalPeriodCard'
import type {
  EcmDashboardBucket,
  EcmLiveDashboardSummary,
  EcmLiveListBucket,
  EcmLiveVisitRow,
} from '@/features/ecm/types/ecm.types'
import { formatPeriodDayShort } from '@/features/ecm/utils/ecm-operational-period.util'
import { formatOpsClockTime } from '@/shared/lib/operational-day.util'
import { fetchEcmLiveDashboard } from '@/features/ecm/api/ecm.api'

const BUCKET_TONE_ICON: Record<'neutral' | 'warn' | 'danger' | 'ok', string> = {
  neutral: 'bg-muted text-muted-foreground',
  warn: 'bg-amber-500/10 text-amber-800 dark:text-amber-300',
  danger: 'bg-destructive/10 text-destructive',
  ok: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
}

const COMPLETED_LIFECYCLES = new Set([
  'COMPLETED',
  'COMPLETED_WITH_EXCEPTION',
  'CHECKED_OUT',
  'CLOSED',
])

const BUCKET_META: {
  id: EcmDashboardBucket
  label: string
  tone: 'neutral' | 'warn' | 'danger' | 'ok'
  icon: React.ReactNode
}[] = [
  {
    id: 'dueNow',
    label: 'Due now',
    tone: 'warn',
    icon: <AlarmClock className="h-4 w-4" aria-hidden />,
  },
  {
    id: 'startingSoon',
    label: 'Starting soon',
    tone: 'neutral',
    icon: <Clock className="h-4 w-4" aria-hidden />,
  },
  {
    id: 'earlyArrival',
    label: 'Early (open)',
    tone: 'warn',
    icon: <AlarmClock className="h-4 w-4" aria-hidden />,
  },
  {
    id: 'lateArrival',
    label: 'Late (open)',
    tone: 'warn',
    icon: <Timer className="h-4 w-4" aria-hidden />,
  },
  {
    id: 'veryLateArrival',
    label: 'Very late (open)',
    tone: 'danger',
    icon: <AlertTriangle className="h-4 w-4" aria-hidden />,
  },
  {
    id: 'potentialMissed',
    label: 'Potential missed',
    tone: 'warn',
    icon: <CircleAlert className="h-4 w-4" aria-hidden />,
  },
  {
    id: 'confirmedMissed',
    label: 'Confirmed missed',
    tone: 'danger',
    icon: <XCircle className="h-4 w-4" aria-hidden />,
  },
  {
    id: 'missingCheckout',
    label: 'Missing checkout',
    tone: 'danger',
    icon: <LogOut className="h-4 w-4" aria-hidden />,
  },
  {
    id: 'outsideGeofence',
    label: 'Outside geofence',
    tone: 'warn',
    icon: <MapPinOff className="h-4 w-4" aria-hidden />,
  },
  {
    id: 'leftVisitArea',
    label: 'Left visit area',
    tone: 'danger',
    icon: <MapPinOff className="h-4 w-4" aria-hidden />,
  },
  {
    id: 'manualAttendance',
    label: 'Admin completed',
    tone: 'neutral',
    icon: <Hand className="h-4 w-4" aria-hidden />,
  },
]

type EcmTileWindows = {
  dueNowWindowMinutes: number
  startingSoonMinutes: number
  earlyArrivalToleranceMinutes: number
  lateArrivalToleranceMinutes: number
  veryLateThresholdMinutes: number
  missedVisitThresholdMinutes: number
  geofenceRadiusMeters: number
}

function bucketLabel(
  id: EcmDashboardBucket,
  baseLabel: string,
  windows?: EcmTileWindows | null,
): string {
  if (!windows) return baseLabel
  switch (id) {
    case 'completed':
      return 'Completed'
    case 'completedOnTime':
      // Includes early arrivals within tolerance — distinct from open Early tile.
      return 'Completed on time'
    case 'completedLate':
      return 'Completed late'
    case 'dueNow':
      return `Due now (±${windows.dueNowWindowMinutes} min)`
    case 'startingSoon':
      return `Starting soon (${windows.startingSoonMinutes} min)`
    case 'inProgress':
      return 'In progress (checked in)'
    case 'earlyArrival':
      return `Early open (>${windows.earlyArrivalToleranceMinutes} min before)`
    case 'lateArrival':
      return `Late open (>${windows.lateArrivalToleranceMinutes} min)`
    case 'veryLateArrival':
      return `Very late open (>${windows.veryLateThresholdMinutes} min)`
    case 'potentialMissed':
      return `Potential missed (≥${windows.missedVisitThresholdMinutes} min)`
    case 'confirmedMissed':
      return 'Confirmed missed (ops confirmed)'
    case 'missingCheckout':
      return 'Missing checkout (past end)'
    case 'outsideGeofence':
      return `Outside geofence (>${windows.geofenceRadiusMeters} m)`
    case 'leftVisitArea':
      return 'Left visit area (locked, per visit)'
    case 'manualAttendance':
      return 'Admin completed (schedule-jobs / office times)'
    default:
      return baseLabel
  }
}

function tileClass(tone: 'neutral' | 'warn' | 'danger' | 'ok', active: boolean): string {
  const base = 'rounded-xl border px-3 py-3 text-left transition-colors'
  if (active) {
    if (tone === 'danger') return cn(base, 'border-destructive/40 bg-destructive/10')
    if (tone === 'warn') return cn(base, 'border-orange-500/40 bg-orange-500/10')
    if (tone === 'ok') return cn(base, 'border-success/40 bg-success/10')
    return cn(base, 'border-primary/40 bg-primary/10')
  }
  return cn(base, 'border-border bg-card hover:bg-muted/40')
}

function isCompletedVisit(row: EcmLiveVisitRow): boolean {
  const life = String(row.lifecycleStatus).toUpperCase()
  // In-progress workspace visits must never count as completed (even with leftover checkout).
  if (life === 'IN_PROGRESS' || life === 'CHECKED_IN') return false
  if (COMPLETED_LIFECYCLES.has(life)) return true
  if (row.buckets.includes('completed')) return true
  return Boolean(row.actualCheckOutAt)
}

/** Client fallback when API has not yet shipped `summary` (older servers). */
function deriveSummary(visits: EcmLiveVisitRow[], now = new Date()): EcmLiveDashboardSummary {
  let completed = 0
  let completedOnTime = 0
  let completedLate = 0
  let outstanding = 0
  let inProgress = 0
  let potentialMissed = 0
  let confirmedMissed = 0
  let notDelivered = 0
  let missingCheckout = 0
  let missingCheckIn = 0

  for (const row of visits) {
    if (row.buckets.includes('notDelivered')) {
      notDelivered += 1
      continue
    }
    const done = isCompletedVisit(row)
    const missed = row.buckets.includes('confirmedMissed')
    if (done) {
      completed += 1
      if (row.buckets.includes('completedOnTime')) completedOnTime += 1
      else if (row.buckets.includes('completedLate')) completedLate += 1
      else {
        const arrival = String(row.arrivalClassification).toUpperCase()
        if (arrival === 'ON_TIME' || arrival === 'EARLY_ARRIVAL') completedOnTime += 1
        else if (arrival === 'LATE_ARRIVAL' || arrival === 'VERY_LATE_ARRIVAL') completedLate += 1
      }
    } else if (!missed) {
      outstanding += 1
    }
    if (row.buckets.includes('inProgress')) inProgress += 1
    if (row.buckets.includes('potentialMissed')) potentialMissed += 1
    if (missed) confirmedMissed += 1
    if (row.buckets.includes('missingCheckout')) missingCheckout += 1
    const startMs = new Date(row.plannedStartDateTime).getTime()
    if (!done && !missed && !row.actualCheckInAt && Number.isFinite(startMs) && startMs < now.getTime()) {
      missingCheckIn += 1
    }
  }

  const assessed = completedOnTime + completedLate
  return {
    total: visits.length,
    completed,
    completedOnTime,
    completedLate,
    completedOnTimePct:
      assessed > 0 ? Math.round((completedOnTime / assessed) * 1000) / 10 : null,
    outstanding,
    inProgress,
    potentialMissed,
    confirmedMissed,
    notDelivered,
    missingCheckout,
    missingCheckIn,
  }
}

function summaryMetricClass(active: boolean): string {
  return cn(
    'rounded-lg border px-3 py-2 text-left transition-colors',
    active ? 'border-primary/40 bg-primary/10' : 'border-border bg-card hover:bg-muted/40',
  )
}

export function EcmLiveMonitoringPanel({
  serviceUserId,
}: {
  /** When set, scopes the live dashboard to one service user. */
  serviceUserId?: string
} = {}) {
  const scoped = Boolean(serviceUserId)
  const { locationId } = useGlobalLocationScope()
  const period = useEcmOperationalPeriod('today')
  const {
    preset,
    dateFrom,
    dateTo,
    periodLabel,
    multiDay,
    operationalToday,
    operationalTimezone,
    setPreset,
    setDateFrom,
    setDateTo,
    applyPreset,
  } = period
  const [search, setSearch] = React.useState('')
  const [debouncedSearch, setDebouncedSearch] = React.useState('')
  const [listFilter, setListFilter] = React.useState<EcmLiveListBucket | 'all'>('all')
  const [selectedJobId, setSelectedJobId] = React.useState<string | null>(null)
  const [detailOpen, setDetailOpen] = React.useState(false)

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => window.clearTimeout(t)
  }, [search])

  const dashboard = useEcmLiveDashboard({
    dateFrom,
    dateTo,
    search: scoped ? undefined : debouncedSearch || undefined,
    locationId: scoped ? undefined : (locationId ?? undefined),
    serviceUserId,
    bucket: listFilter === 'all' ? undefined : listFilter,
  })
  const invalidateEcm = useInvalidateEcmQueries()

  // Return from schedule-board (SPA nav or tab focus) must not show stale tiles/queue.
  React.useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') invalidateEcm()
    }
    const onFocus = () => invalidateEcm()
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', onFocus)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', onFocus)
    }
  }, [invalidateEcm])

  // Remount after navigating back from visit workspace — force fresh exceptions + tiles.
  React.useEffect(() => {
    invalidateEcm()
  }, [invalidateEcm])

  const counts = dashboard.data?.counts
  const windows = dashboard.data?.windows ?? null
  const periodTotal = dashboard.data?.total ?? counts?.total ?? 0

  const [extraVisits, setExtraVisits] = React.useState<EcmLiveVisitRow[]>([])
  const [nextCursor, setNextCursor] = React.useState<string | null>(null)
  const [loadingMore, setLoadingMore] = React.useState(false)

  React.useEffect(() => {
    setExtraVisits([])
    setNextCursor(dashboard.data?.nextCursor ?? null)
  }, [
    dashboard.data?.refreshedAt,
    dateFrom,
    dateTo,
    debouncedSearch,
    locationId,
    serviceUserId,
    listFilter,
    dashboard.data?.nextCursor,
  ])

  const visits = React.useMemo(() => {
    const first = dashboard.data?.visits ?? []
    if (extraVisits.length === 0) return first
    const seen = new Set(first.map((v) => v.scheduledJobId))
    return [...first, ...extraVisits.filter((v) => !seen.has(v.scheduledJobId))]
  }, [dashboard.data?.visits, extraVisits])

  const summary = dashboard.data?.summary ?? deriveSummary(visits)

  const loadMoreVisits = async () => {
    if (!nextCursor || loadingMore) return
    setLoadingMore(true)
    try {
      const page = await fetchEcmLiveDashboard({
        dateFrom,
        dateTo,
        search: scoped ? undefined : debouncedSearch || undefined,
        locationId: scoped ? undefined : (locationId ?? undefined),
        serviceUserId,
        bucket: listFilter === 'all' ? undefined : listFilter,
        cursor: nextCursor,
        limit: 150,
      })
      setExtraVisits((prev) => [...prev, ...(page.visits ?? [])])
      setNextCursor(page.nextCursor ?? null)
    } finally {
      setLoadingMore(false)
    }
  }

  const openVisit = (jobId: string) => {
    setSelectedJobId(jobId)
    setDetailOpen(true)
  }

  const refreshAll = () => {
    invalidateEcm()
    void dashboard.refetch()
  }

  const toggleFilter = (id: EcmLiveListBucket) => {
    setListFilter((prev) => (prev === id ? 'all' : id))
  }

  const listLabel =
    listFilter === 'all'
      ? 'All visits'
      : listFilter === 'outstanding'
        ? 'Outstanding'
        : bucketLabel(
            listFilter,
            BUCKET_META.find((b) => b.id === listFilter)?.label ?? listFilter,
            windows,
          )
  const listTotal =
    listFilter === 'all' ? periodTotal : (dashboard.data?.bucketTotal ?? visits.length)
  // The rows on screen are still the previous tile's until the new list arrives.
  const listLoading = dashboard.isPlaceholderData
  const filterHidesAll = listFilter !== 'all' && visits.length === 0 && periodTotal > 0

  return (
    <div className="space-y-4" data-testid="ecm-live-monitoring-panel">
      {scoped ? null : <EcmHealthBanner />}
      <EcmOperationalPeriodCard
        preset={preset}
        dateFrom={dateFrom}
        dateTo={dateTo}
        periodLabel={periodLabel}
        operationalToday={dashboard.data?.operationalToday ?? operationalToday}
        operationalTimezone={dashboard.data?.operationalTimezone ?? operationalTimezone}
        onPresetChange={setPreset}
        onApplyPreset={applyPreset}
        onDateFromChange={setDateFrom}
        onDateToChange={setDateTo}
        hideLocation={scoped}
        testIdPrefix="ecm-live"
        footnote={
          <>
            Showing visits planned{' '}
            {multiDay ? (
              <>
                from{' '}
                <span className="font-medium text-foreground">
                  {formatPeriodDayShort(dateFrom)}
                </span>{' '}
                to{' '}
                <span className="font-medium text-foreground">
                  {formatPeriodDayShort(dateTo)}
                </span>
              </>
            ) : (
              <span className="font-medium text-foreground">
                {formatPeriodDayShort(dateFrom)}
              </span>
            )}
            . Due now / starting soon only count open visits for today.
          </>
        }
      >
        {scoped ? null : (
          <label className="relative min-w-[12rem] flex-1 space-y-1 text-xs sm:max-w-xs">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Search
            </span>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Service user or job…"
                className="h-9 pl-8"
              />
            </div>
          </label>
        )}
        <div className="space-y-1">
          <span className="invisible block text-xs leading-none" aria-hidden>
            Actions
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9"
            disabled={dashboard.isFetching}
            onClick={refreshAll}
          >
            {dashboard.isFetching ? (
              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-3.5 w-3.5" />
            )}
            Refresh
          </Button>
        </div>
      </EcmOperationalPeriodCard>

      {dashboard.isLoading ? (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
          <p className="text-sm text-muted-foreground">Loading live ECM…</p>
        </div>
      ) : dashboard.isError ? (
        <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="h-6 w-6" aria-hidden />
          </span>
          <p className="text-sm text-destructive">
            Could not load the ECM live dashboard. Check API permissions and that the ECM migration is
            applied.
          </p>
        </div>
      ) : (
        <>
          <EcmOpenEarlierVisitsCard
            open={dashboard.data?.openFromEarlierDays}
            onOpenVisit={openVisit}
          />
          <ContentCard className="p-3" data-testid="ecm-live-summary-strip">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">
                {multiDay ? `Period summary · ${periodLabel}` : `Day summary · ${formatPeriodDayShort(dateFrom)}`}
              </p>
              {summary.completedOnTimePct != null ? (
                <p className="text-xs tabular-nums text-muted-foreground">
                  {summary.completedOnTimePct}% of assessed completions on time
                </p>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {(
                [
                  {
                    key: 'total',
                    label: 'Total',
                    value: summary.total,
                    onClick: () => setListFilter('all'),
                    active: listFilter === 'all',
                  },
                  {
                    key: 'completed',
                    label: 'Completed',
                    value: summary.completed,
                    onClick: () => setListFilter('completed'),
                    active: listFilter === 'completed',
                  },
                  {
                    key: 'onTime',
                    label: 'On time',
                    value: summary.completedOnTime,
                    onClick: () => setListFilter('completedOnTime'),
                    active: listFilter === 'completedOnTime',
                  },
                  {
                    key: 'late',
                    label: 'Completed late',
                    value: summary.completedLate,
                    onClick: () => setListFilter('completedLate'),
                    active: listFilter === 'completedLate',
                  },
                  {
                    key: 'outstanding',
                    label: 'Outstanding',
                    value: summary.outstanding,
                    onClick: () => setListFilter('outstanding'),
                    active: listFilter === 'outstanding',
                  },
                  {
                    key: 'inProgress',
                    label: 'In progress',
                    value: summary.inProgress,
                    onClick: () => setListFilter('inProgress'),
                    active: listFilter === 'inProgress',
                  },
                ] as const
              ).map((m) => (
                <button
                  key={m.key}
                  type="button"
                  className={summaryMetricClass(m.active)}
                  onClick={m.onClick}
                >
                  <p className="text-[11px] text-muted-foreground">{m.label}</p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{m.value}</p>
                </button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              <span>
                Missing check-in <span className="tabular-nums text-foreground">{summary.missingCheckIn}</span>
              </span>
              <span>
                Missing checkout{' '}
                <span className="tabular-nums text-foreground">{summary.missingCheckout}</span>
              </span>
              <span>
                Potential missed{' '}
                <span className="tabular-nums text-foreground">{summary.potentialMissed}</span>
              </span>
              <span>
                Confirmed missed{' '}
                <span className="tabular-nums text-foreground">{summary.confirmedMissed}</span>
              </span>
              {summary.notDelivered ? (
                <span>
                  Not delivered{' '}
                  <span className="tabular-nums text-foreground">{summary.notDelivered}</span>
                </span>
              ) : null}
            </div>
          </ContentCard>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {BUCKET_META.map((b) => {
              const value = counts?.[b.id] ?? 0
              const active = listFilter === b.id
              const label = bucketLabel(b.id, b.label, windows)
              return (
                <button
                  key={b.id}
                  type="button"
                  className={tileClass(b.tone, active)}
                  title={label}
                  onClick={() => toggleFilter(b.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[11px] font-medium leading-snug text-muted-foreground">
                      {label}
                    </p>
                    <span
                      className={cn(
                        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                        BUCKET_TONE_ICON[b.tone],
                      )}
                    >
                      {b.icon}
                    </span>
                  </div>
                  <p className="mt-2 text-lg font-semibold tabular-nums text-foreground">{value}</p>
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <p className="inline-flex flex-wrap items-center gap-1.5">
              <ListFilter className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {listLoading ? 'Loading' : `Showing ${visits.length} of ${listTotal}`} · {listLabel}
              {' · '}
              refreshed{' '}
              {dashboard.data?.refreshedAt
                ? formatOpsClockTime(dashboard.data.refreshedAt)
                : '—'}
              {' · '}
              Auto-refresh every 60s
            </p>
            {listFilter !== 'all' ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setListFilter('all')}
              >
                Clear tile filter
              </Button>
            ) : null}
          </div>

          <EcmVisitsTable
            rows={listLoading ? [] : visits}
            onOpen={(row) => openVisit(row.scheduledJobId)}
            emptyState={
                <div className="flex flex-col items-center justify-center gap-3">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <CircleHelp className="h-6 w-6" aria-hidden />
                  </span>
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-foreground">
                      {listLoading
                        ? 'Loading visits…'
                        : filterHidesAll
                          ? 'No visits in this tile'
                          : 'No visits in this view'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {listLoading
                        ? null
                        : filterHidesAll
                        ? 'Click Total on the summary strip, or clear the tile filter, to see visits again.'
                        : scoped
                          ? `No ECM visits for this service user in ${periodLabel}. Pick a period that includes scheduled visits, clear filters, or refresh.`
                          : 'Try another period, clear filters, or refresh.'}
                    </p>
                    {filterHidesAll && !listLoading ? (
                      <div className="pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setListFilter('all')}
                        >
                          Reset filters
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </div>
            }
          />

          {nextCursor && !listLoading ? (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loadingMore}
                onClick={() => void loadMoreVisits()}
              >
                {loadingMore ? (
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                ) : null}
                Load more visits
              </Button>
            </div>
          ) : null}
        </>
      )}

      <EcmVisitDetailDialog
        open={detailOpen}
        onOpenChange={(open) => {
          setDetailOpen(open)
          if (!open) invalidateEcm()
        }}
        jobId={selectedJobId}
      />
    </div>
  )
}
