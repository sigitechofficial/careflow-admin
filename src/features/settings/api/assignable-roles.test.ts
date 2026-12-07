import { describe, expect, it } from 'vitest'
import { assignableRolesForActor } from '@/features/settings/api/users-access.api'
import { backendRolesToRoleId } from '@/features/auth/store'

const role = (name: string, systemKey: string | null, permissions: string[] = []) => ({
  name,
  isActive: true,
  systemKey,
  permissions: permissions.map(key => ({ key })),
})

const ROLES = [
  role('Super Admin', 'SUPER_ADMIN', ['roles.manage']),
  role('Admin', 'ADMIN', ['roles.manage']),
  role('Master Staff Allocation', 'MASTER_STAFF_ALLOCATION'),
  role('Branch Admin', 'BRANCH_ADMIN', ['roles.manage']),
  role('Manager', 'MANAGER', ['crm.manage']),
  role('Ops Lead', null, ['crm.manage']),
  role('Viewer', null, ['service_users.read']),
  role('Carer/Domestic', 'CARER_DOMESTIC'),
]

describe('QA-V4-001: roles offered on Office users follow the API rule (by key and permissions)', () => {
  it('a Branch Admin is never offered Admin, Super Admin, Master Staff Allocation or a custom role above its permissions', () => {
    const offered = assignableRolesForActor(
      { roleKeys: ['BRANCH_ADMIN'], permissions: ['roles.manage', 'service_users.read'], isSuperAdmin: false },
      ROLES,
    )
    // built-in roles below it by rank are offered whatever permissions they carry; custom ones by permissions
    expect(offered).toEqual(['Branch Admin', 'Manager', 'Viewer'])
  })

  it('a Super Admin is offered every office role (never the carer or reviewer roles)', () => {
    const offered = assignableRolesForActor({ roleKeys: ['SUPER_ADMIN'], permissions: [], isSuperAdmin: true }, ROLES)
    expect(offered).toContain('Admin')
    expect(offered).toContain('Super Admin')
    expect(offered).not.toContain('Carer/Domestic')
  })

  it('a role merely NAMED "Admin" gives no Admin powers in the UI either', () => {
    expect(backendRolesToRoleId(['Admin'], 'user', [])).toBe('staff')
    expect(backendRolesToRoleId(['Super Admin'], 'user', [])).toBe('staff')
    expect(backendRolesToRoleId(['Whatever'], 'user', ['SUPER_ADMIN'])).toBe('super_admin')
    expect(backendRolesToRoleId(['Independent reviewer'], 'user', ['INDEPENDENT_REVIEWER'])).toBe('independent_reviewer')
  })
})
