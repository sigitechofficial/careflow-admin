import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { AlarmClock, CheckCircle2, CircleDashed } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import { StatCard } from '@/shared/ui/card'
import { Badge } from '@/shared/ui/badge'
import { Combobox } from '@/shared/ui/combobox'
import { EmptyState } from '@/shared/ui/page-elements'
import { Skeleton } from '@/shared/ui/misc'
import { cn } from '@/shared/lib/utils'
import { useEmployeePolicyAcknowledgements } from '@/features/policies/hooks/usePolicyAcknowledgements'
import { formatPolicyDate } from '@/features/policies/policy-format'
import { policyErrorCopy } from '@/features/policies/policy-error'
import { POLICY_PATHS } from '@/features/policies/policy-routes'
import type { EmployeePolicyAcknowledgementRow } from '@/features/policies/types/policy.types'

export type EmployeePolicyStatus = 'acknowledged' | 'not-acknowledged' | 'overdue'
type Filter = 'all' | EmployeePolicyStatus

const FILTER_OPTIONS: Array<{ value: Filter; label: string }> = [
  { value: 'all', label: 'All policies' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'not-acknowledged', label: 'Not acknowledged' },
  { value: 'overdue', label: 'Overdue' },
]

const VIA_LABEL: Record<string, string> = { EMPLOYEE_APP: 'Carer app', WEB: 'Web portal' }

/** Three statuses on the carer profile (10 Dec 2026): Acknowledged, Not acknowledged, Overdue. */
export function employeePolicyStatus(row: EmployeePolicyAcknowledgementRow): EmployeePolicyStatus {
  if (row.status === 'ACKNOWLEDGED') return 'acknowledged'
  return row.overdue ? 'overdue' : 'not-acknowledged'
}

const STATUS_ORDER: Record<EmployeePolicyStatus, number> = { overdue: 0, 'not-acknowledged': 1, acknowledged: 2 }

function StatusBadge({ status }: { status: EmployeePolicyStatus }) {
  const map = {
    acknowledged: { label: 'Acknowledged', variant: 'success' },
    'not-acknowledged': { label: 'Not acknowledged', variant: 'muted' },
    overdue: { label: 'Overdue', variant: 'destructive' },
  } as const
  const { label, variant } = map[status]
  return (
    <Badge variant={variant} className="whitespace-nowrap font-medium normal-case">
      {label}
    </Badge>
  )
}

/** Carer profile → Policies: every policy the carer sees in the app, and where they are with each. */
export function EmployeePoliciesPanel({ employeeId }: { employeeId: string }) {
  const canView = useAuthStore(s => s.can('policies.acknowledgements.manage'))
  const query = useEmployeePolicyAcknowledgements(employeeId, canView)
  const [filter, setFilter] = React.useState<Filter>('all')

  if (!canView) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="employee-policies-no-access">
        You don’t have permission to see staff policy acknowledgements.
      </p>
    )
  }
  if (query.isLoading) {
    return (
      <div className="space-y-2" data-testid="employee-policies-loading">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }
  if (query.isError || !query.data) {
    return (
      <p className="text-sm text-destructive" role="alert">
        {policyErrorCopy(query.error).message}
      </p>
    )
  }

  const { totals } = query.data
  const all = [...query.data.rows].sort(
    (a, b) =>
      STATUS_ORDER[employeePolicyStatus(a)] - STATUS_ORDER[employeePolicyStatus(b)] ||
      // Required (with a due date) before optional.
      (a.dueAt ?? '\uffff').localeCompare(b.dueAt ?? '\uffff') ||
      a.title.localeCompare(b.title),
  )
  const rows = filter === 'all' ? all : all.filter(row => employeePolicyStatus(row) === filter)

  return (
    <div className="space-y-4" data-testid="employee-policies">
      <div>
        <h2 className="text-base font-semibold">Policies</h2>
        <p className="text-sm text-muted-foreground">
          The policies this carer sees in the app, and whether they have acknowledged each one.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Acknowledged"
          value={totals.acknowledged}
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden />}
          tone="success"
          tooltip="Policies this carer has confirmed they have read and understood, in the app or on the web."
        />
        <StatCard
          label="Not acknowledged"
          value={totals.notAcknowledged}
          icon={<CircleDashed className="h-5 w-5" aria-hidden />}
          tone="muted"
          tooltip="Policies the carer has not acknowledged yet. Required ones are still within their due date; optional ones have no due date."
        />
        <StatCard
          label="Overdue"
          value={totals.overdue}
          icon={<AlarmClock className="h-5 w-5" aria-hidden />}
          tone="destructive"
          tooltip="Required policies that are past their due date and still not acknowledged."
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Combobox
          className="w-52"
          value={filter}
          onChange={v => setFilter((v || 'all') as Filter)}
          options={FILTER_OPTIONS}
          allowDeselect={false}
          aria-label="Show"
        />
        <span className="text-sm text-muted-foreground" data-testid="employee-policies-count">
          {rows.length} of {all.length} policies
        </span>
      </div>

      {all.length === 0 ? (
        <EmptyState
          title="No policies for this carer"
          description="No published policy shown in the carer app applies to this carer."
        />
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No policies match this filter.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[760px] text-sm" data-testid="employee-policies-table">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Policy</th>
                <th className="px-3 py-2">Version</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Date acknowledged</th>
                <th className="px-3 py-2">Acknowledged from</th>
                <th className="px-3 py-2">Due</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(row => {
                const status = employeePolicyStatus(row)
                return (
                  <tr
                    key={row.documentId}
                    className={cn('border-t border-border', status === 'overdue' && 'bg-destructive/5')}
                    data-testid="employee-policy-row"
                  >
                    <td className="px-3 py-2">
                      <Link
                        to={POLICY_PATHS.detail}
                        params={{ policyId: row.documentId }}
                        className="font-medium text-primary underline-offset-2 hover:underline"
                      >
                        {row.title}
                      </Link>
                      <div className="text-xs text-muted-foreground">
                        {[row.reference, row.category].filter(Boolean).join(' · ')}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{row.versionLabel}</td>
                    <td className="px-3 py-2">
                      <StatusBadge status={status} />
                    </td>
                    <td className="px-3 py-2">{formatPolicyDate(row.acknowledgedAt)}</td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {row.acknowledgedVia ? VIA_LABEL[row.acknowledgedVia] ?? row.acknowledgedVia : '—'}
                    </td>
                    <td className={cn('px-3 py-2', status === 'overdue' && 'font-medium text-destructive')}>
                      {row.acknowledgementRequired ? (
                        formatPolicyDate(row.dueAt)
                      ) : (
                        <span className="text-muted-foreground">Optional</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
