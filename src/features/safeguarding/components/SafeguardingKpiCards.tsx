import * as React from 'react'
import { AlarmClock, AlertCircle, Check, CheckCircle2, FolderOpen, Landmark, Send } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import type { SafeguardingSummary } from '@/features/safeguarding/types/safeguarding.types'

type Tone = 'neutral' | 'bad' | 'warn' | 'good'

const ICON_TILE: Record<Tone | 'info', string> = {
  info: 'bg-sky-50 text-sky-600 dark:bg-sky-950/40',
  neutral: 'bg-muted text-muted-foreground',
  bad: 'bg-red-50 text-red-600 dark:bg-red-950/40',
  warn: 'bg-amber-50 text-amber-600 dark:bg-amber-950/40',
  good: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40',
}

const VALUE: Record<Tone, string> = {
  neutral: '',
  bad: 'text-red-600',
  warn: 'text-amber-600',
  good: 'text-emerald-600',
}

function Kpi({
  label,
  value,
  icon,
  tone,
  iconTone,
  note,
  children,
}: {
  label: string
  value: React.ReactNode
  icon: React.ReactNode
  tone: Tone
  iconTone?: Tone | 'info'
  note?: React.ReactNode
  children?: React.ReactNode
}) {
  const alarm = tone === 'bad' || tone === 'warn'
  return (
    <article
      className={cn(
        'rounded-xl border bg-card p-5 shadow-sm',
        tone === 'bad'
          ? 'border-red-200 ring-1 ring-inset ring-red-100 dark:border-red-900 dark:ring-red-950'
          : tone === 'warn' && !children
            ? 'border-amber-200 ring-1 ring-inset ring-amber-100 dark:border-amber-900 dark:ring-amber-950'
            : 'border-border',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span
          className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', ICON_TILE[iconTone ?? tone])}
          aria-hidden
        >
          {icon}
        </span>
      </div>
      <p className={cn('mt-2 text-3xl font-semibold tracking-tight', VALUE[tone])}>{value}</p>
      {children}
      {note && (
        <p
          className={cn(
            'mt-1 inline-flex items-center gap-1 text-xs',
            alarm ? `font-medium ${VALUE[tone]}` : tone === 'good' ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground',
          )}
        >
          {tone === 'good' && <Check className="h-3.5 w-3.5" aria-hidden />}
          {note}
        </p>
      )}
    </article>
  )
}

const AUDIT_TARGET = 90
const ICON = 'h-[18px] w-[18px]'

/** The six headline figures on the safeguarding list page. */
export function SafeguardingKpiCards({ summary, branchSelected }: { summary: SafeguardingSummary; branchSelected: boolean }) {
  const pct = summary.auditPct
  const auditTone: Tone = pct === null ? 'neutral' : pct >= AUDIT_TARGET ? 'good' : pct >= 70 ? 'warn' : 'bad'
  const bar = pct === null ? '' : pct >= AUDIT_TARGET ? 'bg-emerald-500' : pct >= 70 ? 'bg-amber-500' : 'bg-red-500'

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
      <Kpi
        label="Open cases"
        value={summary.open}
        icon={<FolderOpen className={ICON} />}
        tone="neutral"
        iconTone="info"
        note={branchSelected ? 'In this branch' : 'Across all locations'}
      />
      <Kpi
        label="High risk (open)"
        value={summary.highRisk}
        icon={<AlertCircle className={ICON} />}
        tone={summary.highRisk ? 'bad' : 'good'}
        iconTone={summary.highRisk ? 'bad' : 'neutral'}
        note={summary.highRisk ? 'Keep under close review' : 'No high-risk cases'}
      />
      <Kpi
        label="LA referral pending"
        value={summary.laPending}
        icon={<Send className={ICON} />}
        tone={summary.laPending ? 'bad' : 'good'}
        iconTone={summary.laPending ? 'bad' : 'neutral'}
        note={summary.laPending ? 'Decision required' : 'No decisions pending'}
      />
      <Kpi
        label="CQC decision pending"
        value={summary.cqcPending}
        icon={<Landmark className={ICON} />}
        tone={summary.cqcPending ? 'bad' : 'good'}
        iconTone={summary.cqcPending ? 'bad' : 'neutral'}
        note={summary.cqcPending ? 'Notification decision due' : 'No decisions pending'}
      />
      <Kpi
        label="Reviews overdue"
        value={summary.reviewsOverdue}
        icon={<AlarmClock className={ICON} />}
        tone={summary.reviewsOverdue ? 'warn' : 'good'}
        iconTone={summary.reviewsOverdue ? 'warn' : 'neutral'}
        note={summary.reviewsOverdue ? 'Review these cases now' : 'All reviews on track'}
      />
      <Kpi
        label="Records audit"
        value={pct === null ? '—' : `${pct}%`}
        icon={<CheckCircle2 className={ICON} />}
        tone={auditTone}
        iconTone={pct === null ? 'neutral' : auditTone}
      >
        <div className="mt-2.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            {pct !== null && <div className={cn('h-full rounded-full', bar)} style={{ width: `${pct}%` }} />}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {pct === null ? 'No cases to audit yet' : `Target ${AUDIT_TARGET}% complete`}
          </p>
        </div>
      </Kpi>
    </section>
  )
}
