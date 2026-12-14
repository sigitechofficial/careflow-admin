import * as React from 'react'
import { AlertTriangle, CalendarClock, CheckCircle2, CircleDot, ClipboardCheck, ListChecks, Loader2, MessageSquareQuote, NotebookPen, ShieldCheck, UserRound } from 'lucide-react'
import { PageHeader, EmptyState } from '@/shared/ui/page-elements'
import { StatCard } from '@/shared/ui/card'
import { Badge } from '@/shared/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { feedbackTextareaClass } from '@/features/complaints/components/FeedbackFormDialog'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { cn } from '@/shared/lib/utils'
import { formatOrganisationDay } from '@/shared/lib/organisation-display-format.store'
import { useCompleteMyCqcAction, useMyCqcActions, type MyCqcAction } from './my-cqc-actions'

const DAY_MS = 24 * 60 * 60 * 1000

function day(iso: string | null): string | null {
  return iso ? String(formatOrganisationDay(iso)) : null
}

/** Whole days from today to the due date (negative = overdue). */
function daysUntil(iso: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(iso)
  due.setHours(0, 0, 0, 0)
  return Math.round((due.getTime() - today.getTime()) / DAY_MS)
}

type State = 'overdue' | 'soon' | 'open' | 'waiting' | 'done'

/** My part is still to do: the action is open and I have not marked it done. */
function isToDo(a: MyCqcAction): boolean {
  return a.status === 'OPEN' && !a.myCompletion
}

function stateOf(a: MyCqcAction): State {
  if (a.status === 'DONE') return 'done'
  // I have done my part; others assigned to it have not yet.
  if (a.myCompletion) return 'waiting'
  if (!a.dueAt) return 'open'
  const d = daysUntil(a.dueAt)
  if (d < 0) return 'overdue'
  return d <= 7 ? 'soon' : 'open'
}

const STATE_STYLE: Record<State, { bar: string; badge: React.ComponentProps<typeof Badge>['variant']; label: string }> = {
  overdue: { bar: 'border-l-destructive', badge: 'destructive', label: 'Overdue' },
  soon: { bar: 'border-l-warning', badge: 'warning', label: 'Due soon' },
  open: { bar: 'border-l-primary', badge: 'info', label: 'Open' },
  waiting: { bar: 'border-l-success', badge: 'info', label: 'Waiting for others' },
  done: { bar: 'border-l-success', badge: 'success', label: 'Done' },
}

function dueText(a: MyCqcAction, state: State): string {
  if (state === 'done') return a.completedAt ? `Done on ${day(a.completedAt)}` : 'Done'
  if (state === 'waiting')
    return `${a.myCompletion!.recordedBy ? `${a.myCompletion!.recordedBy} marked it done for you` : 'You marked it done'} on ${day(a.myCompletion!.completedAt)} · ${a.doneCount} of ${a.assignedCount} done`
  if (!a.dueAt) return 'No due date'
  const d = daysUntil(a.dueAt)
  if (d < 0) return `Due ${day(a.dueAt)} · ${-d} ${-d === 1 ? 'day' : 'days'} overdue`
  if (d === 0) return `Due today (${day(a.dueAt)})`
  return `Due ${day(a.dueAt)} · in ${d} ${d === 1 ? 'day' : 'days'}`
}

