import * as React from 'react'
import { Loader2, UserRound } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { useAllRoleTasks, useRoleTaskOptions } from '@/features/role-tasks/hooks'
import { RoleTaskRow } from '@/features/role-tasks/components/RoleTaskRow'
import type { RoleTask, RoleTaskListStatus } from '@/features/role-tasks/types'

const ALL = 'all'

const STATUS_TABS: Array<{ key: RoleTaskListStatus; label: string }> = [
  { key: 'open', label: 'To do' },
  { key: 'done', label: 'Done' },
  { key: 'all', label: 'All' },
]

const GROUPS = [
  { key: 'overdue', label: 'Overdue', tone: 'text-destructive' },
  { key: 'today', label: 'Due today', tone: 'text-foreground' },
  { key: 'upcoming', label: 'Coming up', tone: 'text-foreground' },
] as const

export type ProgressFilters = { roleId: string; locationId: string; userId: string; status: RoleTaskListStatus }
export const EMPTY_PROGRESS_FILTERS: ProgressFilters = { roleId: ALL, locationId: ALL, userId: ALL, status: 'open' }

/** Open tasks in Overdue / Due today / Coming up groups (done ones in one list, newest first). */
export function groupProgressTasks(tasks: RoleTask[], status: RoleTaskListStatus) {
  if (status !== 'open') return [{ key: 'list', label: '', tone: '', tasks }]
  return GROUPS.map((g) => ({ ...g, tasks: tasks.filter((t) => (t.dueState ?? 'upcoming') === g.key) })).filter(
    (g) => g.tasks.length > 0,
  )
}

