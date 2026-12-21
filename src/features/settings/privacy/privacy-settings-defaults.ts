import type { OrganisationPrivacySettings } from '@/features/settings/types'

export const PRIVACY_SENSITIVE_VIEWER_ROLE_OPTIONS = [
  { value: 'carer_domestic', label: 'Carer/Domestic' },
  { value: 'senior_carer_nurse', label: 'Senior Carer/Nurse' },
  { value: 'staff_allocation', label: 'Staff Allocation' },
] as const

export const DEFAULT_PRIVACY_SETTINGS: OrganisationPrivacySettings = {
  nonActiveReviewEnabled: false,
  nonActiveServiceUserDays: 60,
  notifyInternalMessage: true,
  notifyEmail: false,
  sensitiveViewerRoles: ['carer_domestic'],
}

export const PRIVACY_TOOLTIPS = {
  nonActiveServiceUserDays:
    'When someone has been Discharged, Deceased or Inactive for this many days, their record is marked "Record to review" and the Privacy Officer is told once. Nothing is hidden or deleted.',
  notifyInternalMessage: 'A message in the bell that names the people.',
  notifyEmail: 'An email with how many records and a link. It never names anyone.',
  sensitiveViewerRoles:
    'Select which roles can view information flagged as sensitive on service user records.',
} as const

export function privacySettingsToPayload(s: OrganisationPrivacySettings) {
  return {
    privacyNonActiveReviewEnabled: s.nonActiveReviewEnabled,
    privacyNonActiveServiceUserDays: clampDays(s.nonActiveServiceUserDays),
    privacyNotifyInternalMessage: s.notifyInternalMessage,
    privacyNotifyEmail: s.notifyEmail,
    privacySensitiveViewerRoles: s.sensitiveViewerRoles,
  }
}

export function clampDays(days: number): number {
  return Math.min(3650, Math.max(1, Math.round(days) || 60))
}
