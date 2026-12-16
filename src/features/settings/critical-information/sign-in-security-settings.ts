import type { OrganisationSignInSecuritySettings } from '@/features/settings/types'

export function signInSecuritySettingsToPayload(s: OrganisationSignInSecuritySettings) {
  return {
    signInLockEnabled: s.lockEnabled,
    signInLockAfterAttempts: s.lockAfterAttempts,
    signInLockMinutes: s.lockMinutes,
    signInLockEmailPerson: s.lockEmailPerson,
    twoStepMode: s.twoStepMode,
    twoStepEmailCodes: s.twoStepEmailCodes,
    twoStepTrustedDeviceDays: s.twoStepTrustedDeviceDays,
  }
}
