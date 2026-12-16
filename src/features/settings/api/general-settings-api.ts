import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import type { SupervisionSettings } from '@/features/supervision/api'

export type TimeDisplayFormat = 'HH_XX' | 'HH_MM'
export type DateDisplayFormat = 'DD_MM_YYYY' | 'MM_DD_YYYY' | 'YYYY_MM_DD'
export type DefaultCarerStatus = 'ACTIVE' | 'INACTIVE'
export type HolidayUnit = 'HOURS' | 'DAYS'
export type SalaryCalculationBasis = 'MONTHLY' | 'WEEKLY'
/** COMBINED = charge sum of carer hours; FIXED = charge visit window once. */
export type MultiCarerFunderChargeMode = 'COMBINED' | 'FIXED'
export type ComplianceRequiredBy = 'ROLE_WORK_AREA' | 'CITIZENSHIP'
export type ComplianceApprovalType = 'MANAGER_APPROVAL' | 'HR_APPROVAL'
export type ComplianceAllocationMode = 'WARN' | 'BLOCK'
export type ComplianceBlockStatus =
  | 'MISSING'
  | 'EXPIRED'
  | 'REJECTED'
  | 'EXPIRING_SOON'
  | 'PENDING_REVIEW'
  | 'REQUIRED'
export type WellbeingRegularity = 'DAILY' | 'WEEKLY' | 'MONTHLY'
export type ActionsDefaultView = 'TASK_LIST' | 'ACTIONS_LIST'
export type AllocateEmployeeBy = 'FLOOR' | 'WARD' | 'ZONE' | 'UNIT'

export type DomJobCancellationRule = {
  id: string
  hoursFrom: number
  hoursTo: number
  chargeServiceUserPercent: number
  payEmployeePercent: number
}

export type DomCareShiftDefinition = {
  id: string
  name: string
  fromTime: string
  toTime: string
  colorHex: string
  endsNextDay: boolean
  sortOrder: number
}

export type DomAllocationRuleBehavior =
  | 'DONT_ALLOW'
  | 'ALWAYS_ALLOW'
  | 'REQUEST_CONFIRMATION'
  | 'MANAGER_APPROVAL'

/** Above a carer's maximum weekly hours (Employment; blank = 60h): never, or as the approval setting says. */
export type WeeklyHoursOverMax = 'NO' | 'YES'

export type DomWeeklyHoursRuleOptions = {
  /** Above the carer's maximum weekly hours (default NO). */
  allowOverMax: WeeklyHoursOverMax
  /** Called-off visits count in the carer's weekly hours (default true). */
  countCalledOff: boolean
  /** Changing contracted weekly hours needs manager approval (default true). */
  contractedChangeNeedsApproval: boolean
  /** Adding extra weekly hours needs manager approval (default false). */
  extraHoursNeedApproval: boolean
}

export type ServiceUserWeeklyHoursSettings = {
  /** Changing a service user's weekly hours (up or down) waits for a manager. The first value never does. */
  changeNeedsApproval: boolean
  /** New visits over the weekly hours go to Hours approvals (made once approved); No = made with a warning. */
  visitsNeedApproval: boolean
  /** Special visits count towards the service user's weekly hours. */
  specialVisitsCount: boolean
  /** Visits over the weekly hours use the service user's timebank when it covers all the hours over. */
  useTimebank: boolean
  /** Set by the server, always true: over care raises a review for a manager (Workforce › Over care reviews). */
  adjustOverCareNextWeek?: boolean
  /** Set by the server: the first day over care is taken back (weeks from it on). */
  adjustOverCareFrom?: string | null
  /** Set by the server, always true: a finished week's timebank hours are charged on the weekly invoice (no longer a setting). */
  chargeTimebankOnInvoice?: boolean
  /** Set by the server: the first day timebank hours are charged (weeks from it on). */
  chargeTimebankFrom?: string | null
}

export type OptionalAboutMeField = {
  key: string
  label: string
  enabled: boolean
}

