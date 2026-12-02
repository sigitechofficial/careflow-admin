import * as React from 'react'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  Loader2,
  PoundSterling,
  Receipt,
  Trash2,
} from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { useAuthStore } from '@/features/auth/store'
import {
  BillingExceptionBadge,
  formatBillingLabel,
  VisitReconStatusBadge,
} from '@/features/billing/components/BillingStatusBadge'
import { VisitReconciliationDetailDialog } from '@/features/billing/components/VisitReconciliationDetailDialog'
import {
  useClearAllVisitReconciliations,
  useVisitReconciliations,
} from '@/features/billing/hooks/useVisitReconciliations'
import type { VisitReconciliationRow } from '@/features/billing/types/visit-reconciliation.types'
import type { VisitReconciliationStatus } from '@/features/billing/types/billing.types'
import { buildEcmVisitsCsv, EcmVisitsTable } from '@/features/ecm/components/EcmVisitsTable'
import { EcmVisitDetailDialog } from '@/features/ecm/components/EcmVisitDetailDialog'
import {
  useFetchAllServiceUserVisits,
  useServiceUserVisitCounts,
  useServiceUserVisitPage,
} from '@/features/ecm/hooks/useEcm'
import type { SuVisitBucketKey, SuVisitPeriod } from '@/features/ecm/types/ecm.types'
import { operationalTodayIso } from '@/shared/lib/operational-day.util'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/button'
import { ContentCard, ContentSectionHeader } from '@/shared/ui/content-section'
import { cn } from '@/shared/lib/utils'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/dialog'

function parseMoney(value: string | null | undefined): number {
  if (!value) return 0
  const n = Number(String(value).replace(/[^0-9.-]/g, ''))
  return Number.isFinite(n) ? n : 0
}

function formatGbp(amount: number): string {
  return `£${amount.toFixed(2)}`
}

/** Pay-only / invoice-rejected: funders are not billed (priced amount is reference only). */
function isFunderNotCharged(status: VisitReconciliationStatus): boolean {
  return status === 'APPROVED_FOR_PAY' || status === 'REJECTED_FOR_INVOICE'
}

/** Invoice-only / pay-rejected: carer is not paid (priced amount is reference only). */
function isCarerNotPaid(status: VisitReconciliationStatus): boolean {
  return status === 'APPROVED_FOR_INVOICE' || status === 'REJECTED_FOR_PAY'
}

function effectiveFunderCharge(row: VisitReconciliationRow): number {
  if (isFunderNotCharged(row.status)) return 0
  return parseMoney(row.billableAmount)
}

function shiftMonth(month: string, delta: number): string {
  const [y = 1970, m = 1] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

/** SU Visits tab period choice (default all time). */
type PeriodChoice = 'all' | 'thisMonth' | 'lastMonth' | 'month'

function periodRange(choice: PeriodChoice, month: string): SuVisitPeriod {
  const thisMonth = operationalTodayIso().slice(0, 7)
  if (choice === 'thisMonth') return monthDateRange(thisMonth)
  if (choice === 'lastMonth') return monthDateRange(shiftMonth(thisMonth, -1))
  if (choice === 'month') return monthDateRange(month)
  return {}
}

const PAGE_SIZE = 50

function monthLabel(month: string): string {
  const [y = 1970, m = 1] = month.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  )
}

function monthDateRange(month: string): { dateFrom: string; dateTo: string } {
  const [y = 1970, m = 1] = month.split('-').map(Number)
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { dateFrom: `${month}-01`, dateTo: `${month}-${String(lastDay).padStart(2, '0')}` }
}

function FunderChargeCell({ row }: { row: VisitReconciliationRow }) {
  if (isFunderNotCharged(row.status)) {
    return (
      <div>
        <span className="font-medium tabular-nums text-foreground">£0.00</span>
        <div className="text-[11px] text-muted-foreground">
          Not billed
          {row.billableAmount ? ` · priced ${row.billableAmount}` : ''}
        </div>
      </div>
    )
  }
  return (
    <>
      <span className="font-medium tabular-nums text-foreground">{row.billableAmount ?? '—'}</span>
      {row.approvedBillable && row.approvedBillable !== '—' ? (
        <div className="text-[11px] text-muted-foreground">{row.approvedBillable}</div>
      ) : null}
    </>
  )
}

