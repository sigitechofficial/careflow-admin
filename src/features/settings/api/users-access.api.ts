import { ApiError, apiJson, type ApiEnvelope } from '@/shared/api/api-client'

export type OfficeUserRole = { id: string; name: string }
export type OfficeUserLocation = { id: string; name: string }

/**
 * U-4: every role to filter by, with how many users hold it, so "who is Registered Manager?" can be answered
 * even when nobody is. Roles still held but since switched off stay in the list.
 */
export function officeUserRoleFilterOptions(
  users: Array<Pick<OfficeUserRow, 'roles'>>,
  roles: Array<{ name: string; isActive: boolean }>,
): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>(roles.filter(r => r.isActive).map(r => [r.name, 0]))
  for (const u of users) for (const r of u.roles) counts.set(r.name, (counts.get(r.name) ?? 0) + 1)
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name))
}

export type OfficeUserAccessGap = 'NO_ROLE' | 'NO_BRANCH'

/** What the list says about someone who can sign in but sees nothing. */
export const OFFICE_USER_ACCESS_GAP_LABEL: Record<OfficeUserAccessGap, string> = {
  NO_ROLE: 'No access: no role',
  NO_BRANCH: 'No access: no branch',
}

/** The question to ask when the server wants the save confirmed (care policy "Office users with no access"). */
export function officeUserNoAccessQuestion(e: unknown): string | null {
  if (!(e instanceof ApiError) || e.status !== 409) return null
  const body = e.body as { code?: string; canConfirm?: boolean; message?: string } | undefined
  return body?.code === 'OFFICE_USER_NO_ACCESS' && body.canConfirm ? (body.message ?? e.message) : null
}

export type OfficeUserRow = {
  id: string
  email: string
  username: string | null
  firstName: string | null
  lastName: string | null
  isActive: boolean
  createdAt: string
  /** Invited, and has not chosen a password yet. */
  invitePending?: boolean
  /** U-2: can sign in but sees nothing (no role, or no branch for a role that works by branch). */
  accessGap?: OfficeUserAccessGap | null
  /** SEC-1: locked after too many failed sign-ins: when it unlocks by itself. */
  signInLock?: { lockedUntil: string; failedCount: number } | null
  /** SEC-1: when they set up an authenticator app for two-step sign-in. */
  authenticatorSetUpAt?: string | null
  roles: OfficeUserRole[]
  locations: OfficeUserLocation[]
  scopeType: 'platform' | 'company' | 'branch'
}

export async function fetchOfficeUsers(signal?: AbortSignal): Promise<OfficeUserRow[]> {
  const res = await apiJson<{ data: OfficeUserRow[] }>('/users', { method: 'GET', signal })
  return res.data ?? []
}

/** A new office user: no password, they choose it from the welcome email ({@link sendOfficeUserInvite}). */
export type CreateOfficeUserInput = {
  email: string
  /** Set by the office now (they give it to the person); without it the person chooses their own from the email. */
  password?: string
  username?: string
  firstName?: string
  lastName?: string
  /** Given in the same request, so nobody is left with an account and no access. */
  roleNames?: string[]
  locationIds?: string[]
  /** The office was told the person would have no access, and wants to add them anyway. */
  confirmNoAccess?: boolean
}

export async function createOfficeUser(
  input: CreateOfficeUserInput,
): Promise<{ id: string }> {
  const res = await apiJson<ApiEnvelope<{ id: string }>>('/users', {
    method: 'POST',
    body: JSON.stringify({
      email: input.email.trim(),
      ...(input.password ? { password: input.password } : {}),
      username: input.username?.trim() || undefined,
      firstName: input.firstName?.trim() || undefined,
      lastName: input.lastName?.trim() || undefined,
      roleNames: input.roleNames ?? [],
      ...(input.locationIds?.length ? { locationIds: input.locationIds } : {}),
      ...(input.confirmNoAccess ? { confirmNoAccess: true } : {}),
    }),
  })
  if (!res.data?.id) throw new Error('User created but no id returned')
  return res.data
}

/** Email the welcome (website login) with a link to choose their password. Returns the message to show. */
export async function sendOfficeUserInvite(userId: string, opts: { passwordGiven?: boolean } = {}): Promise<string> {
  const res = await apiJson<ApiEnvelope<{ emailed: string }>>(`/users/${userId}/send-invite`, {
    method: 'POST',
    body: JSON.stringify({ passwordGiven: Boolean(opts.passwordGiven) }),
  })
  return res.message
}

/** SEC-1: takes the lock off someone else's account. Returns the message to show. */
export async function unlockOfficeUser(userId: string): Promise<string> {
  return (await apiJson<ApiEnvelope<unknown>>(`/users/${userId}/unlock`, { method: 'POST' })).message
}

/** SEC-1: someone else lost their phone: removes their authenticator app, recovery codes and trusted devices. */
export async function resetOfficeUserTwoStep(userId: string): Promise<string> {
  return (await apiJson<ApiEnvelope<unknown>>(`/users/${userId}/two-step/reset`, { method: 'POST' })).message
}

