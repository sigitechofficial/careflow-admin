import type { OrganisationCriticalInformationSettings } from '@/features/settings/types'

export const DEFAULT_CRITICAL_INFORMATION_SETTINGS: OrganisationCriticalInformationSettings =
  {
    generateActions: true,
    memorableAnswerRequired: false,
    lockdownWebAccess: false,
    lockdownCareAppAccess: false,
  }

export const CRITICAL_INFORMATION_TOOLTIPS = {
  generateActions:
    'When enabled, the system automatically generates scheduled actions from care plans and configured templates.',
  memorableAnswerRequired:
    'When enabled, users must set and verify a memorable answer for additional account security.',
  lockdownWebAccess:
    'Yes: only Super Admins and Admins can sign in to the website; everyone else is signed out at once and cannot sign in until it is switched off.',
  lockdownCareAppAccess:
    'Yes: nobody can sign in to the Care app; every phone is signed out at once and cannot sign in until it is switched off.',
} as const

/** SET-2: what the Emergency lockdown card says (the switches take effect when saved, and every switch is audited). */
export const EMERGENCY_LOCKDOWN_DESCRIPTION =
  'Use in an emergency, for example a suspected account compromise. Switching on takes effect when you save: the people it covers are signed out at once. Super Admins and Admins can always sign in to the website, so they can switch it off. Every change is recorded in the audit log.';

export function criticalInformationSettingsToPayload(
  s: OrganisationCriticalInformationSettings,
) {
  return {
    criticalGenerateActions: s.generateActions,
    criticalMemorableAnswerRequired: s.memorableAnswerRequired,
    criticalLockdownWebAccess: s.lockdownWebAccess,
    criticalLockdownCareAppAccess: s.lockdownCareAppAccess,
  }
}
