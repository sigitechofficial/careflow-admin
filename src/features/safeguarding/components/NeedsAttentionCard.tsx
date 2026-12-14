import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, ArrowRight } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import {
  ListSection,
  PersonCell,
  RiskBadge,
  StatusBadge,
  TABLE_HEAD_ROW,
  TBODY,
  TH,
  TR,
  daysAgo,
} from '@/features/safeguarding/components/SafeguardingListUi'
import type { SafeguardingSummaryAlert } from '@/features/safeguarding/types/safeguarding.types'

type CaseAlerts = Omit<SafeguardingSummaryAlert, 'text' | 'tone'> & {
  issues: Array<Pick<SafeguardingSummaryAlert, 'text' | 'tone'>>
}

/** One row per case, most urgent first (cases with a red item, then by number of items). */
function groupByCase(alerts: SafeguardingSummaryAlert[]): CaseAlerts[] {
  const byCase = new Map<string, CaseAlerts>()
  for (const { text, tone, ...c } of alerts) {
    const row = byCase.get(c.caseId) ?? { ...c, issues: [] }
    row.issues.push({ text, tone })
    byCase.set(c.caseId, row)
  }
  const bad = (r: CaseAlerts) => r.issues.some(i => i.tone === 'bad')
  return [...byCase.values()].sort((a, b) => Number(bad(b)) - Number(bad(a)) || b.issues.length - a.issues.length)
}

const VISIBLE_CASES = 5

function Legend() {
  return (
    <div className="flex items-center gap-4 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-red-500" aria-hidden />
        Urgent
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden />
        To do
      </span>
    </div>
  )
}

/** Cases with something to fix now: missing decisions, no lead, no review date, and so on. */
export function NeedsAttentionCard({ alerts }: { alerts: SafeguardingSummaryAlert[] }) {
  const [showAll, setShowAll] = React.useState(false)
  const rows = React.useMemo(() => groupByCase(alerts), [alerts])
  if (rows.length === 0) return null
  const shown = showAll ? rows : rows.slice(0, VISIBLE_CASES)

  return (
    <ListSection
      testId="safeguarding-attention"
      icon={<AlertTriangle className="h-[18px] w-[18px]" />}
      iconClass="bg-amber-50 text-amber-600 dark:bg-amber-950/40"
      title="Needs attention"
      count={`${alerts.length} ${alerts.length === 1 ? 'action' : 'actions'}`}
      description={rows.length === 1 ? '1 case has something to fix.' : `${rows.length} cases have something to fix.`}
      aside={<Legend />}
      footer={
        rows.length > VISIBLE_CASES ? (
          <div className="border-t border-border px-5 py-2">
            <Button variant="ghost" size="sm" onClick={() => setShowAll(v => !v)}>
              {showAll ? 'Show less' : `Show all ${rows.length} cases`}
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className={TABLE_HEAD_ROW}>
              <th className={TH}>Reference</th>
              <th className={TH}>Person</th>
              <th className={TH}>Risk</th>
              <th className={TH}>Status</th>
              <th className={TH}>What needs doing</th>
              <th className={TH}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className={TBODY}>
            {shown.map(r => (
              <tr key={r.caseId} className={`align-top ${TR}`}>
                <td className="whitespace-nowrap px-5 py-4">
                  <Link
                    to="/safeguarding/$caseId"
                    params={{ caseId: r.caseId }}
                    className="font-semibold tabular-nums text-primary hover:underline"
                  >
                    {r.referenceNumber}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {r.status === 'CLOSED' ? 'Closed' : `Raised ${daysAgo(r.raisedAt)}`}
                  </p>
                </td>
                <td className="px-5 py-4">
                  <PersonCell name={r.personName} />
                </td>
                <td className="px-5 py-4">
                  <RiskBadge risk={r.riskLevel} />
                </td>
                <td className="px-5 py-4">
                  <StatusBadge status={r.status} />
                </td>
                <td className="px-5 py-4">
                  <ul className="flex max-w-xl flex-wrap gap-1.5">
                    {r.issues.map(i => (
                      <li
                        key={i.text}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium ${
                          i.tone === 'bad'
                            ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400'
                            : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-400'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${i.tone === 'bad' ? 'bg-red-500' : 'bg-amber-500'}`}
                          aria-hidden
                        />
                        {i.text}
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="whitespace-nowrap px-5 py-4 text-right">
                  <Button asChild size="sm" variant="outline">
                    <Link to="/safeguarding/$caseId" params={{ caseId: r.caseId }}>
                      Open case <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ListSection>
  )
}
