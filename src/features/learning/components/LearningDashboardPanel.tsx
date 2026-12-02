import * as React from 'react'
import { Link } from '@tanstack/react-router'
import {
  CalendarX,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  Download,
  FileCheck2,
  Loader2,
  MessageSquareWarning,
  RefreshCw,
  UserPlus,
  Video,
} from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { cn } from '@/shared/lib/utils'
import { formatOrganisationDate, formatOrganisationTime } from '@/shared/lib/organisation-display-format.store'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { ApiError } from '@/shared/api/api-client'
import { useAuthStore } from '@/features/auth/store'
import {
  useExportLearningCompliance,
  useLearningDashboard,
  useLearningDashboardAttention,
} from '@/features/learning/hooks/useLearning'
import { useGlobalLocationScope } from '@/features/locations/hooks/useGlobalLocationScope'
import { LEARNING_PATHS } from '@/features/learning/learning-routes'
import { LearningModuleFlowPanel } from '@/features/learning/components/LearningModuleFlowPanel'
import { AssignmentWizardDialog } from '@/features/learning/components/AssignmentWizardDialog'
import type {
  LearningAttentionCarer,
  LearningAttentionIssue,
  LearningCompletionGap,
} from '@/features/learning/types/learning.types'

/**
 * Learning dashboard (redesign 1 Dec 2026, from the design handoff PDF): operational issues first
 * (carers requiring attention, needs your action), then completion gaps and sessions, then evidence access.
 * Every number comes from GET /learning/dashboard/summary or /attention; nothing is estimated here.
 */

type LinkTarget = { to: string; search?: Record<string, string> }

const ASSIGNMENTS = LEARNING_PATHS.assignments
const CERTIFICATES = LEARNING_PATHS.certificates
const COMPLIANCE = LEARNING_PATHS.compliance

const DANGER = 'text-red-700 dark:text-red-300'
const WARNING = 'text-amber-700 dark:text-amber-300'

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase())
    .join('')
}

function Skeleton({ className }: { className?: string }) {
  return <span className={cn('block animate-pulse rounded bg-muted', className)} aria-hidden />
}

function Panel({
  title,
  description,
  action,
  children,
  testId,
}: {
  title: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
  testId?: string
}) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm md:p-5" data-testid={testId}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </section>
  )
}

function PanelLink({ target, children }: { target: LinkTarget; children: React.ReactNode }) {
  return (
    <Link
      to={target.to}
      search={target.search as never}
      className="inline-flex items-center gap-0.5 text-xs font-medium text-primary hover:underline"
    >
      {children}
      <ChevronRight className="h-3.5 w-3.5" aria-hidden />
    </Link>
  )
}

