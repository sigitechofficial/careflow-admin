import type { OrganisationPreAssessmentSettings } from '@/features/settings/types'

export type PreAssessmentChecklistItem = OrganisationPreAssessmentSettings['assessmentComponents'][number]

export const DEFAULT_PRE_ASSESSMENT_COMPONENTS: PreAssessmentChecklistItem[] = [
  { key: 'live_in_service_profile', label: 'Live in Service Profile', selected: false },
  { key: 'pre_admission_assessment', label: 'Pre-admission assessment', selected: true },
  { key: 'about_me_profile', label: 'About Me-My profile', selected: true },
  { key: 'contacts', label: 'Contacts', selected: true },
  { key: 'risk', label: 'Risk', selected: true },
  { key: 'assessments', label: 'Assessments', selected: true },
  { key: 'lasting_power_attorney_lpa', label: 'Lasting power of attorney (LPA)', selected: true },
]

export const DEFAULT_PRE_ASSESSMENT_FORMS: PreAssessmentChecklistItem[] = [
  { key: 'abbey_pain_scale', label: 'Abbey Pain Scale Tool (Pain Assessment Tool — IA tab 10)', selected: false },
  {
    key: 'assessing_medication_home_care',
    label: 'Assessing For Medication in home care',
    selected: false,
  },
  { key: 'bed_rail_assessment', label: 'Bed Rail Assessment', selected: false },
  { key: 'capability_assessment', label: 'Capability Assessment', selected: true },
  { key: 'choking_risk_assessment', label: 'Choking Risk Assessment', selected: false },
  {
    key: 'cornell_depression_dementia',
    label: 'Cornell Depression Scale (for those with dementia)',
    selected: false,
  },
  { key: 'covid19_best_interest', label: 'COVID-19 Best Interest Checklist', selected: false },
  { key: 'dementia_risk_assessment', label: 'DEMENTIA RISK ASSESSMENT', selected: false },
  {
    key: 'depression_scale_without_dementia',
    label: 'Depression Scale (for those without dementia)',
    selected: false,
  },
  { key: 'end_of_life_assessment', label: 'End of life Assessment', selected: false },
  {
    key: 'excessive_drinking_risk_pbs',
    label: 'Excessive drinking - Risk Assessment and Positive Behaviour Support Plan',
    selected: false,
  },
  {
    key: 'falls_risk_home_hazards',
    label: 'Falls Risk Management - specific hazards within my home',
    selected: false,
  },
  { key: 'falls_tool', label: 'Falls tool', selected: true },
  { key: 'fire_risk_assessment', label: 'Fire Risk Assessment', selected: true },
  {
    key: 'household_domestic_duties',
    label: 'Household domestic duties assessment',
    selected: false,
  },
  { key: 'initial_oral_health', label: 'Initial Oral Health Assessment', selected: true },
  {
    key: 'learning_disability_risk',
    label: 'Learning Disability Risk Assessment',
    selected: false,
  },
  { key: 'medication_assessment', label: 'Medication Assessment', selected: false },
  { key: 'mouth_care_assessment', label: 'Mouth Care Assessment and Record', selected: true },
  { key: 'moving_and_handling', label: 'Moving and Handling', selected: true },
  { key: 'must_tool', label: 'MUST tool', selected: true },
  { key: 'my_home_environment', label: 'My Home Environment', selected: false },
  {
    key: 'nutritional_risk_muac',
    label: 'Nutritional Risk using Mid Upper Arm Circumference (MUAC)',
    selected: true,
  },
  { key: 'pain_assessment', label: 'Pain Assessment (Pain Assessment Tool — IA tab 10)', selected: false },
  {
    key: 'personal_emergency_evacuation',
    label: 'Personal Emergency Evacuation Plan',
    selected: true,
  },
  { key: 'pressure_ulcer_assessment', label: 'Pressure Ulcer Assessment', selected: false },
  { key: 'suspected_uti_assessment', label: 'Suspected UTI Assessment', selected: false },
  { key: 'waterlow_pressure_tool', label: 'Waterlow pressure tool', selected: true },
  { key: 'wellbeing_assessment_tool', label: 'Well-Being Assessment Tool.', selected: false },
  { key: 'wound_assessment', label: 'Wound Assessment', selected: false },
]

export const DEFAULT_PRE_ASSESSMENT_SETTINGS: OrganisationPreAssessmentSettings = {
  careAssessmentRequired: false,
  reviewerMustDifferFromAssessor: true,
  allowSubmitWithoutConsentAndSignOff: false,
  assessmentComponents: DEFAULT_PRE_ASSESSMENT_COMPONENTS,
  assessmentForms: DEFAULT_PRE_ASSESSMENT_FORMS,
}

export const PRE_ASSESSMENT_TOOLTIPS = {
  careAssessmentRequired:
    'Yes: care cannot start until everything chosen below is recorded for the person. A person already receiving care only sees the gap; their visits are not stopped. A manager with the override permission can start care without it, with a reason.',
  reviewerMustDifferFromAssessor:
    'When enabled, the person who reviews and approves an initial assessment must be a different person from the assessor who submitted it.',
  allowSubmitWithoutConsentAndSignOff:
    'When enabled, an initial assessment can be submitted without recorded consent and assessor sign-off; the reviewer sees what is missing. When disabled, both are required before it can be submitted.',
  assessmentComponents:
    'What must be recorded before care starts, when the switch above is on. Lasting power of attorney is met by recording that there is none.',
  assessmentForms:
    'Which assessments must be completed before care starts, when the switch above is on. A form that is not set up in Care pathways cannot be completed, so it is never required.',
} as const

export function preAssessmentSettingsToPayload(s: OrganisationPreAssessmentSettings) {
  return {
    preAssessmentCareRequired: s.careAssessmentRequired,
    preAssessmentReviewerMustDiffer: s.reviewerMustDifferFromAssessor,
    preAssessmentAllowNoConsentSignOff: s.allowSubmitWithoutConsentAndSignOff,
    preAssessmentComponents: s.assessmentComponents,
    preAssessmentForms: s.assessmentForms,
  }
}
