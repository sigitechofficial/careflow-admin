import * as React from 'react'
import { Lock, Plus } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { useAuthStore } from '@/features/auth/store'
import {
  useCreateRole,
  useIdentityRoles,
  usePermissionsCatalog,
  useSetRolePermissions,
  useUpdateRole,
} from '@/features/settings/hooks/useRolesPermissions'

/** R-3: the built-in Independent reviewer role (access comes from survey grants, not permissions). */
const INDEPENDENT_REVIEWER_KEY = 'INDEPENDENT_REVIEWER'

function permissionGroup(key: string): string {
  const i = key.indexOf('.')
  return i === -1 ? key : key.slice(0, i)
}

type PermQuickAction = 'all' | 'read' | 'edit' | 'delete' | 'add'

function matchesPermAction(key: string, action: Exclude<PermQuickAction, 'all'>): boolean {
  const lower = key.toLowerCase()
  switch (action) {
    case 'read':
      return (
        lower.includes('.read')
        || lower.endsWith('_read')
        || lower.includes('.view')
        || lower.includes('_view')
      )
    case 'edit':
      return (
        lower.includes('.update')
        || lower.includes('.edit')
        || lower.includes('.manage')
        || lower.includes('.write')
        || lower.includes('.patch')
      )
    case 'delete':
      return lower.includes('.delete') || lower.includes('.remove')
    case 'add':
      return (
        lower.includes('.create')
        || lower.includes('.add')
        || lower.includes('.upload')
        || lower.includes('.raise')
      )
  }
}

const QUICK_ACTIONS: { id: PermQuickAction; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'read', label: 'Read' },
  { id: 'edit', label: 'Edit' },
  { id: 'delete', label: 'Delete' },
  { id: 'add', label: 'Add' },
]