export type OptionalFamilyShareVisitInfo = {
  recordedNotes: boolean
  checklists: boolean
  photographs: boolean
  medications: boolean
}

export type PreAssessmentChecklistItem = {
  key: string
  label: string
  selected: boolean
}

export type OrganisationPrivacySettings = {
  nonActiveReviewEnabled: boolean
  nonActiveServiceUserDays: number
  notifyInternalMessage: boolean
  notifyEmail: boolean
  sensitiveViewerRoles: string[]
}

export type OrganisationAppSettings = {
  pinCodeRequired: boolean
  viewPoliciesCareApp: boolean
  viewPoliciesRosterApp: boolean
  bookHolidaysCareApp: boolean
  fingerprintLoginCareApp: boolean
  singleDeviceLoginCareApp: boolean
  /** Care app: with more than one phone allowed, the most at once (0 = no limit). */
  maxDevicesCareApp: number
  /** Office website: one person signed in on more than one browser or device. */
  officeMultipleDeviceLogin: boolean
  /** Office website: with more than one allowed, the most at once (0 = no limit). */
  officeMaxDevices: number
}

export type OrganisationCriticalInformationSettings = {
  generateActions: boolean
  memorableAnswerRequired: boolean
  lockdownWebAccess: boolean
  lockdownCareAppAccess: boolean
  /** Roles that can sign in during a lockdown (built-in role keys). Older APIs leave it out. */
  lockdownWebRoles?: string[]
}

/** SEC-1: failed sign-ins and two-step sign-in (office users). Older APIs leave it out. */
export type OrganisationSignInSecuritySettings = {
  lockEnabled: boolean
  lockAfterAttempts: number
  lockMinutes: number
  lockEmailPerson: boolean
  twoStepMode: 'OFF' | 'ADMINS_AND_MANAGERS' | 'EVERYONE'
  twoStepEmailCodes: boolean
  twoStepTrustedDeviceDays: number
}

export type OrganisationAlertsSettings = {
  actionsOverdueEnabled: boolean
  actionsOverdueMinutes: number
  requiredCheckNotTicked: boolean
  requiredMedicationNotGiven: boolean
}

export type OrganisationPreAssessmentSettings = {
  careAssessmentRequired: boolean
  /** A3: the reviewer of an initial assessment must be a different person from whoever submitted it. */
  reviewerMustDifferFromAssessor: boolean
  /** A3: allow submitting an initial assessment without consent and assessor sign-off (otherwise both block submission). */
  allowSubmitWithoutConsentAndSignOff: boolean
  assessmentComponents: PreAssessmentChecklistItem[]
  assessmentForms: PreAssessmentChecklistItem[]
}

export type OrganisationOptionalSettings = {
  emarIntegration: boolean
  medicationListRequired: boolean
  medicationAmendRoles: string[]
  mhaDetentionRequired: boolean
  restraintRecordingRequired: boolean
  carePlanReadRequired: boolean
  carePlanReadCycleMonths: number
  formBuilderRequired: boolean
  removeCreateNewCarePlan: boolean
  aboutMeFields: OptionalAboutMeField[]
  serviceManagementRequired: boolean
  learningDevSessionsRequired: boolean
  familyPortalEnabled: boolean
  familySharingAuthRequired: boolean
  familyShareAllActions: boolean
  familyShareCarePlans: boolean
  familyShareVisitInfo: OptionalFamilyShareVisitInfo
  allowInspectorLogin: boolean
}

export type IncidentTypeSetting = {
  key: string
  label: string
  required: boolean
}

export type EmployeeVisaType = {
  id: string
  label: string
  maxWeeklyHours: number
  defaultContractedHours: number | null
  /** @deprecated Legacy API field — same as maxWeeklyHours */
  weeklyHours?: number
}

export type DomCareAllocationRule = {
  key: string
  label: string
  behavior: DomAllocationRuleBehavior
  minutes: number | null
  /** Only on the weekly-hours rule. */
  weeklyHours?: DomWeeklyHoursRuleOptions
}

