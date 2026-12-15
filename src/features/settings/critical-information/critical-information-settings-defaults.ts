import type { OrganisationCriticalInformationSettings } from '@/features/settings/types'

export const DEFAULT_CRITICAL_INFORMATION_SETTINGS: OrganisationCriticalInformationSettings =
  {
    generateActions: true,
    memorableAnswerRequired: false,
    lockdownWebAccess: false,
    lockdownCareAppAccess: false,
    lockdownWebRoles: ['SUPER_ADMIN', 'ADMIN'],
  }

/** Built-in roles, by key, for Roles that can sign in during a lockdown (custom roles can be renamed or deleted). */
export const LOCKDOWN_ROLE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'SUPER_ADMIN', label: 'Super Admin' },
  { value: 'ADMIN', label: 'Admin' },
  { value: 'BRANCH_ADMIN', label: 'Branch Admin' },
  { value: 'REGISTERED_MANAGER', label: 'Registered Manager' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'MASTER_STAFF_ALLOCATION', label: 'Master Staff Allocation' },
  { value: 'STAFF_ALLOCATION', label: 'Staff Allocation' },
  { value: 'CARE_COORDINATOR', label: 'Care Coordinator' },
  { value: 'HR', label: 'HR' },
  { value: 'PRIVACY_OFFICER', label: 'Privacy Officer' },
  { value: 'PAYROLL_APPROVER', label: 'Payroll Approver' },
  { value: 'ACCOUNTANT', label: 'Accountant' },
  { value: 'SENIOR_CARER_NURSE', label: 'Senior Carer/Nurse' },
  { value: 'CARER_DOMESTIC', label: 'Carer/Domestic' },
  { value: 'CQC_INSPECTOR', label: 'CQC Inspector' },
  { value: 'INDEPENDENT_REVIEWER', label: 'Independent reviewer' },
]

/** Names of the chosen lockdown roles, for the card's labels. */
export function lockdownRoleNames(keys: readonly string[] | undefined): string {
  const names = (keys ?? []).map(k => LOCKDOWN_ROLE_OPTIONS.find(o => o.value === k)?.label ?? k)
  if (!names.length) return 'nobody'
  return names.length === 1 ? (names[0] ?? 'nobody') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export const CRITICAL_INFORMATION_TOOLTIPS = {
  generateActions:
    'When enabled, the system automatically generates scheduled actions from care plans and configured templates.',
  memorableAnswerRequired:
    'When enabled, users must set and verify a memorable answer for additional account security.',
  lockdownWebAccess:
    'Yes: only the roles chosen in Roles that can sign in during a lockdown can sign in to the website; everyone else is signed out at once and cannot sign in until it is switched off.',
  lockdownWebRoles:
    'Who can still sign in to the website during a website lockdown, so they can deal with the emergency and switch it off. At least one active person must hold one of these roles. Changing it while the lockdown is on signs out anyone no longer covered.',
  lockdownCareAppAccess:
    'Yes: nobody can sign in to the Care app; every phone is signed out at once and cannot sign in until it is switched off.',
} as const

/** SET-2: what the Emergency lockdown card says (the switches take effect when saved, and every switch is audited). */
export const EMERGENCY_LOCKDOWN_DESCRIPTION =
  'Use in an emergency, for example a suspected account compromise. Switching on takes effect when you save: the people it covers are signed out at once. The roles chosen below can still sign in to the website, so they can switch it off. Every change is recorded in the audit log.';

export function criticalInformationSettingsToPayload(
  s: OrganisationCriticalInformationSettings,
) {
  return {
    criticalGenerateActions: s.generateActions,
    criticalMemorableAnswerRequired: s.memorableAnswerRequired,
    criticalLockdownWebAccess: s.lockdownWebAccess,
    criticalLockdownCareAppAccess: s.lockdownCareAppAccess,
    ...(s.lockdownWebRoles ? { criticalLockdownWebRoles: s.lockdownWebRoles } : {}),
  }
}