/** One line saying what the list shows, e.g. "21 to do · 21 overdue". */
export function progressSummary(tasks: RoleTask[], status: RoleTaskListStatus) {
  const count = (pred: (t: RoleTask) => boolean) => tasks.filter(pred).length
  const plural = (n: number, w: string) => `${n} ${w}`
  if (status === 'done') {
    const late = count((t) => Boolean(t.completedLate))
    return [plural(tasks.length, 'done'), late ? plural(late, 'done late') : null].filter(Boolean).join(' · ')
  }
  const open = count((t) => t.status !== 'DONE')
  const overdue = count((t) => t.status !== 'DONE' && t.dueState === 'overdue')
  const today = count((t) => t.status !== 'DONE' && t.dueState === 'today')
  return [
    plural(open, 'to do'),
    overdue ? plural(overdue, 'overdue') : null,
    today ? plural(today, 'due today') : null,
    status === 'all' ? plural(tasks.length - open, 'done') : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

function FilterSelect({
  label,
  allLabel,
  value,
  onChange,
  options,
  testId,
}: {
  label: string
  allLabel: string
  value: string
  onChange: (v: string) => void
  options: Array<{ value: string; label: string; hint?: string }>
  testId: string
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-8 w-auto min-w-36 max-w-72 gap-1 text-xs" aria-label={label} data-testid={testId}>
        <span className="shrink-0 text-muted-foreground">{label}:</span>
        <SelectValue>{value === ALL ? allLabel : (options.find((o) => o.value === value)?.label ?? allLabel)}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
            {o.hint ? <span className="ml-1.5 text-muted-foreground">· {o.hint}</span> : null}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * Role tasks → Progress: every role's tasks, narrowed by role, branch or person. "Person" shows
 * exactly what that person's My tasks shows (their roles, within their branches).
 */
export function RoleTaskProgress() {
  const [f, setF] = React.useState<ProgressFilters>(EMPTY_PROGRESS_FILTERS)
  const set = (patch: Partial<ProgressFilters>) => setF((prev) => ({ ...prev, ...patch }))
  const options = useRoleTaskOptions()
  const pick = (v: string) => (v === ALL ? undefined : v)
  const list = useAllRoleTasks({ status: f.status, roleId: pick(f.roleId), locationId: pick(f.locationId), userId: pick(f.userId) })

  const roles = options.data?.roles ?? []
  const locations = options.data?.locations ?? []
  const people = options.data?.people ?? []
  const person = people.find((p) => p.id === f.userId)
  const tasks = list.data?.tasks ?? []
  const groups = groupProgressTasks(tasks, f.status)
  const filtered = f.roleId !== ALL || f.locationId !== ALL || f.userId !== ALL

  const emptyText = () => {
    const what = f.status === 'done' ? 'no completed tasks' : f.status === 'open' ? 'nothing to do' : 'no tasks'
    if (person) return `${person.name} has ${what}${person.roles.length ? '' : ': they have no role'}.`
    const role = roles.find((r) => r.id === f.roleId)?.name
    const branch = locations.find((l) => l.id === f.locationId)?.name
    const who = [role, branch].filter(Boolean).join(' at ')
    return who ? `${who}: ${what}.` : `There is ${what} for any role.`
  }

  return (
    <div className="space-y-3" data-testid="role-task-progress">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5 shadow-sm">
        <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5" role="group" aria-label="Status">
          {STATUS_TABS.map((s) => (
            <button
              key={s.key}
              type="button"
              aria-pressed={f.status === s.key}
              onClick={() => set({ status: s.key })}
              data-testid={`progress-status-${s.key}`}
              className={cn(
                'rounded px-2.5 py-1 text-xs font-medium transition-colors',
                f.status === s.key ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        <span className="mx-1 hidden h-5 w-px bg-border sm:block" aria-hidden />
        <FilterSelect
          label="Person"
          allLabel="Everyone"
          value={f.userId}
          onChange={(v) => set({ userId: v })}
          options={people.map((p) => ({ value: p.id, label: p.name, hint: p.roles.join(', ') }))}
          testId="progress-filter-person"
        />
        <FilterSelect
          label="Role"
          allLabel="All roles"
          value={f.roleId}
          onChange={(v) => set({ roleId: v })}
          options={roles.map((r) => ({ value: r.id, label: r.name }))}
          testId="progress-filter-role"
        />
        <FilterSelect
          label="Branch"
          allLabel="All branches"
          value={f.locationId}
          onChange={(v) => set({ locationId: v })}
          options={locations.map((l) => ({ value: l.id, label: l.name }))}
          testId="progress-filter-branch"
        />
        {filtered ? (
          <button
            type="button"
            onClick={() => set({ roleId: ALL, locationId: ALL, userId: ALL })}
            className="text-xs font-medium text-primary hover:underline"
            data-testid="progress-clear"
          >
            Clear
          </button>
        ) : null}
        <span className="ml-auto text-xs text-muted-foreground" data-testid="progress-summary">
          {list.isLoading ? 'Loading…' : progressSummary(tasks, f.status)}
        </span>
      </div>

      {person ? (
        <p className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground" data-testid="progress-person-note">
          <UserRound className="h-3.5 w-3.5" aria-hidden />
          What {person.name} sees under My tasks
          {person.roles.length ? ` (${person.roles.join(', ')}), within their branches` : ''}.
        </p>
      ) : null}

      {list.isLoading ? (
        <div className="flex items-center gap-2 px-1 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </div>
      ) : list.isError ? (
        <p className="px-1 text-sm text-destructive">Could not load tasks.</p>
      ) : tasks.length === 0 ? (
        <div className="rounded-xl border border-border bg-card px-6 py-10 text-center shadow-sm" data-testid="progress-empty">
          <p className="text-sm font-medium text-foreground">{emptyText()}</p>
          {filtered ? <p className="mt-1 text-xs text-muted-foreground">Try another person, role or branch, or clear the filters.</p> : null}
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section key={g.key} aria-label={g.label || 'Tasks'}>
              {g.label ? (
                <h3 className={cn('mb-1.5 px-1 text-xs font-semibold uppercase tracking-wide', g.tone)}>
                  {g.label} <span className="font-normal text-muted-foreground">· {g.tasks.length}</span>
                </h3>
              ) : null}
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-sm">
                {g.tasks.map((t) => (
                  <RoleTaskRow key={t.id} task={t} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