function KpiCard({
  label,
  value,
  valueTone,
  loading,
  children,
  footer,
  testId,
}: {
  label: string
  value: React.ReactNode
  valueTone?: string
  loading: boolean
  children?: React.ReactNode
  footer: React.ReactNode
  testId: string
}) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-border bg-card p-4 shadow-sm" data-testid={testId}>
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <div className="flex-1">
        {loading ? (
          <div className="mt-2 space-y-2">
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        ) : (
          <>
            <p className={cn('mt-1 text-3xl font-display font-bold tabular-nums', valueTone ?? 'text-foreground')}>
              {value}
            </p>
            <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">{children}</div>
          </>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-2.5">{footer}</div>
    </div>
  )
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: Array<{ value: T; label: string }>
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-lg bg-muted/60 p-1">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === o.value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ─── Carers requiring attention ──────────────────────────────────────────────

const ISSUE_OPTIONS: Array<{ value: LearningAttentionIssue; label: string }> = [
  { value: 'ALL', label: 'All issues' },
  { value: 'OVERDUE', label: 'Overdue training' },
  { value: 'EXPIRED', label: 'Expired certificates' },
]

function CountLink({ n, target, label }: { n: number; target: LinkTarget; label: string }) {
  if (!n) return <span className="text-muted-foreground">—</span>
  return (
    <Link
      to={target.to}
      search={target.search as never}
      className={cn('font-semibold tabular-nums hover:underline', DANGER)}
      aria-label={label}
    >
      {n}
    </Link>
  )
}

function CarerIssues({ carer }: { carer: LearningAttentionCarer }) {
  return (
    <ul className="space-y-1.5 py-2 text-xs">
      {carer.items.map(item => (
        <li key={`${item.kind}-${item.id}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
          <span className="min-w-0">
            <span className="font-medium text-foreground">{item.courseTitle}</span>
            <span className={cn('ml-2', DANGER)}>
              {item.kind === 'OVERDUE' ? 'Overdue' : 'Certificate expired'}
            </span>
            {item.date ? (
              <span className="ml-2 text-muted-foreground">
                {item.kind === 'OVERDUE' ? 'Due' : 'Expired'} {formatOrganisationDate(item.date)}
              </span>
            ) : null}
          </span>
          {item.kind === 'OVERDUE' ? (
            <PanelLink target={{ to: ASSIGNMENTS, search: { open: item.id } }}>Open assignment</PanelLink>
          ) : (
            <PanelLink target={{ to: CERTIFICATES, search: { tab: 'EXPIRED', q: carer.name } }}>
              Open certificate
            </PanelLink>
          )}
        </li>
      ))}
    </ul>
  )
}

function CarersAttentionPanel({
  locationId,
  summary,
}: {
  locationId: string | null
  /** Totals from the dashboard summary; this list replaced the separate KPI card (1 Dec 2026). */
  summary: { carers: number; overdue: number; expired: number } | null
}) {
  const [issue, setIssue] = React.useState<LearningAttentionIssue>('ALL')
  const [expanded, setExpanded] = React.useState<string | null>(null)
  const q = useLearningDashboardAttention(locationId, issue)
  const carers = q.data?.carers ?? []
  const total = q.data?.total ?? 0
  const showBranch = !locationId

  const toggle = (id: string) => setExpanded(prev => (prev === id ? null : id))
  const overdueTarget = (c: LearningAttentionCarer): LinkTarget => ({ to: ASSIGNMENTS, search: { tab: 'OVERDUE', q: c.name } })
  const expiredTarget = (c: LearningAttentionCarer): LinkTarget => ({ to: CERTIFICATES, search: { tab: 'EXPIRED', q: c.name } })
  // One-carer view of the training matrix (1 Dec 2026).
  const nameTarget = (c: LearningAttentionCarer): LinkTarget => ({ to: COMPLIANCE, search: { employeeId: c.employeeId } })

  return (
    <Panel
      title="Carers requiring attention"
      description={
        summary == null
          ? 'Carers with overdue training or expired certificates.'
          : summary.carers
            ? `${plural(summary.carers, 'carer')} · ${plural(summary.overdue, 'overdue assignment')} · ${plural(summary.expired, 'expired certificate')}`
            : 'No carers have overdue training or expired certificates.'
      }
      testId="dashboard-carers-attention"
      action={total ? <PanelLink target={{ to: COMPLIANCE }}>View all {total}</PanelLink> : null}
    >
      <Segmented value={issue} options={ISSUE_OPTIONS} onChange={v => { setIssue(v); setExpanded(null) }} label="Filter carers" />

      {q.isLoading ? (
        <div className="mt-3 space-y-3">
          {[0, 1, 2].map(i => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      ) : q.isError ? (
        <ErrorLine onRetry={() => void q.refetch()} />
      ) : !carers.length ? (
        <p className="mt-4 text-sm text-muted-foreground">
          {issue === 'OVERDUE'
            ? 'No carers have overdue training.'
            : issue === 'EXPIRED'
              ? 'No carers have expired certificates.'
              : 'No carers currently have overdue training or expired certificates.'}
        </p>
      ) : (
        <>
          {/* Table from small screens up */}
          <table className="mt-3 hidden w-full text-sm sm:table">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 font-medium">Carer</th>
                {showBranch ? <th className="py-2 font-medium">Branch</th> : null}
                <th className="w-20 py-2 text-center font-medium">Overdue</th>
                <th className="w-20 py-2 text-center font-medium">Expired</th>
                <th className="w-10 py-2">
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {carers.map(c => (
                <React.Fragment key={c.employeeId}>
                  <tr className="border-b border-border last:border-0">
                    <td className="py-2">
                      <Link
                        to={nameTarget(c).to}
                        search={nameTarget(c).search as never}
                        className="inline-flex items-center gap-2 font-medium text-foreground hover:underline"
                      >
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
                          {initials(c.name)}
                        </span>
                        {c.name}
                      </Link>
                    </td>
                    {showBranch ? <td className="py-2 text-xs text-muted-foreground">{c.branch ?? '—'}</td> : null}
                    <td className="py-2 text-center">
                      <CountLink n={c.overdue} target={overdueTarget(c)} label={`${c.name}: overdue training`} />
                    </td>
                    <td className="py-2 text-center">
                      <CountLink n={c.expired} target={expiredTarget(c)} label={`${c.name}: expired certificates`} />
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => toggle(c.employeeId)}
                        aria-expanded={expanded === c.employeeId}
                        aria-label={`${expanded === c.employeeId ? 'Hide' : 'Show'} details for ${c.name}`}
                        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <ChevronDown
                          className={cn('h-4 w-4 transition-transform', expanded === c.employeeId && 'rotate-180')}
                          aria-hidden
                        />
                      </button>
                    </td>
                  </tr>
                  {expanded === c.employeeId ? (
                    <tr className="border-b border-border bg-muted/30">
                      <td colSpan={showBranch ? 5 : 4} className="px-2">
                        <CarerIssues carer={c} />
                      </td>
                    </tr>
                  ) : null}
                </React.Fragment>
              ))}
            </tbody>
          </table>

          {/* Cards on phones */}
          <ul className="mt-3 divide-y divide-border sm:hidden">
            {carers.map(c => (
              <li key={c.employeeId} className="py-2">
                <button
                  type="button"
                  onClick={() => toggle(c.employeeId)}
                  aria-expanded={expanded === c.employeeId}
                  className="flex w-full items-center justify-between gap-3 text-left"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">{c.name}</span>
                    {showBranch && c.branch ? (
                      <span className="block truncate text-xs text-muted-foreground">{c.branch}</span>
                    ) : null}
                    <span className={cn('block text-xs', DANGER)}>
                      {[c.overdue ? `${c.overdue} overdue` : null, c.expired ? `${c.expired} expired` : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <ChevronDown
                    className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', expanded === c.employeeId && 'rotate-180')}
                    aria-hidden
                  />
                </button>
                {expanded === c.employeeId ? <CarerIssues carer={c} /> : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  )
}

// ─── Needs your action ───────────────────────────────────────────────────────

function ActionRow({
  icon,
  label,
  hint,
  count,
  target,
  loading,
}: {
  icon: React.ReactNode
  label: string
  hint: string
  count: number
  target: LinkTarget
  loading: boolean
}) {
  const active = !loading && count > 0
  return (
    <li>
      <Link
        to={target.to}
        search={target.search as never}
        className="flex items-center gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-muted/40"
      >
        <span
          className={cn(
            'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
            active ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300' : 'bg-muted text-muted-foreground',
          )}
          aria-hidden
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block text-sm font-medium', !active && 'text-muted-foreground')}>{label}</span>
          <span className="block text-xs text-muted-foreground">{hint}</span>
        </span>
        <span
          className={cn(
            'flex shrink-0 items-center gap-1 text-base font-semibold tabular-nums',
            active ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {loading ? <Skeleton className="h-4 w-5" /> : count}
          <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
        </span>
      </Link>
    </li>
  )
}

// ─── Course completion gaps ──────────────────────────────────────────────────

function GapRow({ gap, target }: { gap: LearningCompletionGap; target: LinkTarget }) {
  return (
    <li>
      <Link to={target.to} search={target.search as never} className="block rounded-md px-1 py-1.5 hover:bg-muted/40">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
          <span className="min-w-0 truncate font-medium text-foreground">{gap.title}</span>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {gap.completed} of {gap.assigned} · {gap.outstanding} outstanding · {gap.percent}%
          </span>
        </span>
        <span className="mt-1 block h-1.5 rounded-full bg-muted">
          <span className="block h-1.5 rounded-full bg-primary" style={{ width: `${gap.percent}%` }} />
        </span>
      </Link>
    </li>
  )
}

function ErrorLine({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
      Couldn&apos;t load this. Try again.
      <Button size="sm" variant="outline" onClick={onRetry}>
        <RefreshCw className="mr-1 h-3.5 w-3.5" aria-hidden />
        Retry
      </Button>
    </div>
  )
}

function sessionMonth(iso: string) {
  return new Date(iso).toLocaleString('en-GB', { month: 'short', timeZone: 'Europe/London' }).toUpperCase()
}
function sessionDay(iso: string) {
  return new Date(iso).toLocaleString('en-GB', { day: '2-digit', timeZone: 'Europe/London' })
}

// ─── Page ────────────────────────────────────────────────────────────────────

export function LearningDashboardPanel() {
  const { locationId } = useGlobalLocationScope()
  const { data, isLoading, isError, refetch, isFetching } = useLearningDashboard(locationId)
  const canAssign = useAuthStore(s => s.can('learning.assignments.manage'))
  const canExport = useAuthStore(s => s.can('learning.compliance.export'))
  const canSchedule = useAuthStore(s => s.can('learning.training_events.manage'))
  const [helpOpen, setHelpOpen] = React.useState(false)
  const [assignOpen, setAssignOpen] = React.useState(false)
  const [gapView, setGapView] = React.useState<'course' | 'category'>('course')
  const exportMut = useExportLearningCompliance()

  const onExport = async () => {
    try {
      const result = await exportMut.mutateAsync({})
      const blob = new Blob([result.csv], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = result.filename ?? 'learning-compliance.csv'
      a.click()
      URL.revokeObjectURL(url)
      toastSuccess('Training matrix downloaded')
    } catch (err) {
      toastApiError(err instanceof ApiError ? err : new Error('Export failed'))
    }
  }

  const loading = isLoading || (isFetching && !data)
  const mandatoryOwed = data?.mandatoryOwed ?? 0
  const mandatoryDone = data?.mandatoryCompleted ?? 0
  const mandatoryPct = mandatoryOwed ? Math.round((mandatoryDone / mandatoryOwed) * 1000) / 10 : null
  const due7 = data?.dueNext7 ?? 0
  const due30 = data?.dueDays8to30 ?? 0
  const expiring = data?.certificatesExpiring30 ?? 0
  const expired = data?.attentionExpiredCertificates ?? 0
  const attention = data?.carersNeedingAttention ?? 0
  const actions = {
    signOff: data?.awaitingSignOff ?? 0,
    attendance: data?.sessionsNeedAttendance ?? 0,
    external: data?.externalTrainingPending ?? 0,
    late: data?.lateReviews ?? 0,
  }
  const pending = actions.signOff + actions.attendance + actions.external + actions.late
  const notPassed = data?.failedAssignments ?? 0
  const gaps = gapView === 'course' ? data?.courseGaps?.byCourse ?? [] : data?.courseGaps?.byCategory ?? []
  const sessions = data?.nextSessions ?? []

  return (
    <div className="space-y-4 md:space-y-6" data-testid="learning-dashboard-panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {locationId ? 'Selected branch' : 'All branches'} · Current training status
        </p>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setHelpOpen(true)}
            aria-label="How Learning works"
            title="How Learning works"
          >
            <CircleHelp className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to={COMPLIANCE}>Training matrix</Link>
          </Button>
          {canExport ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void onExport()}
              disabled={exportMut.isPending}
              aria-label="Export training matrix"
              title="Export training matrix (CSV)"
            >
              {exportMut.isPending ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Download className="mr-1 h-4 w-4" aria-hidden />
              )}
              Export
            </Button>
          ) : null}
          {canAssign ? (
            <Button size="sm" className="flex-1 sm:flex-none" onClick={() => setAssignOpen(true)}>
              <UserPlus className="mr-1 h-4 w-4" />
              Assign training
            </Button>
          ) : null}
        </div>
      </div>

      {isError ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          Couldn&apos;t load the learning dashboard.
          <Button size="sm" variant="outline" onClick={() => void refetch()}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" aria-hidden />
            Retry
          </Button>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3 md:gap-4">
            <KpiCard
              testId="kpi-completion"
              label="Mandatory training completion"
              value={mandatoryPct == null ? 'N/A' : `${mandatoryPct}%`}
              loading={loading}
              footer={<PanelLink target={{ to: ASSIGNMENTS }}>View assignments</PanelLink>}
            >
              {mandatoryPct == null ? (
                <p>No training assigned yet.</p>
              ) : (
                <>
                  <span className="mb-1 block h-1.5 rounded-full bg-muted">
                    <span className="block h-1.5 rounded-full bg-primary" style={{ width: `${mandatoryPct}%` }} />
                  </span>
                  <p>
                    {mandatoryDone} of {plural(mandatoryOwed, 'assignment')} completed
                  </p>
                </>
              )}
            </KpiCard>

            <KpiCard
              testId="kpi-due"
              label="Training due in 30 days"
              value={due7 + due30}
              valueTone={due7 ? WARNING : undefined}
              loading={loading}
              footer={<PanelLink target={{ to: ASSIGNMENTS }}>View deadlines</PanelLink>}
            >
              {due7 + due30 ? (
                <>
                  <p className={due7 ? WARNING : undefined}>{due7} due within 7 days</p>
                  <p>{due30} due in 8–30 days</p>
                </>
              ) : (
                <p>No outstanding training due in the next 30 days.</p>
              )}
            </KpiCard>

            <KpiCard
              testId="kpi-certificates"
              label="Certificate expiry"
              value={expiring}
              valueTone={expiring ? WARNING : undefined}
              loading={loading}
              footer={
                <>
                  <PanelLink target={{ to: CERTIFICATES, search: { tab: 'ACTIVE' } }}>Expiring</PanelLink>
                  <PanelLink target={{ to: CERTIFICATES, search: { tab: 'EXPIRED' } }}>Expired</PanelLink>
                </>
              }
            >
              <p>Expiring within 30 days</p>
              <p className={expired ? DANGER : undefined}>{expired} already expired</p>
            </KpiCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <CarersAttentionPanel
              locationId={locationId}
              summary={
                loading
                  ? null
                  : { carers: attention, overdue: data?.attentionOverdueAssignments ?? 0, expired }
              }
            />

            <Panel
              title="Needs your action"
              description="Tasks waiting for office staff."
              testId="dashboard-needs-action"
              action={
                !loading && pending ? <span className={cn('text-xs font-semibold', WARNING)}>{pending} pending</span> : null
              }
            >
              {!loading && !pending ? (
                <p className="mb-2 rounded-lg bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                  You&apos;re all caught up. No training items are waiting for your action.
                </p>
              ) : null}
              <ul className="divide-y divide-border">
                <ActionRow
                  icon={<ClipboardCheck className="h-4 w-4" />}
                  label="Awaiting assessment or sign-off"
                  hint="Record the outcome or competency result"
                  count={actions.signOff}
                  target={{ to: ASSIGNMENTS, search: { tab: 'IN_PROGRESS' } }}
                  loading={loading}
                />
                <ActionRow
                  icon={<CalendarX className="h-4 w-4" />}
                  label="Attendance not recorded"
                  hint="Update attendance for past sessions"
                  count={actions.attendance}
                  target={{ to: LEARNING_PATHS.trainingEvents }}
                  loading={loading}
                />
                <ActionRow
                  icon={<FileCheck2 className="h-4 w-4" />}
                  label="External training to verify"
                  hint="Review the evidence"
                  count={actions.external}
                  target={{ to: LEARNING_PATHS.externalTraining }}
                  loading={loading}
                />
                <ActionRow
                  icon={<MessageSquareWarning className="h-4 w-4" />}
                  label="Late training to review"
                  hint="Carer's reason or finished late"
                  count={actions.late}
                  target={{ to: '/my-tasks' }}
                  loading={loading}
                />
              </ul>
              <div className="mt-3 border-t border-border pt-3">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Training exceptions
                </p>
                <Link
                  to={ASSIGNMENTS}
                  search={{ tab: 'NOT_PASSED' } as never}
                  className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-muted/40"
                >
                  <span className="font-medium">Not passed</span>
                  <span className={cn('flex items-center gap-1 font-semibold tabular-nums', notPassed ? DANGER : 'text-muted-foreground')}>
                    {loading ? <Skeleton className="h-4 w-5" /> : notPassed}
                    <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                  </span>
                </Link>
              </div>
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel
              title="Course completion gaps"
              description="Lowest completion first. Counted in assignments."
              testId="dashboard-course-gaps"
              action={<PanelLink target={{ to: LEARNING_PATHS.reports }}>View report</PanelLink>}
            >
              <Segmented
                value={gapView}
                onChange={setGapView}
                label="Group completion gaps"
                options={[
                  { value: 'course', label: 'By course' },
                  { value: 'category', label: 'By category' },
                ]}
              />
              {loading ? (
                <div className="mt-3 space-y-3">
                  {[0, 1, 2].map(i => (
                    <Skeleton key={i} className="h-7 w-full" />
                  ))}
                </div>
              ) : gaps.length ? (
                <ul className="mt-3 space-y-1">
                  {gaps.map(g => (
                    <GapRow
                      key={g.id}
                      gap={g}
                      target={
                        gapView === 'course'
                          ? { to: ASSIGNMENTS, search: { q: g.title } }
                          : { to: LEARNING_PATHS.reports }
                      }
                    />
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">
                  {data?.courseGaps?.hasAssignments
                    ? 'No outstanding course completion gaps.'
                    : 'No training assigned yet.'}
                </p>
              )}
            </Panel>

            <Panel
              title="Upcoming training sessions"
              description="Next scheduled face to face training."
              testId="dashboard-sessions"
              action={<PanelLink target={{ to: LEARNING_PATHS.trainingEvents }}>View all</PanelLink>}
            >
              {loading ? (
                <div className="space-y-3">
                  {[0, 1, 2].map(i => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : sessions.length ? (
                <ul className="divide-y divide-border">
                  {sessions.map(s => {
                    const left = s.capacity != null ? Math.max(s.capacity - s.booked, 0) : null
                    return (
                      <li key={s.id}>
                        <Link
                          to={LEARNING_PATHS.trainingEvents}
                          className="flex items-center gap-3 rounded-md px-1 py-2 hover:bg-muted/40"
                        >
                          <span className="flex w-12 shrink-0 flex-col items-center rounded-lg border border-border py-1 leading-tight">
                            <span className="text-[10px] font-semibold text-muted-foreground">{sessionMonth(s.startAt)}</span>
                            <span className="text-lg font-bold tabular-nums text-foreground">{sessionDay(s.startAt)}</span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-foreground">
                              {s.courseTitle ?? s.title}
                            </span>
                            <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                              <span>
                                {formatOrganisationTime(s.startAt)}–{formatOrganisationTime(s.endAt)}
                              </span>
                              {s.isOnline ? (
                                <span className="inline-flex items-center gap-1">
                                  · <Video className="h-3 w-3" aria-hidden /> Online
                                </span>
                              ) : s.location ? (
                                <span>· {s.location}</span>
                              ) : null}
                              {s.trainerName ? <span>· {s.trainerName}</span> : null}
                            </span>
                          </span>
                          <span className="shrink-0 text-right text-xs">
                            <span className="block font-semibold tabular-nums text-foreground">
                              {s.capacity != null ? `${s.booked}/${s.capacity}` : s.booked} booked
                            </span>
                            {left != null ? (
                              <span className={cn('block', left === 0 ? WARNING : 'text-muted-foreground')}>
                                {left === 0 ? 'Fully booked' : `${plural(left, 'place')} left`}
                              </span>
                            ) : null}
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <div className="text-sm text-muted-foreground">
                  <p>No upcoming training sessions.</p>
                  {canSchedule ? (
                    <div className="mt-2">
                      <PanelLink target={{ to: LEARNING_PATHS.trainingEvents }}>Schedule a session</PanelLink>
                    </div>
                  ) : null}
                </div>
              )}
            </Panel>
          </div>

        </>
      )}

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>How Learning works</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <LearningModuleFlowPanel />
          </DialogBody>
        </DialogContent>
      </Dialog>
      {canAssign ? <AssignmentWizardDialog open={assignOpen} onOpenChange={setAssignOpen} /> : null}
    </div>
  )
}
