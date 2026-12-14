import * as React from 'react'
import { cn } from '@/shared/lib/utils'
import { RISK_BADGE, RISK_LABELS, STATUS_BADGE, STATUS_LABELS } from '@/features/safeguarding/safeguarding-labels'
import type { SafeguardingRisk, SafeguardingStatus } from '@/features/safeguarding/types/safeguarding.types'

/** Shared table classes for the safeguarding list page sections. */
export const TABLE_HEAD_ROW = 'bg-muted/50 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground'
export const TH = 'px-5 py-3 font-medium'
export const TBODY = 'divide-y divide-border'
export const TR = 'hover:bg-muted/40'

/** White card with an icon tile, title, count pill, description and an optional right-hand slot. */
export function ListSection({
  icon,
  iconClass,
  title,
  count,
  description,
  aside,
  children,
  footer,
  testId,
}: {
  icon?: React.ReactNode
  iconClass?: string
  title: string
  count?: React.ReactNode
  description?: React.ReactNode
  aside?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  testId?: string
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm" data-testid={testId}>
      <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          {icon && (
            <span
              className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', iconClass)}
              aria-hidden
            >
              {icon}
            </span>
          )}
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              {title}
              {count !== undefined && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{count}</span>
              )}
            </h2>
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
        </div>
        {aside}
      </div>
      {children}
      {footer}
    </section>
  )
}

const AVATAR_COLOURS = [
  'bg-indigo-100 text-indigo-700',
  'bg-rose-100 text-rose-700',
  'bg-teal-100 text-teal-700',
  'bg-sky-100 text-sky-700',
  'bg-amber-100 text-amber-800',
  'bg-violet-100 text-violet-700',
  'bg-emerald-100 text-emerald-700',
]

/** Initials avatar next to a name; the colour is stable per name. */
export function PersonCell({ name, children }: { name: string | null; children?: React.ReactNode }) {
  const label = name?.trim() || '—'
  const initials =
    label === '—'
      ? '?'
      : label
          .split(/\s+/)
          .slice(0, 2)
          .map(p => p[0]?.toUpperCase() ?? '')
          .join('')
  const colour = AVATAR_COLOURS[[...label].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_COLOURS.length]
  return (
    <div className="flex items-center gap-3">
      <span
        className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold', colour)}
        aria-hidden
      >
        {initials}
      </span>
      <div className="min-w-0">{children ?? <span className="font-medium">{label}</span>}</div>
    </div>
  )
}

const BADGE = 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset'

export function RiskBadge({ risk }: { risk: SafeguardingRisk }) {
  const s = RISK_BADGE[risk]
  return (
    <span className={cn(BADGE, s.badge)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', s.dot)} aria-hidden />
      {RISK_LABELS[risk]}
    </span>
  )
}

export function StatusBadge({ status }: { status: SafeguardingStatus }) {
  return <span className={cn(BADGE, STATUS_BADGE[status])}>{STATUS_LABELS[status]}</span>
}

export function ToneBadge({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={cn(BADGE, className)}>{children}</span>
}

/** "Today", "Yesterday", "3 days ago" — for recent dates on the list page. */
export function daysAgo(iso: string, now = new Date()): string {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((start(now) - start(new Date(iso))) / 86_400_000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  return `${days} days ago`
}
