import * as React from 'react'
import { Loader2, UserRound } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Combobox } from '@/shared/ui/combobox'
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

/** People who hold the chosen role (everyone when no role is chosen). */
export function peopleForRole<P extends { roles: string[] }>(people: P[], roleName: string | undefined): P[] {
  return roleName ? people.filter((p) => p.roles.includes(roleName)) : people
}

/** A small filter with a search box: "Role: All roles ⌄". */
function FilterSelect({
  label,
  allLabel,
  allHint,
  value,
  onChange,
  options,
  testId,
  searchPlaceholder,
  emptyText,
}: {
  label: string
  allLabel: string
  /** Shown under the "all" option, e.g. "Nobody has this role". */
  allHint?: string
  value: string
  onChange: (v: string) => void
  options: Array<{ value: string; label: string; hint?: string }>
  testId: string
  searchPlaceholder: string
  emptyText: string
}) {
  return (
    <Combobox
      prefix={`${label}:`}
      value={value}
      onChange={(v) => onChange(v || ALL)}
      options={[{ value: ALL, label: allLabel, description: allHint }, ...options.map((o) => ({ value: o.value, label: o.label, description: o.hint }))]}
      searchPlaceholder={searchPlaceholder}
      emptyText={emptyText}
      aria-label={label}
      data-testid={testId}
      className="h-8 w-auto min-w-36 max-w-72 gap-1 px-2.5 text-xs"
      contentClassName="min-w-64"
    />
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
  const roleName = roles.find((r) => r.id === f.roleId)?.name
  const rolePeople = peopleForRole(people, roleName)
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
          label="Role"
          allLabel="All roles"
          value={f.roleId}
          onChange={(v) => {
            // Keep the person only if they hold the new role.
            const name = roles.find((r) => r.id === v)?.name
            const keep = f.userId === ALL || peopleForRole(people, name).some((p) => p.id === f.userId)
            set({ roleId: v, ...(keep ? {} : { userId: ALL }) })
          }}
          options={roles.map((r) => ({ value: r.id, label: r.name }))}
          testId="progress-filter-role"
          searchPlaceholder="Search roles…"
          emptyText="No role matches."
        />
        <FilterSelect
          label="Person"
          allLabel={roleName ? `Everyone in ${roleName}` : 'Everyone'}
          value={f.userId}
          onChange={(v) => set({ userId: v })}
          options={rolePeople.map((p) => ({ value: p.id, label: p.name, hint: p.roles.join(', ') }))}
          testId="progress-filter-person"
          searchPlaceholder="Search people…"
          allHint={roleName && !rolePeople.length ? `Nobody has the ${roleName} role` : undefined}
          emptyText="No person matches."
        />
        <FilterSelect
          label="Branch"
          allLabel="All branches"
          value={f.locationId}
          onChange={(v) => set({ locationId: v })}
          options={locations.map((l) => ({ value: l.id, label: l.name }))}
          testId="progress-filter-branch"
          searchPlaceholder="Search branches…"
          emptyText="No branch matches."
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
