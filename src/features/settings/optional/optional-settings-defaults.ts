import type { OrganisationOptionalSettings } from '@/features/settings/types'

export const DEFAULT_OPTIONAL_SETTINGS: OrganisationOptionalSettings = {
  emarIntegration: false,
  medicationListRequired: false,
  medicationAmendRoles: [],
  mhaDetentionRequired: false,
  restraintRecordingRequired: false,
  carePlanReadRequired: false,
  carePlanReadCycleMonths: 1,
  formBuilderRequired: true,
  removeCreateNewCarePlan: false,
  aboutMeFields: [
    { key: 'interests', label: 'Interests', enabled: true },
    { key: 'life_history', label: 'My Life History', enabled: true },
    { key: 'daily_routine', label: 'My Daily Routine', enabled: true },
    { key: 'support_needed', label: 'Support I Need', enabled: true },
    { key: 'favourite_things', label: 'My Favourite Things', enabled: true },
    { key: 'identification', label: 'Identification Characteristics', enabled: true },
  ],
  serviceManagementRequired: true,
  learningDevSessionsRequired: true,
  familyPortalEnabled: true,
  familySharingAuthRequired: false,
  familyShareAllActions: true,
  familyShareCarePlans: true,
  familyShareVisitInfo: {
    recordedNotes: true,
    checklists: true,
    photographs: true,
    medications: true,
  },
  allowInspectorLogin: true,
}

export const OPTIONAL_TOOLTIPS = {
  emarIntegration: 'Connect medication records to an external electronic medication administration (eMAR) system.',
  medicationListRequired:
    'Yes: care cannot start until the person has a medicine on their list, or someone records that they take none. A person already receiving care only sees the gap; their visits are not stopped. A manager with the override permission can start care without it, with a reason.',
  medicationAmendRoles:
    'Only these roles can add, change, stop or remove medicines, dose times and packs. Recording doses, deliveries and counts is not affected. Choose none to let anyone with the medicines permission change them. A Super Admin always can.',
  mhaDetention:
    'Yes: care cannot start until someone records whether the person is subject to the Mental Health Act, and how. A person already receiving care only sees the gap; their visits are not stopped. A manager with the override permission can start care without it, with a reason.',
  removeCreateNewCarePlan:
    'Yes: the “Available care plans” list is hidden, so staff create only the plans recommended by the initial assessment or medical conditions. Plans already made are not affected.',
  aboutMe:
    'Sections set to No are hidden on the person’s About Me tab and in the family portal. A section that already holds information stays visible, so nothing recorded is lost from view.',
  restraintRecording:
    'Yes: care cannot start until someone records whether restraint or restrictive practice is agreed for the person, and what. A person already receiving care only sees the gap; their visits are not stopped. A manager with the override permission can start care without it, with a reason.',
  carePlanReadRequired:
    'If this is set, then all employees with appropriate roles will be prompted to read care plans every number of months set.',
  carePlanReadCycle: 'How often (in months) employees are prompted to re-read care plans.',
  familyPortalEnabled:
    'Yes: people with portal access (the person or their family) can sign in to the portal. No: portal sign-in and every open portal session are refused, and no new portal access can be given. Portal accounts are kept.',
  allowInspectorLogin:
    'Yes: temporary inspector logins (Temp inspector page) can sign in. No: inspectors cannot sign in, open inspector sessions end at once, and no new login can be added. Existing logins are kept.',
  familySharingAuth:
    'Yes: portal access works only for the email of the person themselves, or for a contact with an active sharing agreement that includes the Portal channel (Privacy › Sharing on the person). When the agreement is stopped or ends, that portal access stops.',
  familyShareAllActions:
    'When enabled, completed actions can be shared without pressing an additional share button each time.',
  familyShareCarePlans:
    "Yes: the portal lists the person's care plans. No: the portal says care plans are not shared.",
  familyShareVisitInfo:
    'Choose what the portal shows about completed visits: the visit notes, and the medicines given. Checklists and photographs are not shown in the portal yet.',
} as const

export function optionalSettingsToPayload(s: OrganisationOptionalSettings) {
  return {
    optionalEmarIntegration: s.emarIntegration,
    optionalMedicationListRequired: s.medicationListRequired,
    optionalMedicationAmendRoles: s.medicationAmendRoles,
    optionalMhaDetentionRequired: s.mhaDetentionRequired,
    optionalRestraintRecordingRequired: s.restraintRecordingRequired,
    optionalCarePlanReadRequired: s.carePlanReadRequired,
    optionalCarePlanReadCycleMonths: s.carePlanReadCycleMonths,
    optionalFormBuilderRequired: s.formBuilderRequired,
    optionalRemoveCreateNewCarePlan: s.removeCreateNewCarePlan,
    optionalAboutMeFields: s.aboutMeFields,
    optionalServiceManagementRequired: s.serviceManagementRequired,
    optionalLearningDevSessionsRequired: s.learningDevSessionsRequired,
    optionalFamilyPortalEnabled: s.familyPortalEnabled,
    optionalFamilySharingAuthRequired: s.familySharingAuthRequired,
    optionalFamilyShareAllActions: s.familyShareAllActions,
    optionalFamilyShareCarePlans: s.familyShareCarePlans,
    optionalFamilyShareVisitInfo: s.familyShareVisitInfo,
    optionalAllowInspectorLogin: s.allowInspectorLogin,
  }
}
