import * as React from 'react'
import { ApiError } from '@/shared/api/api-client'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import { feedbackSelectClass, feedbackTextareaClass } from '@/features/complaints/components/FeedbackFormDialog'
import { Pencil, Trash2, X } from 'lucide-react'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { DateInput } from '@/shared/ui/date-time-input'
import { Combobox, type ComboboxOption } from '@/shared/ui/combobox'
import { InlineConfirm } from '@/shared/ui/inline-confirm'
import { useEmployees } from '@/features/employees/hooks/useEmployees'
import type { CheckAnswer, MockAction, MockInspectionDetail } from '../types'
import {
  useCompleteMockActionForStaff,
  useCreateMockAction,
  useDeleteMockAction,
  useUndoMockActionCompletion,
  useUpdateMockAction,
} from '../hooks'
import { HELP } from '../help'
import { staffNames, staffProgress } from '../labels'
import { FieldWithInfo, InfoTip } from './InfoTip'

/** The check of a statement an action is created from. */
export type ActionCheck = { text: string; answer: CheckAnswer | null; note: string | null }

const ANSWER_BADGE: Record<CheckAnswer, { label: string; variant: 'success' | 'warning' | 'destructive' }> = {
  MET: { label: 'Met', variant: 'success' },
  PARTIALLY_MET: { label: 'Partially met', variant: 'warning' },
  NOT_MET: { label: 'Not met', variant: 'destructive' },
}