export function RolesPanel() {
  const canManageRoles = useAuthStore(s => s.can('roles.manage'))
  const canManagePerms = useAuthStore(s => s.can('permissions.manage'))
  // QA-V4-001: roles apply to every branch, so only company-wide office users change them (the API refuses
  // anyone limited to branches whatever permissions they hold).
  const branchLimited = useAuthStore(s => Array.isArray(s.user?.assignedLocationIds))
  const canEditDefinitions = canManageRoles && !branchLimited
  const rolesQuery = useIdentityRoles(true)
  const catalogQuery = usePermissionsCatalog(canManagePerms || canManageRoles)

  const createRole = useCreateRole()
  const updateRole = useUpdateRole()
  const setPerms = useSetRolePermissions()

  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [draftName, setDraftName] = React.useState('')
  const [draftDescription, setDraftDescription] = React.useState('')
  const [draftActive, setDraftActive] = React.useState(true)
  const [draftKeys, setDraftKeys] = React.useState<string[]>([])
  const [permFilter, setPermFilter] = React.useState('')
  const [createOpen, setCreateOpen] = React.useState(false)
  const [newName, setNewName] = React.useState('')
  const [newDescription, setNewDescription] = React.useState('')

  const selected = rolesQuery.data?.find(r => r.id === selectedId) ?? null

  React.useEffect(() => {
    if (!selected) {
      setDraftName('')
      setDraftDescription('')
      setDraftActive(true)
      setDraftKeys([])
      return
    }
    setDraftName(selected.name)
    setDraftDescription(selected.description ?? '')
    setDraftActive(selected.isActive)
    setDraftKeys(selected.permissions.map(p => p.key))
  }, [selected])

  const catalog = catalogQuery.data ?? []
  const grouped = React.useMemo(() => {
    const q = permFilter.trim().toLowerCase()
    const map = new Map<string, typeof catalog>()
    for (const p of catalog) {
      if (q && !p.key.toLowerCase().includes(q) && !(p.description ?? '').toLowerCase().includes(q)) {
        continue
      }
      const g = permissionGroup(p.key)
      const list = map.get(g) ?? []
      list.push(p)
      map.set(g, list)
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [catalog, permFilter])

  const toggleKey = (key: string) => {
    setDraftKeys(prev => (prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]))
  }

  const allCatalogKeys = React.useMemo(() => catalog.map(p => p.key), [catalog])

  const applyGlobalAction = (action: PermQuickAction) => {
    if (action === 'all') {
      setDraftKeys(allCatalogKeys)
      return
    }
    setDraftKeys(allCatalogKeys.filter(k => matchesPermAction(k, action)))
  }

  return (
    <div className="space-y-4" data-testid="roles-panel">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]">
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold">Roles</h2>
              <p className="text-xs text-muted-foreground">Select a role to edit metadata and permissions.</p>
            </div>
            {canEditDefinitions ? (
              <Button type="button" size="sm" onClick={() => { setNewName(''); setNewDescription(''); setCreateOpen(true) }}>
                <Plus className="mr-1.5 h-4 w-4" aria-hidden />
                Add role
              </Button>
            ) : null}
          </div>
          {rolesQuery.isLoading ? (
            <p className="p-4 text-sm text-muted-foreground">Loading roles…</p>
          ) : rolesQuery.isError ? (
            <p className="p-4 text-sm text-destructive">Could not load roles.</p>
          ) : (
            <ul className="max-h-[70vh] divide-y divide-border overflow-auto">
              {(rolesQuery.data ?? []).map(r => {
                const active = r.id === selectedId
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(r.id)}
                      className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors hover:bg-muted/60 ${active ? 'bg-muted' : ''}`}
                    >
                      <span className="flex items-center gap-1.5 text-sm font-medium">
                        {r.name}
                        {r.isSystem ? (
                          <span
                            className="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground"
                            title={r.lockedReason ?? undefined}
                            data-testid="role-built-in-badge"
                          >
                            <Lock className="h-3 w-3" aria-hidden />
                            Built-in
                          </span>
                        ) : null}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {r.systemKey === INDEPENDENT_REVIEWER_KEY
                          ? 'Access per survey grant'
                          : `${r.permissions.length} permissions`}{' '}
                        · {r.userCount} users
                        {!r.isActive ? ' · inactive' : ''}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
          {!selected ? (
            <p className="text-sm text-muted-foreground">Choose a role from the list.</p>
          ) : (
            <>
              <fieldset disabled={!canEditDefinitions || updateRole.isPending} className="space-y-3">
                <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Role details
                </legend>
                {selected.isSystem ? (
                  <p className="flex gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground" data-testid="role-locked-note">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span>
                      {selected.lockedReason
                        ?? 'Built-in role: it cannot be renamed, switched off or deleted.'}{' '}
                      Only a Super Admin can change the Super Admin, Admin and Master Staff Allocation roles.
                    </span>
                  </p>
                ) : null}
                {canManageRoles && branchLimited ? (
                  <p className="text-xs text-muted-foreground" data-testid="role-branch-limited-note">
                    Roles apply to every branch, so only a company-wide administrator can create or change them. You can
                    still give roles to people in your branches in Office users.
                  </p>
                ) : null}
                <div className="space-y-1.5">
                  <label htmlFor="role-name" className="text-sm font-medium">Name</label>
                  <Input
                    id="role-name"
                    value={draftName}
                    disabled={Boolean(selected.isSystem)}
                    onChange={e => setDraftName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="role-desc" className="text-sm font-medium">Description</label>
                  <Input
                    id="role-desc"
                    value={draftDescription}
                    onChange={e => setDraftDescription(e.target.value)}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draftActive}
                    disabled={Boolean(selected.isSystem)}
                    onChange={e => setDraftActive(e.target.checked)}
                    className="h-4 w-4 rounded border-input"
                  />
                  Active
                </label>
                {canEditDefinitions ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={updateRole.isPending || !draftName.trim()}
                    onClick={() =>
                      updateRole.mutate(
                        selected.isSystem
                          ? { roleId: selected.id, description: draftDescription.trim() || undefined }
                          : {
                              roleId: selected.id,
                              name: draftName.trim(),
                              description: draftDescription.trim() || undefined,
                              isActive: draftActive,
                            },
                      )
                    }
                  >
                    Save role
                  </Button>
                ) : null}
              </fieldset>

              <fieldset disabled={!canManagePerms || branchLimited || setPerms.isPending} className="space-y-3">
                <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Permissions ({draftKeys.length})
                </legend>
                {selected.systemKey === INDEPENDENT_REVIEWER_KEY ? (
                  // R-3: no permissions on purpose. A reviewer account records answers only on the surveys a
                  // manager grants it, while the grant lasts (Feedback › Independent reviewers).
                  <p className="rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground" data-testid="role-reviewer-note">
                    This role has no permissions on purpose. A reviewer can only record answers on the surveys you
                    grant them, while the grant lasts. Grant surveys in Feedback › Independent reviewers. Never give
                    this role to staff.
                  </p>
                ) : null}
                {!canManagePerms ? (
                  <p className="text-xs text-muted-foreground">
                    View only. Requires permissions.manage to edit the matrix.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {QUICK_ACTIONS.map(action => {
                      const actionId = action.id
                      const count =
                        actionId === 'all'
                          ? allCatalogKeys.length
                          : allCatalogKeys.filter(k => matchesPermAction(k, actionId)).length
                      return (
                        <Button
                          key={action.id}
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          disabled={setPerms.isPending || count === 0}
                          title={`Select ${action.label.toLowerCase()} permissions across all modules (${count})`}
                          onClick={() => applyGlobalAction(action.id)}
                        >
                          {action.label}
                        </Button>
                      )
                    })}
                  </div>
                )}
                <Input
                  placeholder="Filter permissions…"
                  value={permFilter}
                  onChange={e => setPermFilter(e.target.value)}
                />
                {catalogQuery.isLoading ? (
                  <p className="text-sm text-muted-foreground">Loading permissions…</p>
                ) : (
                  <div className="max-h-[48vh] space-y-4 overflow-auto rounded-md border border-border p-3">
                    {grouped.map(([group, perms]) => (
                      <div key={group} className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {group}
                        </h3>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {perms.map(p => (
                            <label key={p.id} className="flex items-start gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={draftKeys.includes(p.key)}
                                onChange={() => toggleKey(p.key)}
                                disabled={!canManagePerms}
                                className="mt-0.5 h-4 w-4 rounded border-input"
                              />
                              <span>
                                <span className="font-mono text-xs">{p.key}</span>
                                {p.description ? (
                                  <span className="block text-xs text-muted-foreground">{p.description}</span>
                                ) : null}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {canManagePerms ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={setPerms.isPending}
                    onClick={() =>
                      setPerms.mutate({ roleId: selected.id, permissionKeys: draftKeys })
                    }
                  >
                    Save permissions
                  </Button>
                ) : null}
              </fieldset>
            </>
          )}
        </div>
      </div>

      <Dialog open={createOpen} onOpenChange={open => { if (!createRole.isPending) setCreateOpen(open) }}>
        <DialogContent size="sm">
          <form
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
            onSubmit={e => {
              e.preventDefault()
              if (!newName.trim()) return
              createRole.mutate(
                { name: newName.trim(), description: newDescription.trim() || undefined },
                {
                  onSuccess: (role) => {
                    setCreateOpen(false)
                    setSelectedId(role.id)
                  },
                },
              )
            }}
          >
            <DialogHeader>
              <DialogTitle>Add role</DialogTitle>
            </DialogHeader>
            <DialogBody className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="new-role-name" className="text-sm font-medium">Name</label>
                <Input
                  id="new-role-name"
                  required
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="e.g. Branch Viewer"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="new-role-desc" className="text-sm font-medium">Description</label>
                <Input
                  id="new-role-desc"
                  value={newDescription}
                  onChange={e => setNewDescription(e.target.value)}
                />
              </div>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="ghost" disabled={createRole.isPending} onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createRole.isPending || !newName.trim()}>
                {createRole.isPending ? 'Creating…' : 'Create role'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