function ActionCard({ a, onMarkDone }: { a: MyCqcAction; onMarkDone: () => void }) {
  const state = stateOf(a)
  const style = STATE_STYLE[state]
  return (
    <li
      className={cn('rounded-xl border border-l-4 border-border bg-card p-4 shadow-sm sm:p-5', style.bar)}
      data-testid={`my-cqc-action-${a.id}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className={cn('text-base font-semibold text-foreground', state === 'done' && 'text-muted-foreground')}>{a.title}</h2>
        <Badge variant={style.badge}>{style.label}</Badge>
      </div>

      {a.checkText ? (
        <div className="mt-3 flex gap-2 rounded-lg bg-muted/60 px-3 py-2.5">
          <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">From the question</p>
            <p className="text-sm text-foreground">{a.checkText}</p>
          </div>
        </div>
      ) : null}

      {a.detail ? <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{a.detail}</p> : null}

      <dl className="mt-4 grid gap-x-6 gap-y-2 border-t border-border pt-3 text-sm sm:grid-cols-2">
        <div className="flex items-center gap-2">
          <CalendarClock className={cn('h-4 w-4 shrink-0', state === 'overdue' ? 'text-destructive' : 'text-muted-foreground')} aria-hidden />
          <dt className="sr-only">Due</dt>
          <dd className={cn(state === 'overdue' ? 'font-medium text-destructive' : 'text-foreground')}>{dueText(a, state)}</dd>
        </div>
        {a.givenBy ? (
          <div className="flex items-center gap-2">
            <UserRound className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <dt className="sr-only">Given by</dt>
            <dd className="text-foreground">Given by {a.givenBy}</dd>
          </div>
        ) : null}
        {a.statement ? (
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <dt className="sr-only">Quality statement</dt>
            <dd className="text-foreground">
              {a.statement.keyQuestion} › {a.statement.title}
            </dd>
          </div>
        ) : null}
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <dt className="sr-only">Mock inspection</dt>
          <dd className="text-foreground">{a.inspection.title}</dd>
        </div>
      </dl>

      {state === 'done' || state === 'waiting' ? (
        <div className="mt-3 flex gap-2 rounded-lg bg-success/10 px-3 py-2.5" data-testid={`my-cqc-action-outcome-${a.id}`}>
          <NotebookPen className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {a.myCompletion
                ? a.myCompletion.recordedBy
                  ? `Marked done for you by ${a.myCompletion.recordedBy}`
                  : 'What you did'
                : 'Marked done by the office'}
            </p>
            {a.myCompletion ? <p className="whitespace-pre-line text-sm text-foreground">{a.myCompletion.note}</p> : null}
            {state === 'waiting' ? (
              <p className="mt-1 text-xs text-muted-foreground">
                The action is done when everyone it was given to has marked it done.
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Done it? Mark it done and say what you did{a.givenBy ? `. ${a.givenBy} will see it on the mock inspection.` : '.'}
          </p>
          <Button size="sm" onClick={onMarkDone}>
            <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden />
            Mark as done
          </Button>
        </div>
      )}
    </li>
  )
}

/** Ask what was done, then mark the action done. */
function MarkDoneDialog({ action, onClose }: { action: MyCqcAction | null; onClose: () => void }) {
  const complete = useCompleteMyCqcAction()
  const [note, setNote] = React.useState('')
  React.useEffect(() => {
    if (action) setNote('')
  }, [action])
  const trimmed = note.trim()
  const submit = async () => {
    if (!action || trimmed.length < 3) return
    try {
      const res = await complete.mutateAsync({ actionId: action.id, note: trimmed })
      if (res && !res.actionDone) {
        toastSuccess(
          'Your part is marked done',
          `${res.doneCount} of ${res.assignedCount} staff have finished. The action is done when everyone has.`,
        )
      } else {
        toastSuccess('Action marked done', action.givenBy ? `${action.givenBy} can see what you did.` : undefined)
      }
      onClose()
    } catch (e) {
      toastApiError(e, 'Could not mark the action done')
    }
  }
  return (
    <Dialog open={!!action} onOpenChange={open => (!open ? onClose() : undefined)}>
      <DialogContent data-testid="my-cqc-action-done-dialog">
        <DialogHeader>
          <DialogTitle>Mark as done</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <p className="text-sm font-medium text-foreground">{action?.title}</p>
          <div className="space-y-1.5">
            <label htmlFor="my-cqc-action-note" className="text-sm font-medium text-foreground">
              What did you do?
            </label>
            <textarea
              id="my-cqc-action-note"
              className={feedbackTextareaClass}
              rows={4}
              maxLength={2000}
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="For example: Completed the PRN medicines e-learning on 28/11 and talked it through with the night team."
            />
            <p className="text-xs text-muted-foreground">
              This is kept with the action as evidence for CQC. {action?.givenBy ?? 'The office'} can reopen it if more is needed.
            </p>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={complete.isPending}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={trimmed.length < 3 || complete.isPending}>
            {complete.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden /> : null}
            Mark as done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * My CQC actions: improvement actions from mock CQC inspections that the office gave to me ("Assign to").
 * They mark an action done here, saying what they did; the office sees it on the mock inspection and can reopen it.
 */
export default function MyCqcActionsPage() {
  const { data, isLoading, isError } = useMyCqcActions()
  const [tab, setTab] = React.useState<'todo' | 'done'>('todo')
  const [marking, setMarking] = React.useState<MyCqcAction | null>(null)
  const items = React.useMemo(() => data?.items ?? [], [data])
  // To do: my part is still open. Done: I have done my part (even if others have not yet), or it is done.
  const todo = items.filter(isToDo)
  const done = items.filter(a => !isToDo(a))
  const overdue = todo.filter(a => stateOf(a) === 'overdue').length
  const shown = tab === 'todo' ? todo : done

  return (
    <div className="space-y-5">
      <PageHeader
        title="My CQC actions"
        description="Improvement actions from mock CQC inspections that have been given to you."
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
        <div className="rounded-xl border border-border bg-card" data-testid="my-cqc-actions-not-linked">
          <EmptyState
            icon={<UserRound className="h-6 w-6" aria-hidden />}
            title="Your login is not linked to a staff record"
            description="Actions are matched by the email address on your staff record. Ask your manager to check it is the same as your CareFlow login."
          />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-border bg-card">
          <EmptyState
            icon={<CheckCircle2 className="h-6 w-6" aria-hidden />}
            title="You have no CQC actions at the moment"
            description="When an action from a mock CQC inspection is given to you, it will appear here."
          />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Overdue" value={overdue} hint="Past their due date" icon={<AlertTriangle className="h-5 w-5" aria-hidden />} tone={overdue ? 'destructive' : 'muted'} data-testid="my-cqc-actions-overdue" />
            <StatCard label="To do" value={todo.length} hint="Open actions" icon={<CircleDot className="h-5 w-5" aria-hidden />} tone="sky" data-testid="my-cqc-actions-todo" />
            <StatCard label="Done" value={done.length} hint="Finished actions" icon={<CheckCircle2 className="h-5 w-5" aria-hidden />} tone="emerald" data-testid="my-cqc-actions-done" />
          </div>

          <Tabs value={tab} onValueChange={v => setTab(v as 'todo' | 'done')}>
            <TabsList>
              <TabsTrigger value="todo">To do ({todo.length})</TabsTrigger>
              <TabsTrigger value="done">Done ({done.length})</TabsTrigger>
            </TabsList>
          </Tabs>

          {shown.length === 0 ? (
            <div className="rounded-xl border border-border bg-card">
              <EmptyState
                icon={<CheckCircle2 className="h-6 w-6" aria-hidden />}
                title={tab === 'todo' ? 'Nothing to do: well done' : 'No actions done yet'}
              />
            </div>
          ) : (
            <ul className="space-y-3" data-testid="my-cqc-actions-list">
              {shown.map(a => (
                <ActionCard key={a.id} a={a} onMarkDone={() => setMarking(a)} />
              ))}
            </ul>
          )}
        </>
      )}
      <MarkDoneDialog action={marking} onClose={() => setMarking(null)} />
    </div>
  )
}
