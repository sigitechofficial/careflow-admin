import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Mail, Pencil, Plus, Search, X } from 'lucide-react'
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
  useCreateOfficeUser,
  useOfficeUserSignInHelp,
  useSendOfficeUserLink,
  useOfficeUsers,
  useSetOfficeUserLocations,
  useSetOfficeUserRoles,
  useUpdateOfficeUser,
} from '@/features/settings/hooks/useUsersAccess'
import {
  assignableRolesForActor,
  OFFICE_USER_ACCESS_GAP_LABEL,
  officeUserNoAccessQuestion,
  officeUserRoleFilterOptions,
  rolesNeedBranches,
  type OfficeUserRow,
} from '@/features/settings/api/users-access.api'
import { useGeneralSettings } from '@/features/settings/hooks/useGeneralSettings'
import { useIdentityRoles } from '@/features/settings/hooks/useRolesPermissions'
import { fetchLookupList } from '@/features/settings/api/lookups-admin-api'
import { settingsKeys } from '@/features/settings/keys'
import { accessibleBranchIds, isBranchScoped } from '@/features/auth/org-scope'
import { formatOrganisationTime } from '@/shared/lib/organisation-display-format.store'
import { PasswordChoiceForm, type PasswordChoice } from '@/features/employees/components/PasswordChoiceForm'

function displayName(u: OfficeUserRow): string {
  const name = [u.firstName, u.lastName].filter(Boolean).join(' ').trim()
  return name || u.email
}

/** SEC-1: when a locked account unlocks by itself; null when it isn't locked (any more). */
const lockedUntil = (u: OfficeUserRow): string | null =>
  u.signInLock && new Date(u.signInLock.lockedUntil).getTime() > Date.now() ? u.signInLock.lockedUntil : null

/** SEC-1: unlock, and reset two-step sign-in. Never offered for your own account (the server refuses it too). */
function SignInHelp({ user }: { user: OfficeUserRow }) {
  const help = useOfficeUserSignInHelp()
  const [confirming, setConfirming] = React.useState(false)
  const twoStepOn = (useGeneralSettings().data?.signInSecuritySettings?.twoStepMode ?? 'OFF') !== 'OFF'
  const locked = lockedUntil(user)
  if (!locked && !user.authenticatorSetUpAt && !twoStepOn) return null
  return (
    <div className="space-y-2 rounded-md border border-border p-3 text-sm" data-testid="office-user-sign-in-help">
      {locked ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p>Locked after too many failed sign-ins. It unlocks by itself at {formatOrganisationTime(locked)}.</p>
          <Button
            type="button"
            size="sm"
            disabled={help.isPending}
            onClick={() => help.mutate({ userId: user.id, action: 'unlock' })}
          >
            Unlock account
          </Button>
        </div>
      ) : null}
      {user.authenticatorSetUpAt || twoStepOn ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-muted-foreground">
            {user.authenticatorSetUpAt ? 'Authenticator app set up.' : 'No authenticator app set up.'}
          </p>
          <Button type="button" size="sm" variant="outline" disabled={help.isPending} onClick={() => setConfirming(true)}>
            Reset two-step sign-in
          </Button>
        </div>
      ) : null}
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Reset two-step sign-in for {displayName(user)}?</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <p className="text-sm text-muted-foreground">
              For someone who has lost their phone. First check it is really them, by phone or in person. Their authenticator app,
              recovery codes and remembered devices stop working. Their password stays the same, and we email them to say it was
              reset.
            </p>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                setConfirming(false)
                help.mutate({ userId: user.id, action: 'reset-two-step' })
              }}
            >
              Reset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

const BRANCH_CHIP_LIMIT = 4

