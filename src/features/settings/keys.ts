import type { LookupResource } from '@/features/settings/types'

export const settingsKeys = {
  all: () => ['settings'] as const,

  general: () => [...settingsKeys.all(), 'general'] as const,

  carePoliciesAll: () => [...settingsKeys.all(), 'care-policies'] as const,
  carePolicies: (level: string, scopeId: string | null) =>
    [...settingsKeys.all(), 'care-policies', level, scopeId] as const,

  companyProfile: () => [...settingsKeys.all(), 'company', 'profile'] as const,

  companyBranding: () => [...settingsKeys.all(), 'company', 'branding'] as const,

  lookups: (resource: LookupResource) => [...settingsKeys.all(), 'lookups', resource] as const,

  complianceTypes: (params?: { search?: string; page?: number }) =>
    [...settingsKeys.all(), 'compliance-types', params ?? {}] as const,

  complianceRequirements: (params?: { limit?: number }) =>
    [...settingsKeys.all(), 'compliance-requirements', params ?? {}] as const,

  serviceUserCareTypes: () => [...settingsKeys.all(), 'service-user-care-types'] as const,

  serviceUserFundingTypes: () =>
    [...settingsKeys.all(), 'service-user-funding-types'] as const,

  serviceUserEthnicities: () =>
    [...settingsKeys.all(), 'service-user-ethnicities'] as const,

  serviceUserLanguages: () => [...settingsKeys.all(), 'service-user-languages'] as const,
  serviceUserGenders: () => [...settingsKeys.all(), 'service-user-genders'] as const,
  serviceUserSexes: () => [...settingsKeys.all(), 'service-user-sexes'] as const,
  serviceUserSexualOrientations: () => [...settingsKeys.all(), 'service-user-sexual-orientations'] as const,

  bodyMapRecordTypes: () => [...settingsKeys.all(), 'body-map-record-types'] as const,

  welfareOutcomes: () => [...settingsKeys.all(), 'welfare-outcomes'] as const,

  emergencyProtocols: () => [...settingsKeys.all(), 'emergency-protocols'] as const,

  clockInArrivalReasons: () => [...settingsKeys.all(), 'clock-in-arrival-reasons'] as const,

  manualAuthorisationReasons: () =>
    [...settingsKeys.all(), 'manual-authorisation-reasons'] as const,

  leftAreaAllowReasons: () => [...settingsKeys.all(), 'left-area-allow-reasons'] as const,

  clockOutEndReasons: () => [...settingsKeys.all(), 'clock-out-end-reasons'] as const,

  visitOutcomes: () => [...settingsKeys.all(), 'visit-outcomes'] as const,

  allergyCatalog: () => [...settingsKeys.all(), 'allergy-catalog'] as const,

  medicalConditionCatalog: () => [...settingsKeys.all(), 'medical-condition-catalog'] as const,

  taskCatalogue: () => [...settingsKeys.all(), 'task-catalogue'] as const,

  vitalAcceptedRanges: () => [...settingsKeys.all(), 'vital-accepted-ranges'] as const,

  locationTree: () => [...settingsKeys.all(), 'location-management', 'tree'] as const,

  locationActiveUsers: () => [...settingsKeys.all(), 'location-management', 'active-users'] as const,

  serviceUserLocations: (locationId?: string | null) =>
    [...settingsKeys.all(), 'location-management', 'service-users', locationId ?? 'all'] as const,

  employeeLocations: (locationId?: string | null) =>
    [...settingsKeys.all(), 'location-management', 'employees', locationId ?? 'all'] as const,

  officeUsers: () => [...settingsKeys.all(), 'office-users'] as const,

  identityRoles: () => [...settingsKeys.all(), 'identity-roles'] as const,

  permissionsCatalog: () => [...settingsKeys.all(), 'permissions-catalog'] as const,
  roleResponsibilities: () => [...settingsKeys.all(), 'role-responsibilities'] as const,
  financialAuthority: () => [...settingsKeys.all(), 'role-responsibilities', 'financial-authority'] as const,
} as const
