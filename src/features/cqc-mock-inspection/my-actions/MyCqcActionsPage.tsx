import { CheckCircle2, ListChecks, Loader2 } from 'lucide-react'
import { PageHeader } from '@/shared/ui/page-elements'
import { Badge } from '@/shared/ui/badge'
import { formatOrganisationDay } from '@/shared/lib/organisation-display-format.store'
import { useMyCqcActions, type MyCqcAction } from './my-cqc-actions'

function day(iso: string | null): string | null {
  return iso ? String(formatOrganisationDay(iso)) : null
}

function isOverdue(a: MyCqcAction): boolean {
  return a.status === 'OPEN' && !!a.dueAt && new Date(a.dueAt).getTime() < Date.now()
}

function dueLine(a: MyCqcAction): string {
  if (a.status === 'DONE') return `Done${a.completedAt ? ` on ${day(a.completedAt)}` : ''}.`
  if (!a.dueAt) return 'No due date.'
  return isOverdue(a) ? `Overdue: was due by ${day(a.dueAt)}.` : `Due by ${day(a.dueAt)}.`
}

/**
 * My CQC actions: improvement actions from mock CQC inspections that the office gave to me ("Assign to").
 * Read-only here; tell the office when an action is done and they mark it on the mock inspection.
 */
export default function MyCqcActionsPage() {
  const { data, isLoading, isError } = useMyCqcActions()
  const items = data?.items ?? []
  return (
    <div className="space-y-4">
      <PageHeader
        title="My CQC actions"
        description="Improvement actions from mock CQC inspections given to you. When you have done one, tell the person who gave it to you so they can mark it done."
        icon={<ListChecks className="h-4 w-4 text-muted-foreground" aria-hidden />}
        breadcrumb={[{ label: 'Home', href: '/' }, { label: 'My CQC actions' }]}
      />
      {isLoading ? (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading your actions…
        </p>
      ) : isError ? (
        <p role="alert" className="text-sm text-destructive">Could not load your actions.</p>
      ) : !data?.linked ? (
        <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground" data-testid="my-cqc-actions-not-linked">
          Your CareFlow login is not linked to a staff record, so no actions can be shown here. Actions are matched by the
          email address on your staff record.
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">You have no CQC actions at the moment.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card" data-testid="my-cqc-actions-list">
          {items.map(a => (
            <li key={a.id} className="space-y-1 px-4 py-3" data-testid={`my-cqc-action-${a.id}`}>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-foreground">{a.title}</p>
                {a.status === 'DONE' ? (
                  <Badge variant="secondary" className="gap-1">
                    <CheckCircle2 className="h-3 w-3" aria-hidden /> Done
                  </Badge>
                ) : isOverdue(a) ? (
                  <Badge variant="destructive">Overdue</Badge>
                ) : (
                  <Badge variant="outline">Open</Badge>
                )}
              </div>
              {a.checkText ? <p className="text-sm text-foreground">Question: {a.checkText}</p> : null}
              {a.detail ? <p className="whitespace-pre-line text-sm text-muted-foreground">{a.detail}</p> : null}
              <p className="text-xs text-muted-foreground">
                {dueLine(a)} From {a.inspection.title}
                {a.statement ? ` · ${a.statement.code} ${a.statement.title}` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