/** A user's branches as small chips; long lists show the first few and "+N more" (all names on hover). */
function BranchChips({ user }: { user: OfficeUserRow }) {
  if (!user.locations.length) {
    return (
      <span className="text-xs text-muted-foreground">
        {user.scopeType === 'branch' ? 'No branches' : 'All branches'}
      </span>
    )
  }
  const names = user.locations.map(l => l.name).sort((a, b) => a.localeCompare(b))
  const shown = names.slice(0, BRANCH_CHIP_LIMIT)
  const rest = names.length - shown.length
  return (
    <span className="mt-0.5 flex flex-wrap gap-1" data-testid="office-user-branches">
      {shown.map(name => (
        <span
          key={name}
          className="max-w-full truncate rounded-md border border-border bg-muted/50 px-1.5 py-0.5 text-[11px] text-foreground/80"
          title={name}
        >
          {name}
        </span>
      ))}
      {rest > 0 ? (
        <span
          className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-primary"
          title={names.slice(BRANCH_CHIP_LIMIT).join('\n')}
        >
          +{rest} more
        </span>
      ) : null}
    </span>
  )
}

const emptyCreateForm = {
  email: '',
  username: '',
  firstName: '',
  lastName: '',
  roleNames: [] as string[],
  locationIds: [] as string[],
}

