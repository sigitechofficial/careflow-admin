import * as React from 'react'
import { FIGURE_PLACEHOLDER, type FigureStatus } from '@/shared/lib/figure-status'
import { Link } from '@tanstack/react-router'
import { ChevronRight, Search } from 'lucide-react'
import { Input } from '@/shared/ui/input'
import { LoadingSpinner } from '@/shared/ui/page-elements'
import { cn } from '@/shared/lib/utils'
import { CATEGORY_LABELS, RISK_LABELS, RISK_OPTIONS, fmtDate } from '@/features/safeguarding/safeguarding-labels'
import {
  ListSection,
  RiskBadge,
  StatusBadge,
  TABLE_HEAD_ROW,
  TBODY,
  TH,
  TR,
} from '@/features/safeguarding/components/SafeguardingListUi'
import type { SafeguardingCase, SafeguardingRisk } from '@/features/safeguarding/types/safeguarding.types'

type Tab = 'all' | 'open' | 'closed'

const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'closed', label: 'Closed' },
]

/** Every case in the selected branch: All / Open / Closed tabs, search and a risk filter (all client-side). */
export function AllCasesSection({
  cases,
  status,
  risk,
  onRiskChange,
}: {
  cases: SafeguardingCase[]
  /** GEN-2: counts and "No safeguarding cases yet" wait for the first answer. */
  status: FigureStatus
  risk: SafeguardingRisk | ''
  onRiskChange: (risk: SafeguardingRisk | '') => void
}) {
  const [tab, setTab] = React.useState<Tab>('all')
  const [query, setQuery] = React.useState('')
  const placeholder = status === 'ready' ? null : FIGURE_PLACEHOLDER[status]

  const counts = React.useMemo(() => {
    const closed = cases.filter(c => c.status === 'CLOSED').length
    return { all: cases.length, open: cases.length - closed, closed }
  }, [cases])

  const shown = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    return cases.filter(c => {
      if (tab === 'open' && c.status === 'CLOSED') return false
      if (tab === 'closed' && c.status !== 'CLOSED') return false
      if (!q) return true
      return [c.referenceNumber, c.serviceUserName, c.personDescription].some(v => v?.toLowerCase().includes(q))
    })
  }, [cases, tab, query])

  return (
    <ListSection
      title="All cases"
      description="Every safeguarding concern raised in the selected locations."
      aside={
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="inline-flex rounded-lg bg-muted p-1 text-sm" role="tablist" aria-label="Case status">
            {TABS.map(t => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={cn(
                  'rounded-md px-3 py-1.5 font-medium',
                  tab === t.key ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t.label} <span className="ml-1 text-muted-foreground">{placeholder ? placeholder.value : counts[t.key]}</span>
              </button>
            ))}
          </div>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search ref or person"
              aria-label="Search ref or person"
              className="h-9 pl-9 sm:w-56"
            />
          </div>
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={risk}
            onChange={e => onRiskChange(e.target.value as SafeguardingRisk | '')}
            aria-label="Risk level"
          >
            <option value="">All risk levels</option>
            {RISK_OPTIONS.map(r => (
              <option key={r} value={r}>
                {RISK_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
      }
      footer={
        <div className="border-t border-border px-5 py-3 text-sm text-muted-foreground">
          {placeholder
            ? placeholder.detail
            : `Showing ${shown.length} of ${cases.length} ${cases.length === 1 ? 'case' : 'cases'}`}
        </div>
      }
    >
      {status === 'loading' ? (
        <div className="py-10">
          <LoadingSpinner />
        </div>
      ) : placeholder ? (
        <p className={cn('px-5 py-10 text-center text-sm', status === 'error' ? 'text-destructive' : 'text-muted-foreground')}>
          {status === 'error' ? 'Could not load safeguarding cases. Refresh to try again.' : placeholder.detail}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className={TABLE_HEAD_ROW}>
                <th className={TH}>Reference</th>
                <th className={TH}>Person</th>
                <th className={TH}>Category</th>
                <th className={TH}>Risk</th>
                <th className={TH}>Status</th>
                <th className={TH}>Case lead</th>
                <th className={TH}>Next review</th>
                <th className={TH}>
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody className={TBODY}>
              {shown.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm text-muted-foreground">
                    {cases.length === 0 ? 'No safeguarding cases yet. Raise a concern to open a case.' : 'No cases match your filters.'}
                  </td>
                </tr>
              ) : (
                shown.map(c => (
                  <tr key={c.id} className={TR}>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <Link
                        to="/safeguarding/$caseId"
                        params={{ caseId: c.id }}
                        className="font-semibold tabular-nums text-primary hover:underline"
                      >
                        {c.referenceNumber}
                      </Link>
                      <p className="text-xs text-muted-foreground">Raised {fmtDate(c.raisedAt)}</p>
                    </td>
                    <td className="px-5 py-3.5 font-medium">{c.serviceUserName || c.personDescription || '—'}</td>
                    <td className="px-5 py-3.5 text-muted-foreground">{CATEGORY_LABELS[c.category]}</td>
                    <td className="px-5 py-3.5">
                      <RiskBadge risk={c.riskLevel} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      {c.leadName ?? <span className="italic text-muted-foreground">Unassigned</span>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      {c.status === 'CLOSED' ? (
                        <span className="text-muted-foreground">—</span>
                      ) : c.reviewDate ? (
                        <span className={c.reviewOverdue ? 'font-semibold text-red-600' : ''}>
                          {fmtDate(c.reviewDate)}
                          {c.reviewOverdue && ' · Overdue'}
                        </span>
                      ) : (
                        <span className="italic text-muted-foreground">Not set</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        to="/safeguarding/$caseId"
                        params={{ caseId: c.id }}
                        className="inline-flex rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label={`Open ${c.referenceNumber}`}
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </ListSection>
  )
}