function CarerPayCell({ row }: { row: VisitReconciliationRow }) {
  if (isCarerNotPaid(row.status)) {
    return (
      <div>
        <span className="font-medium text-foreground">£0.00</span>
        <div className="text-[11px]">
          Not paid
          {row.payableAmount ? ` · priced ${row.payableAmount}` : ''}
        </div>
      </div>
    )
  }
  return <>{row.payableAmount ?? '—'}</>
}

/** Empty state per card (2 Dec 2026): what "none" means for that group, and how to widen the view. */
const SU_VISIT_EMPTY: Record<SuVisitBucketKey, { title: string; body: string }> = {
  all: {
    title: 'No visits',
    body: 'Visits show here once the rota is generated from this client’s visit plan.',
  },
  completed: { title: 'No completed visits', body: 'No visit has been marked complete in this period.' },
  upcoming: {
    title: 'No upcoming visits',
    body: 'Nothing is booked ahead. Check the visit plan and generate the rota if visits should be coming up.',
  },
  inProgress: { title: 'No visit in progress', body: 'No carer is on a visit for this client right now.' },
  past: {
    title: 'Nothing to check',
    body: 'Every visit whose time has passed in this period was completed.',
  },
}

function SuVisitsEmptyState({
  bucket,
  periodLabel,
  onShowAll,
  onAllTime,
}: {
  bucket: SuVisitBucketKey
  periodLabel: string
  /** Shown when a card filter is on. */
  onShowAll?: () => void
  /** Shown when a period other than all time is chosen. */
  onAllTime?: () => void
}) {
  const copy = SU_VISIT_EMPTY[bucket]
  return (
    <div
      className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-10 text-center"
      data-testid="service-user-visits-empty"
    >
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-muted">
        <ClipboardList className="h-5 w-5 text-muted-foreground" aria-hidden />
      </span>
      <p className="text-sm font-medium text-foreground">
        {copy.title} · {periodLabel}
      </p>
      <p className="max-w-md text-sm text-muted-foreground">{copy.body}</p>
      {onShowAll || onAllTime ? (
        <div className="mt-1 flex flex-wrap justify-center gap-2">
          {onShowAll ? (
            <Button type="button" variant="outline" size="sm" onClick={onShowAll}>
              Show all visits
            </Button>
          ) : null}
          {onAllTime ? (
            <Button type="button" variant="outline" size="sm" onClick={onAllTime}>
              Show all time
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

const SU_VISIT_CARDS: { key: SuVisitBucketKey; label: string; hint: string; tone: string }[] = [
  { key: 'all', label: 'All', hint: 'Every visit in the period', tone: 'border-border bg-card text-foreground' },
  {
    key: 'completed',
    label: 'Completed',
    hint: 'Visits done (marked complete)',
    tone: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200',
  },
  {
    key: 'upcoming',
    label: 'Upcoming',
    hint: 'Still to come (cancelled ones are only in All)',
    tone: 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200',
  },
  {
    key: 'inProgress',
    label: 'In progress',
    hint: 'A carer is on the visit now',
    tone: 'border-violet-200 bg-violet-50 text-violet-900 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-200',
  },
  {
    key: 'past',
    label: 'Past',
    hint: 'Time has passed and the visit isn’t completed (missed, cancelled or not recorded)',
    tone: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200',
  },
]

function StatCard({
  title,
  value,
  hint,
}: {
  title: string
  value: string | number
  hint: string
}) {
  return (
    <ContentCard className="space-y-1 p-4">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <p className="text-2xl font-semibold tabular-nums text-foreground">{value}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </ContentCard>
  )
}

export function ServiceUserEditVisitsPanel({ serviceUserId }: { serviceUserId: string }) {
  const canRead = useAuthStore(
    s =>
      s.can('service_users.read') ||
      s.can('service_users.update') ||
      s.can('billing.visit_reconciliations.read' as never),
  )
  const canOpenBilling = useAuthStore(s =>
    s.can('billing.visit_reconciliations.read' as never),
  )
  const canManage = useAuthStore(s =>
    s.can('billing.visit_reconciliations.manage' as never),
  )

  const canReadEcm = useAuthStore(s => s.can('ecm.read') || s.can('ecm.monitor'))

  const [detailRow, setDetailRow] = React.useState<VisitReconciliationRow | null>(null)
  const [ecmJobId, setEcmJobId] = React.useState<string | null>(null)
  const [deleteAllOpen, setDeleteAllOpen] = React.useState(false)
  const clearAllMutation = useClearAllVisitReconciliations()

  const query = useVisitReconciliations({
    serviceUserId,
    limit: 100,
  })

  const rows = React.useMemo(() => {
    const list = query.data?.rows ?? []
    return [...list].sort((a, b) => {
      const byDate = (b.date || '').localeCompare(a.date || '')
      if (byDate !== 0) return byDate
      return (b.plannedArrival || b.planned || '').localeCompare(a.plannedArrival || a.planned || '')
    })
  }, [query.data?.rows])

  const totals = React.useMemo(() => {
    let charged = 0
    let withCharge = 0
    let missingCharge = 0
    for (const row of rows) {
      if (isFunderNotCharged(row.status)) {
        // Explicitly not billed — do not count priced reference amounts.
        continue
      }
      const amount = effectiveFunderCharge(row)
      if (amount > 0) {
        charged += amount
        withCharge += 1
      } else if (!row.billableAmount) {
        missingCharge += 1
      }
    }
    return { charged, withCharge, missingCharge, visitCount: rows.length }
  }, [rows])

  const visitTotal = query.data?.meta.total ?? rows.length

  // Visits: all time by default; period, group (card) and page are chosen by the user (2 Dec 2026).
  const [periodChoice, setPeriodChoice] = React.useState<PeriodChoice>('all')
  const [month, setMonth] = React.useState(() => operationalTodayIso().slice(0, 7))
  const [bucket, setBucket] = React.useState<SuVisitBucketKey>('all')
  const [page, setPage] = React.useState(1)
  const period = React.useMemo(() => periodRange(periodChoice, month), [periodChoice, month])
  React.useEffect(() => setPage(1), [period, bucket])

  const countsQuery = useServiceUserVisitCounts(serviceUserId, period, canRead && canReadEcm)
  const pageQuery = useServiceUserVisitPage(
    serviceUserId,
    period,
    { bucket, page, limit: PAGE_SIZE },
    canRead && canReadEcm,
  )
  const fetchAllVisits = useFetchAllServiceUserVisits()
  const [exporting, setExporting] = React.useState(false)
  const reconByJob = React.useMemo(() => {
    const map = new Map<string, VisitReconciliationRow>()
    for (const row of rows) {
      if (row.scheduledJobId && !map.has(row.scheduledJobId)) map.set(row.scheduledJobId, row)
    }
    return map
  }, [rows])

  const visitRows = pageQuery.data?.rows ?? []
  const visitTotalInView = pageQuery.data?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(visitTotalInView / PAGE_SIZE))
  const periodLabel =
    periodChoice === 'all'
      ? 'all time'
      : monthLabel(periodChoice === 'month' ? month : (period.dateFrom ?? '').slice(0, 7))

  const downloadCsv = async () => {
    setExporting(true)
    try {
      const all = await fetchAllVisits(serviceUserId, period, bucket === 'all' ? null : bucket)
      const recon = (jobId: string) => reconByJob.get(jobId)
      const csv = buildEcmVisitsCsv(all, [
        {
          header: 'Funder charge',
          value: row => {
            const r = recon(row.scheduledJobId)
            if (!r) return ''
            return isFunderNotCharged(r.status) ? '£0.00' : (r.billableAmount ?? '')
          },
        },
        {
          header: 'Carer pay',
          value: row => {
            const r = recon(row.scheduledJobId)
            if (!r) return ''
            return isCarerNotPaid(r.status) ? '£0.00' : (r.payableAmount ?? '')
          },
        },
        {
          header: 'Billing status',
          value: row => {
            const r = recon(row.scheduledJobId)
            return r ? formatBillingLabel(r.status) : 'Not reconciled'
          },
        },
      ])
      // BOM so Excel reads £ and other UTF-8 characters correctly.
      const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `service-user-visits-${periodChoice === 'all' ? 'all-time' : (period.dateFrom ?? '').slice(0, 7)}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      toastApiError(err, 'Could not export visits.')
    } finally {
      setExporting(false)
    }
  }

  const handleDeleteAll = async () => {
    try {
      const data = await clearAllMutation.mutateAsync({ serviceUserId })
      setDetailRow(null)
      setDeleteAllOpen(false)
      toastSuccess(
        data.visitReconciliations > 0
          ? `Cleared ${data.visitReconciliations} billing record(s) for this service user.`
          : 'No billing records to clear.',
      )
    } catch (err) {
      toastApiError(err, 'Could not clear billing records.')
    }
  }

  if (!canRead) {
    return (
      <p className="text-sm text-muted-foreground">
        You do not have permission to view visit charges for this service user.
      </p>
    )
  }

  return (
    <div className="space-y-6" data-testid="service-user-visits-panel">
      <div className="space-y-4" data-testid="service-user-visits-billing">
        <ContentSectionHeader
          title="Billing"
          description="Funder charge and carer pay from visit reconciliation, across all time."
          action={
            <div className="flex flex-wrap items-center gap-2">
              {canManage && visitTotal > 0 ? (
                <AlertDialog open={deleteAllOpen} onOpenChange={setDeleteAllOpen}>
                  <AlertDialogTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={clearAllMutation.isPending}
                      data-testid="service-user-visits-delete-all"
                    >
                      {clearAllMutation.isPending ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      {clearAllMutation.isPending ? 'Clearing…' : 'Clear billing records'}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Clear billing records for this service user?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This removes {visitTotal} reconciled visit{visitTotal === 1 ? '' : 's'} and any
                        linked payroll / invoice lines for this client only. Scheduled visits are not
                        deleted — you can sync completed visits again afterwards. This cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel disabled={clearAllMutation.isPending}>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        disabled={clearAllMutation.isPending}
                        onClick={e => {
                          e.preventDefault()
                          void handleDeleteAll()
                        }}
                      >
                        {clearAllMutation.isPending ? 'Clearing…' : 'Clear billing records'}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : null}
              {canOpenBilling ? (
                <Button variant="outline" size="sm" asChild>
                  <Link to="/billing/visit-reconciliation" search={{ serviceUserId }}>
                    Open visit reconciliation
                    <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                  </Link>
                </Button>
              ) : null}
            </div>
          }
        />
        {query.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading billing…
          </div>
        ) : query.isError ? (
          <p className="text-sm text-destructive">Could not load billing for this service user.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Reconciled visits"
              value={totals.visitCount}
              hint="Visits checked for billing (all time)"
            />
            <StatCard
              title="Total charged"
              value={formatGbp(totals.charged)}
              hint="Sum actually billed to funders (excludes carer-pay-only visits)"
            />
            <StatCard
              title="With charge"
              value={totals.withCharge}
              hint="Visits approved for funder billing with an amount"
            />
            <StatCard
              title="Missing charge"
              value={totals.missingCharge}
              hint="No billable amount yet — check charge card"
            />
          </div>
        )}
      </div>

      <div className="space-y-4 border-t border-border pt-6">
        <ContentSectionHeader
          title="Visits"
          description="This client’s visits with the same columns as ECM live monitoring. Tap a count to show only those visits."
        />
        {!canReadEcm ? (
          <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            You need ECM access to see the visits for this service user.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                Period
                <span className="relative inline-flex">
                  <select
                    className="h-8 appearance-none rounded-md border border-border bg-background pl-2.5 pr-8 text-sm text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={periodChoice}
                    onChange={e => setPeriodChoice(e.target.value as PeriodChoice)}
                    data-testid="service-user-visits-period"
                  >
                    <option value="all">All time</option>
                    <option value="thisMonth">This month</option>
                    <option value="lastMonth">Last month</option>
                    <option value="month">Choose month…</option>
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                </span>
              </label>
              {periodChoice === 'month' ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Previous month"
                    onClick={() => setMonth(m => shiftMonth(m, -1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="min-w-[9rem] text-center text-sm font-medium text-foreground">
                    {monthLabel(month)}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Next month"
                    onClick={() => setMonth(m => shiftMonth(m, 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </>
              ) : null}
              {pageQuery.isFetching || countsQuery.isFetching ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="ml-auto"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                disabled={visitTotalInView === 0 || exporting}
                onClick={() => void downloadCsv()}
                data-testid="service-user-visits-export-csv"
              >
                {exporting ? 'Exporting…' : 'Export CSV'}
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5" data-testid="service-user-visit-counts">
              {SU_VISIT_CARDS.map(c => {
                const active = bucket === c.key
                return (
                  <button
                    key={c.key}
                    type="button"
                    title={c.hint}
                    aria-pressed={active}
                    onClick={() => setBucket(active && c.key !== 'all' ? 'all' : c.key)}
                    className={cn(
                      'rounded-xl border p-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      c.tone,
                      active ? 'ring-2 ring-primary' : 'hover:opacity-90',
                    )}
                    data-testid={`service-user-visit-count-${c.key}`}
                  >
                    <p className="text-xs font-medium">{c.label}</p>
                    <p className="text-2xl font-semibold tabular-nums">
                      {countsQuery.data ? countsQuery.data[c.key] : '…'}
                    </p>
                  </button>
                )
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              {bucket === 'all'
                ? `Showing all visits · ${periodLabel}. Tap a count to show only those visits.`
                : `Showing ${SU_VISIT_CARDS.find(c => c.key === bucket)?.label.toLowerCase()} visits · ${periodLabel} — tap the card again to show all.`}
            </p>

            {pageQuery.isError ? (
              <p className="text-sm text-destructive">Could not load visits.</p>
            ) : pageQuery.isLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading visits…
              </div>
            ) : visitRows.length === 0 && !pageQuery.isFetching ? (
              <SuVisitsEmptyState
                bucket={bucket}
                periodLabel={periodLabel}
                onShowAll={bucket !== 'all' ? () => setBucket('all') : undefined}
                onAllTime={periodChoice !== 'all' ? () => setPeriodChoice('all') : undefined}
              />
            ) : (
              <EcmVisitsTable
                rows={visitRows}
                onOpen={row => setEcmJobId(row.scheduledJobId)}
                emptyState={
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                      <ClipboardList className="h-5 w-5" aria-hidden />
                    </span>
                    {bucket === 'all' ? 'No visits' : 'No visits of this kind'} for this service user · {periodLabel}.
                  </div>
                }
                extraColumns={[            {
              key: 'funder-charge',
              header: (
                <span className="inline-flex items-center gap-1.5">
                  <Receipt className="h-3.5 w-3.5" aria-hidden />
                  Funder charge
                </span>
              ),
              className: 'whitespace-nowrap',
              render: row => {
                const recon = reconByJob.get(row.scheduledJobId)
                return recon ? (
                  <FunderChargeCell row={recon} />
                ) : (
                  <span className="text-muted-foreground">—</span>
                )
              },
            },
            {
              key: 'carer-pay',
              header: (
                <span className="inline-flex items-center gap-1.5">
                  <PoundSterling className="h-3.5 w-3.5" aria-hidden />
                  Carer pay
                </span>
              ),
              className: 'whitespace-nowrap tabular-nums text-muted-foreground',
              render: row => {
                const recon = reconByJob.get(row.scheduledJobId)
                return recon ? <CarerPayCell row={recon} /> : '—'
              },
            },
            {
              key: 'billing',
              header: 'Billing',
              render: row => {
                const recon = reconByJob.get(row.scheduledJobId)
                return recon ? (
                  <div className="flex flex-col items-start gap-1">
                    <VisitReconStatusBadge status={recon.status} />
                    {recon.exceptions?.length ? (
                      <div className="flex flex-wrap gap-1">
                        {recon.exceptions.slice(0, 2).map(ex => (
                          <BillingExceptionBadge key={`${recon.id}-${ex.code}`} code={ex.code} />
                        ))}
                      </div>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                      onClick={() => setDetailRow(recon)}
                    >
                      View
                    </Button>
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">Not reconciled</span>
                )
              },
            },
                ]}
              />
            )}
            {visitTotalInView > PAGE_SIZE ? (
              <div className="flex items-center justify-end gap-2 text-sm" data-testid="service-user-visits-pager">
                <span className="text-muted-foreground">
                  {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, visitTotalInView)} of {visitTotalInView}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(p => p - 1)}
                >
                  Previous
                </Button>
                <span className="text-muted-foreground">
                  Page {page} of {pageCount}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= pageCount}
                  onClick={() => setPage(p => p + 1)}
                >
                  Next
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>

      <EcmVisitDetailDialog
        open={Boolean(ecmJobId)}
        onOpenChange={open => {
          if (!open) setEcmJobId(null)
        }}
        jobId={ecmJobId}
      />

      <VisitReconciliationDetailDialog
        open={Boolean(detailRow)}
        onOpenChange={open => {
          if (!open) setDetailRow(null)
        }}
        row={detailRow}
      />
    </div>
  )
}