export function OfficeUsersPanel() {
  const canManage = useAuthStore(s => s.can('roles.manage'))
  const canCreate = useAuthStore(s => s.can('users.create'))
  const myId = useAuthStore(s => s.user?.id)
  const [editOpen, setEditOpen] = React.useState(false)
  const actorRoleKeys = useAuthStore(s => s.user?.backendRoleKeys)
  const actorPermissions = useAuthStore(s => s.user?.permissions)
  const actorIsSuper = useAuthStore(s => s.user?.role === 'super_admin')
  const actorBranchScoped = useAuthStore(s => isBranchScoped(s.user))
  const actorBranchIds = useAuthStore(s => accessibleBranchIds(s.user))
  const actorAssignedLocations = useAuthStore(s => s.user?.assignedLocations ?? null)
  // Roles come from the database (only roles.manage may read them, and only it may assign roles).
  const rolesQuery = useIdentityRoles(canManage)
  const assignableRoles = React.useMemo(
    () =>
      assignableRolesForActor(
        { roleKeys: actorRoleKeys, permissions: (actorPermissions ?? []) as string[], isSuperAdmin: actorIsSuper },
        rolesQuery.data ?? [],
      ),
    [actorRoleKeys, actorPermissions, actorIsSuper, rolesQuery.data],
  )
  const usersQuery = useOfficeUsers(true)
  const locationsQuery = useQuery({
    queryKey: settingsKeys.lookups('locations'),
    queryFn: () => fetchLookupList('locations'),
    staleTime: 30_000,
  })
  const setRoles = useSetOfficeUserRoles()
  const setLocations = useSetOfficeUserLocations()
  const createUser = useCreateOfficeUser()
  const sendLink = useSendOfficeUserLink()

  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [draftRoles, setDraftRoles] = React.useState<string[]>([])
  const [draftLocationIds, setDraftLocationIds] = React.useState<string[]>([])
  const [createOpen, setCreateOpen] = React.useState(false)
  const [createForm, setCreateForm] = React.useState(emptyCreateForm)
  const [createError, setCreateError] = React.useState<string | null>(null)
  const [createChoice, setCreateChoice] = React.useState<PasswordChoice | null>({ mode: 'link' })
  const [search, setSearch] = React.useState('')
  const [roleFilter, setRoleFilter] = React.useState('')
  const [branchFilter, setBranchFilter] = React.useState('')
  const [noAccessAsk, setNoAccessAsk] = React.useState<{ question: string; saveAnyway: () => void } | null>(null)

  const allUsers = React.useMemo(() => usersQuery.data ?? [], [usersQuery.data])
  const roleFilterOptions = React.useMemo(
    () => officeUserRoleFilterOptions(allUsers, rolesQuery.data ?? []),
    [allUsers, rolesQuery.data],
  )
  const branchFilterOptions = React.useMemo(() => {
    const byId = new Map<string, string>()
    for (const u of allUsers) for (const l of u.locations) byId.set(l.id, l.name)
    return [...byId.entries()].map(([id, label]) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label))
  }, [allUsers])
  const filteredUsers = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return allUsers.filter(u => {
      if (q && ![displayName(u), u.email, u.username ?? ''].some(v => v.toLowerCase().includes(q))) return false
      if (roleFilter === '__none') {
        if (u.roles.length) return false
      } else if (roleFilter === '__no_access') {
        if (!u.accessGap) return false
      } else if (roleFilter && !u.roles.some(r => r.name === roleFilter)) return false
      if (branchFilter === '__all') {
        if (u.locations.length || u.scopeType === 'branch') return false
      } else if (branchFilter && !u.locations.some(l => l.id === branchFilter)) return false
      return true
    })
  }, [allUsers, search, roleFilter, branchFilter])
  const filtersActive = Boolean(search.trim() || roleFilter || branchFilter)

  const locationOptions = React.useMemo(() => {
    const rows = locationsQuery.data ?? []
    const byId = new Map(rows.map(r => [r.id, r.name]))
    // Prefer auth labels when lookups miss a name.
    for (const loc of actorAssignedLocations ?? []) {
      if (!byId.has(loc.id)) byId.set(loc.id, loc.name)
    }
    const selected = usersQuery.data?.find(u => u.id === selectedId)
    for (const loc of selected?.locations ?? []) {
      if (!byId.has(loc.id)) byId.set(loc.id, loc.name)
    }
    let options = [...byId.entries()].map(([id, label]) => ({ id, label }))
    // Branch-scoped actors only see / assign their own branches.
    if (Array.isArray(actorBranchIds)) {
      const allowed = new Set(actorBranchIds)
      options = options.filter(o => allowed.has(o.id))
    }
    return options.sort((a, b) => a.label.localeCompare(b.label))
  }, [locationsQuery.data, usersQuery.data, selectedId, actorBranchIds, actorAssignedLocations])

  const selected = usersQuery.data?.find(u => u.id === selectedId) ?? null

  React.useEffect(() => {
    if (!selected) {
      setDraftRoles([])
      setDraftLocationIds([])
      return
    }
    setDraftRoles(selected.roles.map(r => r.name))
    setDraftLocationIds(selected.locations.map(l => l.id))
  }, [selected])

  const needsBranches = rolesNeedBranches(draftRoles) || actorBranchScoped
  const createNeedsBranches = rolesNeedBranches(createForm.roleNames) || actorBranchScoped
  const allBranchesSelected =
    locationOptions.length > 0 && draftLocationIds.length === locationOptions.length
  const allCreateBranchesSelected =
    locationOptions.length > 0 && createForm.locationIds.length === locationOptions.length

  // SET-2: with one role per person, choosing another role replaces the first.
  const oneRole = useGeneralSettings().data?.allowMultipleRoles === false
  const withRole = (held: string[], name: string) =>
    held.includes(name) ? held.filter(r => r !== name) : oneRole ? [name] : [...held, name]
  const toggleRole = (name: string) => {
    setDraftRoles(prev => withRole(prev, name))
  }

  const toggleLocation = (id: string) => {
    setDraftLocationIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  /** U-2: the save would leave the person with nothing to see: ask first, then repeat it if the office agrees. */
  const askIfNoAccess = (e: unknown, saveAnyway: () => void) => {
    const question = officeUserNoAccessQuestion(e)
    if (question) setNoAccessAsk({ question, saveAnyway })
  }
  const saveRoles = (userId: string, roleNames: string[], confirmNoAccess = false) =>
    setRoles.mutate(
      { userId, roleNames, confirmNoAccess },
      { onError: e => askIfNoAccess(e, () => saveRoles(userId, roleNames, true)) },
    )
  const saveBranches = (userId: string, locationIds: string[], confirmNoAccess = false) =>
    setLocations.mutate(
      { userId, locationIds, confirmNoAccess },
      { onError: e => askIfNoAccess(e, () => saveBranches(userId, locationIds, true)) },
    )

  const openCreate = () => {
    const defaultLocs =
      Array.isArray(actorBranchIds) && actorBranchIds.length > 0 ? [...actorBranchIds] : []
    setCreateForm({ ...emptyCreateForm, locationIds: defaultLocs })
    setCreateError(null)
    setCreateOpen(true)
  }

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError(null)
    const email = createForm.email.trim()
    if (!email) {
      setCreateError('Email is required.')
      return
    }
    if (!createChoice) {
      setCreateError('Check the password: at least 8 characters, typed the same twice.')
      return
    }
    // A branch-limited office user must give one of their own branches. Anyone else is asked by the server (U-2).
    if (canManage && actorBranchScoped && createForm.locationIds.length === 0) {
      setCreateError('Select at least one branch for this person.')
      return
    }
    await createNow(email, createChoice, false)
  }

  const createNow = async (email: string, choice: PasswordChoice, confirmNoAccess: boolean) => {
    try {
      const created = await createUser.mutateAsync({
        email,
        ...(choice.mode === 'password' ? { password: choice.password } : {}),
        username: createForm.username.trim() || undefined,
        firstName: createForm.firstName.trim() || undefined,
        lastName: createForm.lastName.trim() || undefined,
        // Only someone who manages roles gives roles and branches; anyone else leaves them for later.
        roleNames: canManage ? createForm.roleNames : [],
        locationIds: canManage ? createForm.locationIds : [],
        confirmNoAccess,
      })
      setCreateOpen(false)
      setCreateForm(emptyCreateForm)
      setSelectedId(created.id)
    } catch (e) {
      // Other errors are shown by the mutation's message.
      askIfNoAccess(e, () => void createNow(email, choice, true))
    }
  }

  return (
    <div className="space-y-4" data-testid="office-users-panel">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold">Office users</h2>
              <p className="text-xs text-muted-foreground">Select a user to edit roles and branches.</p>
            </div>
            {canCreate ? (
              <Button type="button" size="sm" onClick={openCreate} data-testid="users-access-add">
                <Plus className="mr-1.5 h-4 w-4" aria-hidden />
                Add user
              </Button>
            ) : null}
          </div>
          <div className="space-y-2 border-b border-border px-4 py-3" data-testid="office-users-filters">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search by name, email or username"
                aria-label="Search office users"
                className="pl-8"
                data-testid="office-users-search"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={roleFilter}
                onChange={e => setRoleFilter(e.target.value)}
                aria-label="Filter by role"
                className="h-9 min-w-[140px] flex-1 rounded-md border border-input bg-background px-3 text-sm"
                data-testid="office-users-role-filter"
              >
                <option value="">All roles</option>
                {roleFilterOptions.map(r => (
                  <option key={r.name} value={r.name}>
                    {r.name} ({r.count})
                  </option>
                ))}
                <option value="__none">No roles</option>
                <option value="__no_access">No access (no role, or no branch)</option>
              </select>
              <select
                value={branchFilter}
                onChange={e => setBranchFilter(e.target.value)}
                aria-label="Filter by branch"
                className="h-9 min-w-[140px] flex-1 rounded-md border border-input bg-background px-3 text-sm"
                data-testid="office-users-branch-filter"
              >
                <option value="">All branches</option>
                {branchFilterOptions.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
                <option value="__all">Company-wide (all branches)</option>
              </select>
              {filtersActive ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setSearch('')
                    setRoleFilter('')
                    setBranchFilter('')
                  }}
                >
                  <X className="mr-1 h-3.5 w-3.5" aria-hidden />
                  Clear
                </Button>
              ) : null}
            </div>
            {usersQuery.data ? (
              <p className="text-xs text-muted-foreground" data-testid="office-users-count">
                {filtersActive
                  ? `${filteredUsers.length} of ${allUsers.length} user${allUsers.length === 1 ? '' : 's'}`
                  : `${allUsers.length} user${allUsers.length === 1 ? '' : 's'}`}
              </p>
            ) : null}
          </div>
          {usersQuery.isLoading ? (
            <p className="p-4 text-sm text-muted-foreground">Loading users…</p>
          ) : usersQuery.isError ? (
            <p className="p-4 text-sm text-destructive">Could not load users.</p>
          ) : filteredUsers.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">
              {filtersActive ? 'No users match these filters.' : 'No office users yet.'}
            </p>
          ) : (
            <ul className="max-h-[70vh] divide-y divide-border overflow-auto">
              {filteredUsers.map(u => {
                const active = u.id === selectedId
                return (
                  <li key={u.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(u.id)}
                      className={`flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-muted/60 ${active ? 'bg-muted' : ''}`}
                    >
                      <span className="flex items-center gap-2 text-sm font-medium">
                        {displayName(u)}
                        {lockedUntil(u) ? (
                          <span className="rounded bg-destructive/15 px-1.5 py-0.5 text-[10px] font-medium text-destructive" data-testid="office-user-locked">
                            Locked
                          </span>
                        ) : null}
                        {u.invitePending ? (
                          <span className="rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-medium text-foreground" data-testid="office-user-invite-pending">
                            Waiting for password
                          </span>
                        ) : null}
                        {u.accessGap ? (
                          <span
                            className="rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium text-destructive"
                            data-testid="office-user-no-access"
                          >
                            {OFFICE_USER_ACCESS_GAP_LABEL[u.accessGap]}
                          </span>
                        ) : null}
                      </span>
                      <span className="text-xs text-muted-foreground">{u.email}</span>
                      <span className="text-xs text-muted-foreground">
                        {u.roles.map(r => r.name).join(', ') || 'No roles'}
                        {' · '}
                        <span className="capitalize">{u.scopeType}</span>
                      </span>
                      <BranchChips user={u} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
          {!selected ? (
            <p className="text-sm text-muted-foreground">
              {canCreate
                ? 'Choose a user from the list, or add a new office user.'
                : 'Choose a user from the list.'}
            </p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold">{displayName(selected)}</h2>
                  <p className="truncate text-xs text-muted-foreground">{selected.email}</p>
                  {selected.invitePending ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      We’ve emailed them a link to choose a password. They haven’t used it yet.
                    </p>
                  ) : null}
                  {selected.accessGap ? (
                    <p className="mt-1 text-xs text-destructive" role="status">
                      {selected.accessGap === 'NO_ROLE'
                        ? 'They can sign in but not open anything. Choose at least one role below.'
                        : 'They can sign in but not see any records. Choose at least one branch below.'}
                    </p>
                  ) : null}
                </div>
                {canCreate ? (
                  <div className="flex shrink-0 flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    leftIcon={<Mail className="h-3.5 w-3.5" />}
                    disabled={sendLink.isPending || !selected.isActive}
                    onClick={() => sendLink.mutate({ id: selected.id, email: selected.email, invitePending: selected.invitePending, name: displayName(selected) })}
                    data-testid="office-user-send-link"
                  >
                    {selected.invitePending ? 'Send the link again' : 'Email a password reset link'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    leftIcon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={() => setEditOpen(true)}
                    data-testid="office-user-edit"
                  >
                    Edit details
                  </Button>
                  </div>
                ) : null}
              </div>
              {canCreate && selected.id !== myId ? <SignInHelp key={selected.id + '-sign-in'} user={selected} /> : null}
              <EditOfficeUserDialog
                key={selected.id}
                user={selected}
                open={editOpen}
                onClose={() => setEditOpen(false)}
              />

              <fieldset disabled={!canManage || setRoles.isPending} className="space-y-2">
                <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Roles: what they can do
                </legend>
                <p className="text-xs text-muted-foreground">
                  If this person also has a staff record with the same email, saving the CareFlow access level
                  on that record updates these roles. Admin roles are never given that way: give them here.
                  {oneRole ? ' Your organisation allows one role per person, so choosing another replaces it.' : ''}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(canManage ? assignableRoles : draftRoles).map(role => (
                    <label key={role} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={draftRoles.includes(role)}
                        onChange={() => toggleRole(role)}
                        className="h-4 w-4 rounded border-input"
                      />
                      {role}
                    </label>
                  ))}
                </div>
                {canManage ? (
                  <Button
                    type="button"
                    size="sm"
                    className="mt-2"
                    disabled={setRoles.isPending}
                    onClick={() => saveRoles(selected.id, draftRoles)}
                  >
                    Save roles
                  </Button>
                ) : null}
              </fieldset>

              <fieldset disabled={!canManage || setLocations.isPending} className="space-y-2">
                <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Branches: whose records they can see
                </legend>
                <p className="text-xs text-muted-foreground">
                  {actorBranchScoped
                    ? 'You can only assign branches in your scope. At least one branch is required.'
                    : needsBranches
                      ? 'Required for branch-scoped roles. Save replaces the full branch list — uncheck any branch you do not want.'
                      : 'Leave empty for all branches (company-wide roles only). Save replaces the full list. Super Admin / Admin / Master Allocator stay company-wide.'}
                </p>
                {locationsQuery.isLoading ? (
                  <p className="text-sm text-muted-foreground">Loading locations…</p>
                ) : locationOptions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No locations found.</p>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={setLocations.isPending || allBranchesSelected}
                        onClick={() => setDraftLocationIds(locationOptions.map(l => l.id))}
                      >
                        Select all branches
                      </Button>
                      {draftLocationIds.length > 0 && !actorBranchScoped ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={setLocations.isPending}
                          onClick={() => setDraftLocationIds([])}
                        >
                          Clear selection
                        </Button>
                      ) : null}
                    </div>
                    <div className="max-h-56 space-y-2 overflow-auto rounded-md border border-border p-3">
                      {locationOptions.map(loc => (
                        <label key={loc.id} className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={draftLocationIds.includes(loc.id)}
                            onChange={() => toggleLocation(loc.id)}
                            className="h-4 w-4 rounded border-input"
                          />
                          {loc.label}
                        </label>
                      ))}
                    </div>
                  </>
                )}
                {draftLocationIds.length > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Selected ({draftLocationIds.length}/{locationOptions.length}):{' '}
                    {locationOptions
                      .filter(l => draftLocationIds.includes(l.id))
                      .map(l => l.label)
                      .join(', ')}
                  </p>
                ) : null}
                {canManage ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      className="mt-2"
                      disabled={setLocations.isPending}
                      onClick={() => saveBranches(selected.id, draftLocationIds)}
                    >
                      Save branches
                    </Button>
                  </div>
                ) : null}
              </fieldset>
            </>
          )}
        </div>
      </div>

      <Dialog
        open={createOpen}
        onOpenChange={open => {
          if (!createUser.isPending) setCreateOpen(open)
        }}
      >
        <DialogContent size="lg">
          <form
            onSubmit={e => void submitCreate(e)}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <DialogHeader>
              <DialogTitle>Add office user</DialogTitle>
            </DialogHeader>
            <DialogBody className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="ua-email" className="text-sm font-medium">
                    Email
                  </label>
                  <Input
                    id="ua-email"
                    type="email"
                    autoComplete="off"
                    required
                    value={createForm.email}
                    onChange={e => setCreateForm(f => ({ ...f, email: e.target.value }))}
                    placeholder="user@company.local"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ua-first" className="text-sm font-medium">
                    First name
                  </label>
                  <Input
                    id="ua-first"
                    value={createForm.firstName}
                    onChange={e => setCreateForm(f => ({ ...f, firstName: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ua-last" className="text-sm font-medium">
                    Last name
                  </label>
                  <Input
                    id="ua-last"
                    value={createForm.lastName}
                    onChange={e => setCreateForm(f => ({ ...f, lastName: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ua-username" className="text-sm font-medium">
                    Username
                  </label>
                  <Input
                    id="ua-username"
                    autoComplete="off"
                    value={createForm.username}
                    onChange={e => setCreateForm(f => ({ ...f, username: e.target.value }))}
                    placeholder="Optional"
                  />
                </div>
              </div>
              <div className="space-y-2 rounded-md bg-muted/50 px-3 py-2" data-testid="office-user-invite-note">
                <p className="text-xs text-muted-foreground">
                  We’ll email them once their roles and branches are saved. A link to choose their own password works for 72 hours.
                </p>
                <PasswordChoiceForm
                  key={createOpen ? 'open' : 'closed'}
                  name={createForm.firstName}
                  idPrefix="office-user"
                  onChange={setCreateChoice}
                />
              </div>

              {canManage ? (
                <>
                  <fieldset className="space-y-2">
                    <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Roles: what they can do
                    </legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {assignableRoles.map(role => (
                        <label key={role} className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={createForm.roleNames.includes(role)}
                            onChange={() =>
                              setCreateForm(f => ({
                                ...f,
                                roleNames: withRole(f.roleNames, role),
                              }))
                            }
                            className="h-4 w-4 rounded border-input"
                          />
                          {role}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="space-y-2">
                    <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Branches: whose records they can see
                    </legend>
                    <p className="text-xs text-muted-foreground">
                      {createNeedsBranches
                        ? 'This role works by branch: choose at least one, or they won’t see any records.'
                        : 'Leave empty for company-wide access when using Admin / Master Allocator.'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={allCreateBranchesSelected}
                        onClick={() =>
                          setCreateForm(f => ({
                            ...f,
                            locationIds: locationOptions.map(l => l.id),
                          }))
                        }
                      >
                        Select all branches
                      </Button>
                      {createForm.locationIds.length > 0 && !actorBranchScoped ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setCreateForm(f => ({ ...f, locationIds: [] }))}
                        >
                          Clear selection
                        </Button>
                      ) : null}
                    </div>
                    <div className="max-h-40 space-y-2 overflow-auto rounded-md border border-border p-3">
                      {locationOptions.map(loc => (
                        <label key={loc.id} className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={createForm.locationIds.includes(loc.id)}
                            onChange={() =>
                              setCreateForm(f => ({
                                ...f,
                                locationIds: f.locationIds.includes(loc.id)
                                  ? f.locationIds.filter(x => x !== loc.id)
                                  : [...f.locationIds, loc.id],
                              }))
                            }
                            className="h-4 w-4 rounded border-input"
                          />
                          {loc.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">
                  You can’t give roles, so they won’t be able to open anything until someone who manages roles gives them one.
                </p>
              )}

              {createError ? (
                <p className="text-sm text-destructive" role="alert">
                  {createError}
                </p>
              ) : null}
            </DialogBody>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                disabled={createUser.isPending}
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createUser.isPending}>
                {createUser.isPending ? 'Adding…' : 'Add and email them'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(noAccessAsk)} onOpenChange={open => !open && setNoAccessAsk(null)}>
        <DialogContent size="sm" data-testid="office-user-no-access-ask">
          <DialogHeader>
            <DialogTitle>This person would have no access</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <p className="text-sm">{noAccessAsk?.question}</p>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setNoAccessAsk(null)}>
              Go back
            </Button>
            <Button
              type="button"
              onClick={() => {
                noAccessAsk?.saveAnyway()
                setNoAccessAsk(null)
              }}
            >
              Save anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Admin edit of an office user: name, sign-in email and (optionally) a new password the office gives them. */
function EditOfficeUserDialog({
  user,
  open,
  onClose,
}: {
  user: OfficeUserRow
  open: boolean
  onClose: () => void
}) {
  const update = useUpdateOfficeUser()
  const [firstName, setFirstName] = React.useState(user.firstName ?? '')
  const [lastName, setLastName] = React.useState(user.lastName ?? '')
  const [email, setEmail] = React.useState(user.email)
  const [setPassword, setSetPassword] = React.useState(false)
  const [passwordChoice, setPasswordChoice] = React.useState<PasswordChoice | null>(null)

  React.useEffect(() => {
    if (!open) return
    setFirstName(user.firstName ?? '')
    setLastName(user.lastName ?? '')
    setEmail(user.email)
    setSetPassword(false)
  }, [open, user])

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const canSave = emailValid && !update.isPending && (!setPassword || Boolean(passwordChoice))

  const save = () => {
    update.mutate(
      {
        userId: user.id,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        ...(email.trim() !== user.email ? { email: email.trim() } : {}),
        ...(setPassword && passwordChoice?.mode === 'password' ? { password: passwordChoice.password } : {}),
      },
      { onSuccess: onClose },
    )
  }

  return (
    <Dialog open={open} onOpenChange={o => (o ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit office user</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">First name</span>
              <Input value={firstName} onChange={e => setFirstName(e.target.value)} maxLength={100} />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Last name</span>
              <Input value={lastName} onChange={e => setLastName(e.target.value)} maxLength={100} />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Email (used to sign in)</span>
            <Input type="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={254} />
            {!emailValid ? <span className="text-xs text-destructive">Enter a valid email.</span> : null}
          </label>
          <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
            <label className="flex items-center gap-2 text-xs font-medium text-foreground">
              <input type="checkbox" checked={setPassword} onChange={e => setSetPassword(e.target.checked)} data-testid="office-user-edit-set-password" />
              Set a new password now
            </label>
            {setPassword ? (
              <PasswordChoiceForm name={user.firstName ?? undefined} idPrefix="office-user-edit" allowLink={false} onChange={setPasswordChoice} />
            ) : (
              <p className="text-xs text-muted-foreground">
                Or close this and use “Email a password reset link”, so they choose a new one themselves.
              </p>
            )}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={!canSave} onClick={save}>
            {update.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