export type RotaHorizonMode = 'FIXED_DAYS' | 'CALENDAR_MONTH'
export type MarDoseWindowMode = 'OFF' | 'REASON' | 'BLOCK'
export type MarAllergyConflictMode = 'BLOCK' | 'WARN'

export type DomLateVisitZoneAlert = {
  zoneKey: string
  label: string
  scheduleAreaId: string | null
  emailEmployeeIds: string[]
  notificationEmployeeIds: string[]
}

export type ComplianceReminderStage =
  | 'EXPIRY_90_DAYS'
  | 'EXPIRY_60_DAYS'
  | 'EXPIRY_30_DAYS'
  | 'EXPIRY_7_DAYS'
  | 'EXPIRED'

/** Organisation override of one assessment review schedule; unset keys use the built-in value. */
export type AssessmentIntervalOverride = {
  defaultIntervalDays?: number
  elevatedRiskIntervalDays?: number
  dueSoonLeadDays?: number
}

/**
 * Settings → Reviews & reminders. The API returns every key with its default filled in
 * (careflow-api review-settings.util.ts), so the admin keeps no copy of the defaults.
 */
export type ReviewSettings = {
  reminderHour: number
  reminderRepeatDays: number
  carePlanDueSoonDays: number
  carePlanListDueWithinDays: number
  assessmentRemindersEnabled: boolean
  assessmentIntervals: Record<string, AssessmentIntervalOverride>
  complianceRemindersEnabled: boolean
  complianceReminderStages: ComplianceReminderStage[]
  complianceNotifyEmployee: boolean
  complianceEmailReminders: boolean
  riskReviewDays: { HIGH: number; MEDIUM: number; LOW: number }
  visitPlanFirstReviewDays: number
  visitPlanSuspensionReviewDays: number
  medicationDueSoonDays: number
  medicationReviewDueSoonDays: number
  /** JRY-146: hourly medication review reminders (job medication-review-reminders). */
  medicationReviewRemindersEnabled: boolean
  /** JRY-146: default days from a medication review to the next one. */
  medicationReviewIntervalDays: number
}

