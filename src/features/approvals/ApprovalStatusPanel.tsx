import { ShieldCheck } from 'lucide-react'
import { Badge } from '@/shared/ui/badge'
import { useOrganisationDisplayFormat } from '@/shared/context/organisation-display-format.context'
import { APPROVAL_STATUS_LABEL, DECISION_MODE_LABEL, type ApprovalRequest } from './approvals.api'
import { ApprovalDecisionControls } from './ApprovalDecisionControls'

/**
 * RP-37: the approval state of one record (invoice run, funding line, visit charge, quote …): the
 * request waiting (who asked, who prepared the record, who may decide) with the decision buttons, and
 * the history of earlier requests.
 */
export function ApprovalStatusPanel({
  pending,
  history,
  emptyText,
}: {
  pending: ApprovalRequest | null
  history: ApprovalRequest[]
  emptyText?: string
}) {
  // Dates follow the organisation's display settings.
  const { formatDate, formatTime } = useOrganisationDisplayFormat()
  const when = (iso: string | null) => (iso ? `${formatDate(iso)} ${formatTime(iso)}` : '—')
  const earlier = history.filter((h) => h.id !== pending?.id)
  if (!pending && !earlier.length && !emptyText) return null
  return (
    <section className="rounded-lg border bg-card p-4" data-testid="approval-status-panel">
      <div className="mb-2 flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden />
        <h3 className="text-sm font-semibold">Approval</h3>
      </div>
      {pending ? (
        <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm dark:bg-amber-950/30" data-testid="approval-pending">
          <p className="font-medium">Waiting for approval by someone other than the people who prepared it</p>
          <p className="text-muted-foreground">
            Asked by {pending.requestedBy.name ?? 'Unknown'} on {when(pending.requestedAt)}
            {pending.preparedBy.length ? ` · prepared by ${pending.preparedBy.map((p) => p.name ?? 'Unknown').join(', ')}` : ''}
            {pending.requestReason ? ` · “${pending.requestReason}”` : ''}
          </p>
          <ApprovalDecisionControls request={pending} />
        </div>
      ) : emptyText ? (
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      ) : null}
      {earlier.length ? (
        <ul className="mt-3 space-y-1 text-xs text-muted-foreground" data-testid="approval-history">
          {earlier.map((h) => (
            <li key={h.id} className="flex flex-wrap items-center gap-2">
              <Badge variant={h.status === 'APPROVED' ? 'success' : h.status === 'REJECTED' ? 'destructive' : 'secondary'}>
                {APPROVAL_STATUS_LABEL[h.status]}
              </Badge>
              <span>
                {h.decisionMode ? `${DECISION_MODE_LABEL[h.decisionMode]} · ` : ''}
                {h.decidedBy?.name ? `${h.decidedBy.name} · ` : ''}
                {when(h.decidedAt ?? h.requestedAt)} · asked by {h.requestedBy.name ?? 'Unknown'}
                {h.decisionReason ? ` · “${h.decisionReason}”` : ''}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
