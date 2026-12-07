import * as React from 'react'
import { ShieldCheck } from 'lucide-react'
import { PageHeader, LoadingSpinner } from '@/shared/ui/page-elements'
import { Badge } from '@/shared/ui/badge'
import { useOrganisationDisplayFormat } from '@/shared/context/organisation-display-format.context'
import { useGlobalLocationScope } from '@/features/locations/hooks/useGlobalLocationScope'
import {
  APPROVAL_STATUS_LABEL,
  DECISION_MODE_LABEL,
  formatApprovalAmount,
  type ApprovalKind,
  type ApprovalRequest,
} from './approvals.api'
import { useApprovals } from './useApprovals'
import { ApprovalDecisionControls } from './ApprovalDecisionControls'

const KIND_OPTIONS: Array<{ value: ApprovalKind | ''; label: string }> = [
  { value: '', label: 'All kinds' },
  { value: 'INVOICE_RUN', label: 'Invoice runs' },
  { value: 'FUNDING', label: 'Funding' },
  { value: 'BILLABLE_OVERRIDE', label: 'Visit charge changes' },
  { value: 'QUOTE', label: 'Quotes' },
  { value: 'RATE_CHANGE', label: 'Rate changes' },
  { value: 'CREDIT_NOTE', label: 'Credit notes' },
]

const VIEWS = [
  { value: 'PENDING', label: 'Waiting for approval' },
  { value: 'mine', label: 'Asked by me' },
  { value: 'ALL', label: 'History' },
] as const


function measureText(r: ApprovalRequest) {
  if (r.unit === 'PERCENT' && r.measure != null) return `${Number(r.measure).toFixed(2)}%`
  return formatApprovalAmount(r)
}

/**
 * RP-37: Finance › Approvals. Every request for a second person's approval on money (invoice runs,
 * funding, visit charge changes, quotes, rate changes, credit notes) in one queue, limited by the API to
 * the user's branches (organisation-wide kinds to users with organisation access). The person who asked,
 * or who prepared the record, never sees Approve: the reason is shown instead.
 */
export default function ApprovalsPage() {
  // Dates follow the organisation's display settings.
  const { formatDate, formatTime } = useOrganisationDisplayFormat()
  const when = (iso: string | null) => (iso ? `${formatDate(iso)} ${formatTime(iso)}` : '—')
  const { locationId } = useGlobalLocationScope()
  const [view, setView] = React.useState<(typeof VIEWS)[number]['value']>('PENDING')
  const [kind, setKind] = React.useState<ApprovalKind | ''>('')
  const q = useApprovals({
    status: view === 'mine' ? 'ALL' : view,
    mine: view === 'mine' ? 'true' : undefined,
    kind: kind || undefined,
    locationId: locationId ?? undefined,
  })
  const rows = q.data ?? []

  return (
    <div className="space-y-4" data-testid="approvals-page">
      <PageHeader
        title="Approvals"
        description="Money that needs a second person: invoice runs, funding, changes to visit charges, quotes, rates and credit notes. Nobody approves their own work."
        icon={<ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden />}
      />
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex gap-1 rounded-md border p-1" role="tablist" aria-label="View">
          {VIEWS.map((v) => (
            <button
              key={v.value}
              type="button"
              role="tab"
              aria-selected={view === v.value}
              className={`rounded px-3 py-1 text-sm ${view === v.value ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'}`}
              onClick={() => setView(v.value)}
              data-testid={`approvals-view-${v.value}`}
            >
              {v.label}
            </button>
          ))}
        </div>
        <label className="text-sm">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Kind</span>
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={kind}
            onChange={(e) => setKind(e.target.value as ApprovalKind | '')}
            aria-label="Kind"
            data-testid="approvals-kind"
          >
            {KIND_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <p className="pb-2 text-xs text-muted-foreground">Branch: use the branch picker at the top of the page.</p>
      </div>

      {q.isLoading ? (
        <LoadingSpinner />
      ) : q.isError ? (
        <p className="text-sm text-destructive">Approvals could not be loaded.</p>
      ) : rows.length === 0 ? (
        <p className="rounded-md border p-6 text-center text-sm text-muted-foreground" data-testid="approvals-empty">
          {view === 'PENDING' ? 'Nothing is waiting for approval.' : 'No requests.'}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm" data-testid="approvals-table">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2">What</th>
                <th className="px-3 py-2">Amount</th>
                <th className="px-3 py-2">Asked by</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Decision</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t align-top" data-testid={`approval-row-${r.id}`}>
                  <td className="px-3 py-2">
                    <div className="text-xs text-muted-foreground">{r.kindLabel}</div>
                    {r.link ? (
                      <a href={r.link} className="font-medium text-primary hover:underline">
                        {r.title}
                      </a>
                    ) : (
                      <span className="font-medium">{r.title}</span>
                    )}
                    {r.requestReason ? <div className="text-xs text-muted-foreground">“{r.requestReason}”</div> : null}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{measureText(r)}</td>
                  <td className="px-3 py-2">
                    <div>{r.requestedBy.name ?? 'Unknown'}</div>
                    <div className="text-xs text-muted-foreground">{when(r.requestedAt)}</div>
                  </td>
                  <td className="px-3 py-2">
                    <Badge variant={r.status === 'PENDING' ? 'warning' : r.status === 'APPROVED' ? 'success' : r.status === 'REJECTED' ? 'destructive' : 'secondary'}>
                      {APPROVAL_STATUS_LABEL[r.status]}
                    </Badge>
                    {r.decisionMode ? <div className="mt-1 text-xs text-muted-foreground">{DECISION_MODE_LABEL[r.decisionMode]}</div> : null}
                  </td>
                  <td className="px-3 py-2">
                    {r.status === 'PENDING' ? (
                      <ApprovalDecisionControls request={r} />
                    ) : (
                      <div className="text-xs text-muted-foreground">
                        {r.decidedBy?.name ?? (r.decisionMode === 'SYSTEM' ? 'System' : '—')} · {when(r.decidedAt)}
                        {r.decisionReason ? <div>“{r.decisionReason}”</div> : null}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