/** Adds an improvement action, or changes one when `action` is given. */
export function AddActionDialog({
  inspection,
  statementId: statementIdProp,
  check: checkProp,
  action,
  open,
  onOpenChange,
}: {
  inspection: MockInspectionDetail
  statementId: string | null
  /** When set, the action is for this check of the statement. */
  check?: ActionCheck
  /** The action to change; leave out to add a new one. */
  action?: MockAction | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const create = useCreateMockAction(inspection.id)
  const update = useUpdateMockAction(inspection.id)
  const pending = create.isPending || update.isPending
  const statementId = action ? action.statementId : statementIdProp
  // An action made from a check keeps its statement; the check is shown for context.
  const check: ActionCheck | undefined = action
    ? action.checkText
      ? { text: action.checkText, answer: null, note: null }
      : undefined
    : checkProp
  const statements = inspection.keyQuestions.flatMap(k => k.statements.map(s => ({ ...s, kq: k.title })))
  const [title, setTitle] = React.useState('')
  const [detail, setDetail] = React.useState('')
  const [forStatement, setForStatement] = React.useState('')
  const [dueAt, setDueAt] = React.useState('')
  const [assignees, setAssignees] = React.useState<ComboboxOption[]>([])
  const [staffSearch, setStaffSearch] = React.useState('')
  const staffQuery = useEmployees({ limit: 50, search: staffSearch || undefined }, open)
  const staffOptions = React.useMemo(() => {
    const rows: ComboboxOption[] = (staffQuery.data?.rows ?? []).map(r => ({
      value: r.id,
      label: r.fullName || [r.firstName, r.lastName].filter(Boolean).join(' ') || 'Unnamed',
      description: r.jobTitle?.name ?? undefined,
    }))
    // People already chosen are shown below the picker, not offered again.
    return rows.filter(r => !assignees.some(a => a.value === r.value))
  }, [staffQuery.data, assignees])
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!open) return
    setTitle(action?.title ?? '')
    setDetail(action?.detail ?? '')
    setForStatement(statementId ?? '')
    setDueAt(action?.dueAt?.slice(0, 10) ?? '')
    setAssignees((action?.assignedEmployees ?? []).map(e => ({ value: e.id, label: e.name ?? 'Staff member' })))
    setStaffSearch('')
    setError(null)
    // Reset only when the dialog opens or switches action.
  }, [open, statementId, action?.id])

  const onSave = async () => {
    if (title.trim().length < 3) return setError('Say what needs to be done.')
    setError(null)
    try {
      if (action) {
        await update.mutateAsync({
          actionId: action.id,
          body: {
            title: title.trim(),
            detail: detail.trim(),
            ...(action.checkText ? {} : { statementId: forStatement || null }),
            assignedEmployeeIds: assignees.map(a => a.value),
            dueAt: dueAt || null,
          },
        })
        toastSuccess('Action updated')
      } else {
        await create.mutateAsync({
          title: title.trim(),
          detail: detail.trim() || undefined,
          statementId: forStatement || undefined,
          checkText: check ? check.text : undefined,
          assignedEmployeeIds: assignees.length ? assignees.map(a => a.value) : undefined,
          dueAt: dueAt || undefined,
        })
        toastSuccess('Action added')
      }
      onOpenChange(false)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : action ? 'Could not save the action.' : 'Could not add the action.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" data-testid="mock-action-dialog">
        <DialogHeader>
          <DialogTitle>{action ? 'Edit improvement action' : 'Add an improvement action'}</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-4">
          {check ? (
            <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3 text-sm" data-testid="mock-action-check">
              <div>
                <p className="text-xs font-semibold text-muted-foreground">Quality statement</p>
                <p className="text-foreground">{statements.find(s => s.id === statementId)?.title ?? 'Quality statement'}</p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  Check
                  {check.answer ? (
                    <Badge size="sm" variant={ANSWER_BADGE[check.answer].variant}>
                      {ANSWER_BADGE[check.answer].label}
                    </Badge>
                  ) : null}
                </p>
                <p className="text-foreground">{check.text}</p>
              </div>
              {check.note ? (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">Findings</p>
                  <p className="whitespace-pre-line text-foreground">{check.note}</p>
                </div>
              ) : null}
            </div>
          ) : null}
          <FieldWithInfo id="mock-action-title" label="What needs to be done" help={HELP.actionTitle}>
            <Input id="mock-action-title" value={title} onChange={e => setTitle(e.target.value)} data-testid="mock-action-title" />
          </FieldWithInfo>
          {check ? null : (
          <FieldWithInfo id="mock-action-statement" label="Quality statement" help={HELP.actionStatement}>
            <select
              id="mock-action-statement"
              className={feedbackSelectClass}
              value={forStatement}
              onChange={e => setForStatement(e.target.value)}
            >
              <option value="">Not about one statement</option>
              {statements.map(s => (
                <option key={s.id} value={s.id}>
                  {s.kq}: {s.title}
                </option>
              ))}
            </select>
          </FieldWithInfo>
          )}
          <FieldWithInfo id="mock-action-assignee" label="Assign to (optional)" help={HELP.actionAssignee}>
            <div className="space-y-2">
              <Combobox
                id="mock-action-assignee"
                value=""
                onChange={id => {
                  const picked = staffOptions.find(o => o.value === id)
                  if (picked) setAssignees(list => [...list, picked])
                }}
                options={staffOptions}
                onSearchChange={setStaffSearch}
                loading={staffQuery.isLoading}
                placeholder={assignees.length ? 'Add another staff member' : 'Choose staff members'}
                searchPlaceholder="Search staff…"
                emptyText="No staff match your search."
              />
              {assignees.length ? (
                <ul className="flex flex-wrap gap-1.5" data-testid="mock-action-assignees">
                  {assignees.map(a => (
                    <li
                      key={a.value}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 py-0.5 pl-2.5 pr-1 text-xs text-foreground"
                    >
                      {a.label}
                      <button
                        type="button"
                        className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        onClick={() => setAssignees(list => list.filter(x => x.value !== a.value))}
                        aria-label={`Remove ${a.label}`}
                      >
                        <X className="h-3 w-3" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </FieldWithInfo>
          <FieldWithInfo id="mock-action-due" label="Due by (optional)" help={HELP.actionDue}>
            <DateInput id="mock-action-due" value={dueAt} onChange={e => setDueAt(e.target.value)} />
          </FieldWithInfo>
          <FieldWithInfo id="mock-action-detail" label="Details (optional)" help={HELP.actionDetail}>
            <textarea
              id="mock-action-detail"
              className={feedbackTextareaClass}
              rows={3}
              value={detail}
              onChange={e => setDetail(e.target.value)}
            />
          </FieldWithInfo>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => void onSave()} disabled={pending} data-testid="mock-action-save">
            {action ? (pending ? 'Saving…' : 'Save changes') : pending ? 'Adding…' : 'Add action'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Edit and Delete for one improvement action (only for people who may change actions). */
export function ActionControls({ inspection, action }: { inspection: MockInspectionDetail; action: MockAction }) {
  const remove = useDeleteMockAction(inspection.id)
  const [editing, setEditing] = React.useState(false)
  const onDelete = async () => {
    try {
      await remove.mutateAsync(action.id)
      toastSuccess('Action deleted')
    } catch (e) {
      toastApiError(e, 'Could not delete the action')
    }
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5">
      <Button
        size="icon-sm"
        variant="ghost"
        onClick={() => setEditing(true)}
        aria-label={'Edit: ' + action.title}
        data-testid="mock-action-edit"
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden />
      </Button>
      <InlineConfirm
        title="Delete this action?"
        description="It is removed from the inspection. The audit log keeps a record of it."
        confirmLabel="Delete"
        destructive
        disabled={remove.isPending}
        onConfirm={() => void onDelete()}
      >
        <Button
          size="icon-sm"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          aria-label={'Delete: ' + action.title}
          data-testid="mock-action-delete"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
        </Button>
      </InlineConfirm>
      <AddActionDialog
        inspection={inspection}
        statementId={null}
        action={action}
        open={editing}
        onOpenChange={setEditing}
      />
    </span>
  )
}

/**
 * The office marking an action done. With staff assigned, it is marked done for the staff chosen (those
 * who have not done it themselves), with what was done and how the office knows; each tick says who
 * recorded it. With no staff assigned, it needs a reason.
 */
export function MarkDoneDialog({
  inspectionId,
  action,
  open,
  onOpenChange,
}: {
  inspectionId: string
  action: MockAction
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const forStaff = useCompleteMockActionForStaff(inspectionId)
  const update = useUpdateMockAction(inspectionId)
  const pending = forStaff.isPending || update.isPending
  const doneIds = new Set((action.completions ?? []).map(c => c.employee.id))
  const notDone = action.assignedEmployees.filter(e => !doneIds.has(e.id))
  const hasStaff = action.assignedEmployees.length > 0
  const [chosen, setChosen] = React.useState<Set<string>>(new Set())
  const [note, setNote] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!open) return
    // One staff member left: they are the obvious choice. With more, the office picks.
    setChosen(new Set(notDone.length === 1 ? notDone.map(e => e.id) : []))
    setNote('')
    setError(null)
  }, [open, action.id])

  const toggle = (id: string) =>
    setChosen(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const left = notDone.length - chosen.size
  const onSave = async () => {
    setError(null)
    const text = note.trim()
    if (hasStaff && !chosen.size) return setError('Choose who you are marking it done for.')
    if (text.length < 3)
      return setError(hasStaff ? 'Say what was done and how you know.' : 'Say why it is done.')
    try {
      if (hasStaff) await forStaff.mutateAsync({ actionId: action.id, employeeIds: [...chosen], note: text })
      else await update.mutateAsync({ actionId: action.id, body: { status: 'DONE', doneNote: text } })
      toastSuccess(hasStaff && left > 0 ? 'Marked done for them' : 'Action marked done', action.title)
      onOpenChange(false)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not mark it done.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" data-testid="mock-mark-done-dialog">
        <DialogHeader>
          <DialogTitle>Mark done</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <p className="text-sm font-medium text-foreground">{action.title}</p>
          {hasStaff ? (
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-medium text-foreground">Mark it done for</legend>
              <ul className="divide-y divide-border rounded-md border border-border">
                {action.assignedEmployees.map(e => {
                  const done = doneIds.has(e.id)
                  return (
                    <li key={e.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={done || chosen.has(e.id)}
                          disabled={done}
                          onChange={() => toggle(e.id)}
                          aria-label={`Mark done for ${e.name ?? 'staff member'}`}
                        />
                        {e.name ?? 'Staff member'}
                      </label>
                      {done ? (
                        <Badge size="sm" variant="success">
                          Done
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">Not done yet</span>
                      )}
                    </li>
                  )
                })}
              </ul>
              {chosen.size && left > 0 ? (
                <p className="text-xs text-warning" data-testid="mock-mark-done-left">
                  {left} {left === 1 ? 'staff member has' : 'staff have'} still not marked it done, so the action stays
                  open until they have.
                </p>
              ) : null}
            </fieldset>
          ) : null}
          <div className="space-y-1.5">
            <label htmlFor="mock-mark-done-note" className="text-sm font-medium text-foreground">
              {hasStaff ? 'What was done, and how you know' : 'Why it is done'}
            </label>
            <textarea
              id="mock-mark-done-note"
              className={feedbackTextareaClass}
              rows={3}
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder={hasStaff ? 'e.g. Seen the signed risk plan in the care record' : 'e.g. Policy updated and shared at the team meeting'}
            />
            <p className="text-xs text-muted-foreground">
              {hasStaff
                ? 'Shown as marked done by you for them, on the inspection, in the PDF and on their My CQC actions.'
                : 'Shown with the action on the inspection and in the PDF.'}
            </p>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => void onSave()} disabled={pending} data-testid="mock-mark-done-save">
            {pending ? 'Saving…' : 'Mark done'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Improvement actions from the inspection; they can be added and ticked off after it is completed. */
export function ActionsSection({
  inspection,
  canEdit,
  onAdd,
}: {
  inspection: MockInspectionDetail
  canEdit: boolean
  onAdd: () => void
}) {
  const mutation = useUpdateMockAction(inspection.id)
  const undo = useUndoMockActionCompletion(inspection.id)
  const [markingDone, setMarkingDone] = React.useState<MockAction | null>(null)
  const titles = new Map(inspection.keyQuestions.flatMap(k => k.statements.map(s => [s.id, s.title] as const)))
  const toggle = async (action: MockAction, done: boolean) => {
    // Marking done needs who it is for and how the office knows; reopening is one click.
    if (done) return setMarkingDone(action)
    try {
      await mutation.mutateAsync({ actionId: action.id, body: { status: 'OPEN' } })
    } catch (e) {
      toastApiError(e, 'Could not update the action')
    }
  }
  const onUndo = async (actionId: string, employeeId: string) => {
    try {
      await undo.mutateAsync({ actionId, employeeId })
      toastSuccess('Undone')
    } catch (e) {
      toastApiError(e, 'Could not undo it')
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm" data-testid="mock-actions">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-semibold text-foreground">Improvement actions</h2>
          <InfoTip label="improvement actions">{HELP.actions}</InfoTip>
        </div>
        {canEdit ? (
          <Button size="sm" variant="outline" onClick={onAdd} data-testid="mock-add-action">
            Add action
          </Button>
        ) : null}
      </div>
      {inspection.actions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No actions yet. Add one for any statement scored 1 or 2, so the gap is closed before CQC visits.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {inspection.actions.map(a => (
            <li key={a.id} className="flex items-start justify-between gap-3 py-2.5" data-testid="mock-action-row">
              <label className="flex min-w-0 items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={a.status === 'DONE'}
                  disabled={!canEdit || mutation.isPending}
                  onChange={e => void toggle(a, e.target.checked)}
                  aria-label={`Done: ${a.title}`}
                />
                <span className="min-w-0">
                  <span className={a.status === 'DONE' ? 'text-muted-foreground line-through' : 'font-medium text-foreground'}>
                    {a.title}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {a.statementId ? titles.get(a.statementId) ?? 'Quality statement' : 'General'}
                    {a.assignedEmployees.length ? ` · For ${staffNames(a.assignedEmployees)}` : ''}
                    {a.detail ? ` · ${a.detail}` : ''}
                  </span>
                  {(a.completions ?? []).map(c => (
                    <span
                      key={c.employee.id}
                      className="mt-1 block rounded-md bg-success/10 px-2 py-1 text-xs text-foreground"
                      data-testid="mock-action-completion"
                    >
                      <span className="font-medium">
                        {c.recordedBy
                          ? `Marked done by ${c.recordedBy.name ?? 'the office'} for ${c.employee.name ?? 'a staff member'}`
                          : `Done by ${c.employee.name ?? 'a staff member'}`}{' '}
                        ({formatOrganisationDate(c.completedAt)}):
                      </span>{' '}
                      {c.note}
                      {canEdit && c.recordedBy ? (
                        <button
                          type="button"
                          className="ml-2 font-medium text-primary hover:underline disabled:opacity-50"
                          disabled={undo.isPending}
                          onClick={e => {
                            // Inside the row's label: keep the click off the Done tick.
                            e.preventDefault()
                            void onUndo(a.id, c.employee.id)
                          }}
                          data-testid="mock-action-completion-undo"
                        >
                          Undo
                        </button>
                      ) : null}
                    </span>
                  ))}
                  {a.status === 'DONE' && a.doneNote ? (
                    <span
                      className="mt-1 block rounded-md bg-success/10 px-2 py-1 text-xs text-foreground"
                      data-testid="mock-action-done-note"
                    >
                      <span className="font-medium">
                        Marked done{a.doneBy?.name ? ` by ${a.doneBy.name}` : ''}
                        {a.completedAt ? ` (${formatOrganisationDate(a.completedAt)})` : ''}:
                      </span>{' '}
                      {a.doneNote}
                    </span>
                  ) : null}
                </span>
              </label>
              <div className="flex shrink-0 items-start gap-2 text-right text-xs">
                {a.status === 'DONE' ? (
                  <Badge size="sm" variant="success">
                    Done {a.completedAt ? formatOrganisationDate(a.completedAt) : ''}
                  </Badge>
                ) : (
                  <span className="flex flex-col items-end gap-1 pt-1">
                    {staffProgress(a) ? (
                      <Badge size="sm" variant="warning" data-testid="mock-action-progress">
                        {staffProgress(a)}
                      </Badge>
                    ) : null}
                    {a.dueAt ? (
                      <span className="text-muted-foreground">Due {formatOrganisationDate(a.dueAt)}</span>
                    ) : null}
                  </span>
                )}
                {canEdit ? <ActionControls inspection={inspection} action={a} /> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {markingDone ? (
        <MarkDoneDialog
          inspectionId={inspection.id}
          action={markingDone}
          open
          onOpenChange={o => {
            if (!o) setMarkingDone(null)
          }}
        />
      ) : null}
    </div>
  )
}