export async function setOfficeUserRoles(
  userId: string,
  roleNames: string[],
  confirmNoAccess = false,
): Promise<{ requiresBranchAssignment?: boolean }> {
  const res = await apiJson<ApiEnvelope<{ requiresBranchAssignment?: boolean }>>(
    `/users/${userId}/roles`,
    { method: 'PUT', body: JSON.stringify({ roleNames, ...(confirmNoAccess ? { confirmNoAccess } : {}) }) },
  )
  return res.data ?? {}
}

export type UpdateOfficeUserInput = {
  firstName?: string
  lastName?: string
  email?: string
  /** New password set by the office (also their Care app password when linked); signs them out everywhere. */
  password?: string
}

export async function updateOfficeUser(userId: string, input: UpdateOfficeUserInput): Promise<void> {
  await apiJson(`/users/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export async function setOfficeUserLocations(
  userId: string,
  locationIds: string[],
  confirmNoAccess = false,
): Promise<void> {
  await apiJson(`/users/${userId}/locations`, {
    method: 'PUT',
    body: JSON.stringify({ locationIds, ...(confirmNoAccess ? { confirmNoAccess } : {}) }),
  })
}

/**
 * Roles never offered on Office users. Carer roles come from the RBAC level on the Employment tab;
 * an Independent reviewer account is made only by "Add a reviewer" on a survey.
 */
export const NON_OFFICE_ROLE_KEYS = new Set(['SENIOR_CARER_NURSE', 'CARER_DOMESTIC', 'INDEPENDENT_REVIEWER'])

export const NON_OFFICE_ROLE_NAMES = new Set([
  'Senior Carer/Nurse',
  'Carer/Domestic',
  'Independent reviewer',
])

export const COMPANY_WIDE_ROLE_NAMES = new Set([
  'Super Admin',
  'Admin',
  'Master Staff Allocation',
])

/**
 * Any role other than the company-wide ones needs a branch: the backend gives such a user with no
 * branch no access at all (it never falls back to all branches). Covers roles added later too.
 */
export function rolesNeedBranches(roleNames: string[]): boolean {
  return roleNames.length > 0 && !roleNames.some(r => COMPANY_WIDE_ROLE_NAMES.has(r))
}

/** Must stay aligned with backend `ROLE_PRIVILEGE_RANK`. */
export const ROLE_PRIVILEGE_RANK: Record<string, number> = {
  'Super Admin': 100,
  Admin: 80,
  'Master Staff Allocation': 60,
  'Branch Admin': 50,
  Manager: 40,
  'Care Coordinator': 30,
  HR: 30,
  'Staff Allocation': 20,
}

export function maxRolePrivilege(roles: string[]): number {
  let max = 0
  for (const role of roles) {
    const rank = ROLE_PRIVILEGE_RANK[role] ?? 10
    if (rank > max) max = rank
  }
  return max
}

/** Rank of each built-in role by system key (mirrors the API's SYSTEM_ROLE_RANK). */
export const SYSTEM_ROLE_RANK: Record<string, number> = {
  SUPER_ADMIN: 100,
  ADMIN: 80,
  MASTER_STAFF_ALLOCATION: 60,
  BRANCH_ADMIN: 50,
  REGISTERED_MANAGER: 45,
  MANAGER: 40,
  CARE_COORDINATOR: 30,
  HR: 30,
  STAFF_ALLOCATION: 20,
}

const COMPANY_WIDE_ROLE_KEYS = new Set(['SUPER_ADMIN', 'ADMIN', 'MASTER_STAFF_ALLOCATION'])

function keyRank(keys: Array<string | null | undefined>): number {
  let max = 0
  for (const k of keys) if (k) max = Math.max(max, SYSTEM_ROLE_RANK[k] ?? 10)
  return max
}

export type AssignableRoleActor = { roleKeys?: string[]; permissions: string[]; isSuperAdmin: boolean }

/**
 * Roles the actor may give (QA-V4-001, same rule as the API, which decides): only a Super Admin gives
 * Super Admin, Admin or Master Staff Allocation; a built-in role's rank is never above the actor's; a
 * custom role never carries a permission the actor does not hold. Roles are recognised by system key,
 * never by name. Highest rank first, then by name.
 */
export function assignableRolesForActor(
  actor: AssignableRoleActor,
  roles: Array<{ name: string; isActive: boolean; systemKey?: string | null; permissions?: Array<{ key: string }> }>,
): string[] {
  const actorRank = keyRank(actor.roleKeys ?? [])
  const held = new Set(actor.permissions)
  const rankOf = (r: { systemKey?: string | null }) => keyRank([r.systemKey])
  return roles
    .filter(r => r.isActive && !NON_OFFICE_ROLE_KEYS.has(r.systemKey ?? '') && !NON_OFFICE_ROLE_NAMES.has(r.name))
    .filter(r => {
      if (actor.isSuperAdmin) return true
      if (r.systemKey && COMPANY_WIDE_ROLE_KEYS.has(r.systemKey)) return false
      if (r.systemKey) return rankOf(r) <= actorRank
      // A custom role has no rank: it is judged by its permissions (own notifications and *.me aside).
      return (r.permissions ?? []).every(p => held.has(p.key) || p.key.startsWith('notifications.') || p.key.endsWith('.me'))
    })
    .sort((a, b) => rankOf(b) - rankOf(a) || a.name.localeCompare(b.name))
    .map(r => r.name)
}