export type OrganisationGeneralSettings = {
  id: string
  handoverReportLastHours: number
  /** Incidents: Duty of Candour flagged overdue after this many days; null = off. */
  incidentCandourOverdueDays: number | null
  archiveServiceUsersEnabled: boolean
  archiveServiceUserAfterMonths: number
  timeDisplayFormat: TimeDisplayFormat
  dateDisplayFormat: DateDisplayFormat
  /** IANA timezone for operational calendar (schedules, ECM, today). */
  timezone: string
  /** Bank holidays for working-day timescales (survey alerts): UK = England and Wales. */
  bankHolidayRegion?: 'UK' | 'SCOTLAND' | 'NORTHERN_IRELAND'
  defaultCarerStatus: DefaultCarerStatus
  sendEmailWhenEmployeeActive: boolean
  allowMultipleRoles: boolean
  allowWeekendDaysInHoliday: boolean
  mandateComplianceForNewEmployees: boolean
  /** When it was switched on; employees added from then on are held to it. Set by the API. */
  mandateComplianceForNewEmployeesFrom?: string | null
  defaultHolidaysUnit: HolidayUnit
  salaryCalculationBasis: SalaryCalculationBasis
  multiCarerFunderChargeMode: MultiCarerFunderChargeMode
  recruitmentFunctionalityRequired: boolean
  complianceRequiredBy: ComplianceRequiredBy
  complianceApprovalForNewEmployee: ComplianceApprovalType
  complianceAllocationMode: ComplianceAllocationMode
  complianceBlockStatuses: ComplianceBlockStatus[]
  includeLearningInAllocationBlock: boolean
  calculateSicknessBradfordScale: boolean
  recordServiceUserWellbeing: boolean
  recordEmployeeWellbeing: boolean
  wellbeingRegularity: WellbeingRegularity
  wellbeingLabels: string[]
  employeeVisaTypes: EmployeeVisaType[]
  enhancedRegularActionChecks: boolean
  showRegularActionsInDailyList: boolean
  allowFastAction: boolean
  actionsDefaultView: ActionsDefaultView
  appDefaultToObservationsTab: boolean
  allocateEmployeeBy: AllocateEmployeeBy
  restrictCarerToAllocatedServiceUsers: boolean
  restrictLoginToShiftTimes: boolean
  preventCarerWebLogin: boolean
  shiftAccessMinutesBefore: number
  shiftAccessMinutesAfter: number
  /** SET-2: people a carer sees: their visits today plus the next N days (0 to 28; older APIs leave it out). */
  carerPeopleLookaheadDays?: number
  /** B4: answered fields a care plan needs before it can be published; 0 = no minimum. */
  carePlanMinFieldsToPublish?: number
  /** B2: an assessment visit booked in the past is warned about (WARN) or refused (BLOCK). */
  assessmentBookingInPast?: 'WARN' | 'BLOCK'
  /** C6: a new visit plan visit starts at this length (minutes). */
  domDefaultVisitMinutes?: number
  domJobCancellationRules: DomJobCancellationRule[]
  domGlobalToleranceMinutes: number
  domGeofenceDistanceMeters: number
  domWorkPatternCycles: number
  domShowAllEmployeesAcrossZones: boolean
  domEmailTomorrowsSchedule: boolean
  domAppShowHoursBefore: number
  domRestrictJobOutsideGeofence: boolean
  domCheckInGpsEnabled: boolean
  domCheckInManualEnabled: boolean
  domCheckInNfcEnabled: boolean
  domCheckInQrEnabled: boolean
  domGeofenceToleranceMeters: number
  domDownloadAllServiceUsers: boolean
  domFutureVisitsDays: number
  domAutoExtendRotaEnabled: boolean
  domCancellationHospitalExemption: boolean
  domRotaHorizonDays: number
  domRotaHorizonMode: RotaHorizonMode
  domAutoExtendRotaRunHour: number
  /** Most days back Backfill past visits may create; 0 = backfill off. */
  domMaxBackfillDays: number
  /** RP-90: allow "Reset this person's rota". Off by default; changing it needs settings.general.update. */
  domRotaResetEnabled: boolean
  /** RP-90: a rota reset always keeps visits starting within this many hours (0–168). */
  domRotaResetNoticeHours: number
  /** JRY-183: allow "Reset to planned" on one visit. On by default; changing it needs settings.general.update. */
  domVisitResetEnabled?: boolean
  /** JRY-183: a visit that started more than this many hours ago needs the manager override (1–720, default 72). */
  domVisitResetWindowHours?: number
  /** JRY-79: a carer must be clocked in to the visit before recording a dose (default on). */
  marRequireCheckIn?: boolean
  /** JRY-79: a scheduled dose given outside its window. OFF / REASON (default) / BLOCK. */
  marDoseWindowMode?: MarDoseWindowMode
  /** JRY-79: minutes either side of the due time for a dose that is not time-critical (5–720, default 60). */
  marDoseWindowMinutes?: number
  /** JRY-81: a PRN medicine needs its indication, minimum gap and maximums before it can be saved (default on). */
  marPrnLimitsRequired?: boolean
  /** JRY-134: a medicine that conflicts with a recorded allergy. BLOCK (default; Manager+ override with a reason) / WARN. */
  marAllergyConflictMode?: MarAllergyConflictMode
  /** JRY-144: a regular medicine whose dose times no visit covers. BLOCK (default; needs a resolution and note) / WARN. */
  marUncoveredDoseMode?: 'BLOCK' | 'WARN'
  /** JRY-145: pausing, stopping, cancelling or restarting a medicine needs a reason and who authorised it (default on). */
  marStatusChangeDetailsRequired?: boolean
  domShowWeeklyHours: boolean
  domShowServiceUserName: boolean
  domShowBlockedCarersInSchedule: boolean
  domLateVisitAlertRequired: boolean
  domLateVisitAlertMinutes: number
  domLateVisitAlertEmail: boolean
  domLateVisitAlertText: boolean
  domLateVisitAlertNotification: boolean
  domTextAlertsSentThisMonth: number
  domTextAlertsSentLastMonth: number
  domLateVisitZoneAlerts: DomLateVisitZoneAlert[]
  domCareShiftDefinitions: DomCareShiftDefinition[]
  domCareAllocationRules: DomCareAllocationRule[]
  serviceUserWeeklyHoursSettings?: ServiceUserWeeklyHoursSettings
  /** Settings → Supervision. */
  supervisionSettings?: SupervisionSettings
  /** Settings → Reviews & reminders. */
  reviewSettings?: ReviewSettings
  incidentDetailsEditableMinutes: number
  incidentDisplayHours: number
  /** SET-2: off = no limit. Older APIs don't send them. */
  incidentEditLimitEnabled?: boolean
  incidentDisplayLimitEnabled?: boolean
  incidentSeveritySettings?: IncidentTypeSetting[]
  optionalSettings: OrganisationOptionalSettings
  preAssessmentSettings: OrganisationPreAssessmentSettings
  alertsSettings: OrganisationAlertsSettings
  criticalInformationSettings: OrganisationCriticalInformationSettings
  signInSecuritySettings?: OrganisationSignInSecuritySettings
  appSettings: OrganisationAppSettings
  privacySettings: OrganisationPrivacySettings
  /**
   * SET-2: per settings column, whether the system acts on it yet. A COMING_SOON setting is saved but not used:
   * its control shows "Coming soon" and is disabled. Older APIs don't send it (treated as all LIVE).
   */
  fieldStatus?: Record<string, GeneralSettingStatus>
  updatedAt: string
}

export type GeneralSettingStatus = 'LIVE' | 'COMING_SOON' | 'REPLACED'

/** Read-only counters returned by GET; not accepted on PATCH. */
export type DomCareReadOnlySettings = Pick<
  OrganisationGeneralSettings,
  'domTextAlertsSentThisMonth' | 'domTextAlertsSentLastMonth'
>

export type PrivacySettingsUpdatePayload = {
  privacyNonActiveReviewEnabled?: boolean
  privacyNonActiveServiceUserDays?: number
  privacyNotifyInternalMessage?: boolean
  privacyNotifyEmail?: boolean
  privacySensitiveViewerRoles?: string[]
}

export type AppSettingsUpdatePayload = {
  appSettingPinCodeRequired?: boolean
  appSettingViewPoliciesCareApp?: boolean
  appSettingViewPoliciesRosterApp?: boolean
  appSettingBookHolidaysCareApp?: boolean
  appSettingFingerprintLoginCareApp?: boolean
  appSettingSingleDeviceLoginCareApp?: boolean
  appSettingMaxDevicesCareApp?: number
  officeMultipleDeviceLogin?: boolean
  officeMaxDevices?: number
}

export type CriticalInformationSettingsUpdatePayload = {
  criticalGenerateActions?: boolean
  criticalMemorableAnswerRequired?: boolean
  criticalLockdownWebAccess?: boolean
  criticalLockdownCareAppAccess?: boolean
  signInLockEnabled?: boolean
  signInLockAfterAttempts?: number
  signInLockMinutes?: number
  signInLockEmailPerson?: boolean
  twoStepMode?: OrganisationSignInSecuritySettings['twoStepMode']
  twoStepEmailCodes?: boolean
  twoStepTrustedDeviceDays?: number
}

export type AlertsSettingsUpdatePayload = {
  alertActionsOverdueEnabled?: boolean
  alertActionsOverdueMinutes?: number
  alertRequiredCheckNotTicked?: boolean
  alertRequiredMedicationNotGiven?: boolean
  alertScheduleJobsBeforeHours?: number
  alertBeepOnNewAlert?: boolean
  alertFluidAlertsEnabled?: boolean
}

export type PreAssessmentSettingsUpdatePayload = {
  preAssessmentCareRequired?: boolean
  preAssessmentReviewerMustDiffer?: boolean
  preAssessmentAllowNoConsentSignOff?: boolean
  preAssessmentComponents?: PreAssessmentChecklistItem[]
  preAssessmentForms?: PreAssessmentChecklistItem[]
}

export type OptionalSettingsUpdatePayload = {
  optionalEmarIntegration?: boolean
  optionalMedicationListRequired?: boolean
  optionalMedicationAmendRoles?: string[]
  optionalMhaDetentionRequired?: boolean
  optionalRestraintRecordingRequired?: boolean
  optionalCarePlanReadRequired?: boolean
  optionalCarePlanReadCycleMonths?: number
  optionalFormBuilderRequired?: boolean
  optionalRemoveCreateNewCarePlan?: boolean
  optionalAboutMeFields?: OptionalAboutMeField[]
  optionalServiceManagementRequired?: boolean
  optionalLearningDevSessionsRequired?: boolean
  optionalFamilyPortalEnabled?: boolean
  optionalFamilySharingAuthRequired?: boolean
  optionalFamilyShareAllActions?: boolean
  optionalFamilyShareCarePlans?: boolean
  optionalFamilyShareVisitInfo?: OptionalFamilyShareVisitInfo
  optionalAllowInspectorLogin?: boolean
}

export type UpdateOrganisationGeneralSettingsPayload = Partial<
  Omit<
    OrganisationGeneralSettings,
    | 'id'
    | 'updatedAt'
    | 'fieldStatus'
    | 'wellbeingLabels'
    | 'optionalSettings'
    | 'preAssessmentSettings'
    | 'alertsSettings'
    | 'criticalInformationSettings'
    | 'signInSecuritySettings'
    | 'appSettings'
    | 'privacySettings'
    | keyof DomCareReadOnlySettings
  > & {
    wellbeingLabels?: string[]
    wellbeingLabel1?: string
    wellbeingLabel2?: string
    wellbeingLabel3?: string
    wellbeingLabel4?: string
    wellbeingLabel5?: string
  }
> &
  OptionalSettingsUpdatePayload &
  PreAssessmentSettingsUpdatePayload &
  AlertsSettingsUpdatePayload &
  CriticalInformationSettingsUpdatePayload &
  AppSettingsUpdatePayload &
  PrivacySettingsUpdatePayload

function toUpdatePayload(payload: UpdateOrganisationGeneralSettingsPayload) {
  const {
    wellbeingLabels,
    domTextAlertsSentThisMonth: _thisMonth,
    domTextAlertsSentLastMonth: _lastMonth,
    fieldStatus: _fieldStatus,
    ...rest
  } = payload as UpdateOrganisationGeneralSettingsPayload &
    Partial<DomCareReadOnlySettings> &
    Pick<Partial<OrganisationGeneralSettings>, 'fieldStatus'>
  const base = { ...rest }
  if (!wellbeingLabels) return base
  return {
    ...base,
    wellbeingLabel1: wellbeingLabels[0],
    wellbeingLabel2: wellbeingLabels[1],
    wellbeingLabel3: wellbeingLabels[2],
    wellbeingLabel4: wellbeingLabels[3],
    wellbeingLabel5: wellbeingLabels[4],
  }
}

export async function fetchGeneralSettings(init?: RequestInit): Promise<OrganisationGeneralSettings> {
  const res = await apiJson<ApiEnvelope<OrganisationGeneralSettings>>('/settings/general', { method: 'GET', ...init })
  return res.data
}

export async function updateGeneralSettings(
  payload: UpdateOrganisationGeneralSettingsPayload,
  init?: RequestInit,
): Promise<OrganisationGeneralSettings> {
  const res = await apiJson<ApiEnvelope<OrganisationGeneralSettings>>('/settings/general', {
    method: 'PATCH',
    body: JSON.stringify(toUpdatePayload(payload)),
    ...init,
  })
  return res.data
}
