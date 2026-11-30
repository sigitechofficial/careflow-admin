import type {
  Capacity,
  MeetingHeld,
  PersonSafe,
  SafeguardingAction,
  SafeguardingCategory,
  SafeguardingReferralDecision,
  SafeguardingRisk,
  SafeguardingStatus,
} from '@/features/safeguarding/types/safeguarding.types'

import { formatOrganisationDate, formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'
export const STATUS_LABELS: Record<SafeguardingStatus, string> = {
  RAISED: 'Raised',
  SCREENING: 'Screening',
  INVESTIGATING: 'Investigating',
  REFERRED: 'Referred',
  CLOSED: 'Closed',
}

/** Ordered lifecycle for the stepper. */
export const STATUS_STEPS: SafeguardingStatus[] = [
  'RAISED',
  'SCREENING',
  'INVESTIGATING',
  'REFERRED',
  'CLOSED',
]

export const RISK_LABELS: Record<SafeguardingRisk, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
}

export const RISK_CLASS: Record<SafeguardingRisk, string> = {
  LOW: 'bg-emerald-100 text-emerald-800',
  MEDIUM: 'bg-amber-100 text-amber-800',
  HIGH: 'bg-red-100 text-red-800',
}

export const STATUS_CLASS: Record<SafeguardingStatus, string> = {
  RAISED: 'bg-sky-100 text-sky-800',
  SCREENING: 'bg-indigo-100 text-indigo-800',
  INVESTIGATING: 'bg-amber-100 text-amber-800',
  REFERRED: 'bg-violet-100 text-violet-800',
  CLOSED: 'bg-muted text-muted-foreground',
}

export const CATEGORY_LABELS: Record<SafeguardingCategory, string> = {
  PHYSICAL: 'Physical',
  EMOTIONAL: 'Emotional / Psychological',
  SEXUAL: 'Sexual',
  FINANCIAL: 'Financial / Material',
  NEGLECT: 'Neglect & Acts of Omission',
  SELF_NEGLECT: 'Self-Neglect',
  DISCRIMINATORY: 'Discriminatory',
  ORGANISATIONAL: 'Organisational',
  DOMESTIC_ABUSE: 'Domestic Abuse',
  MODERN_SLAVERY: 'Modern Slavery',
  OTHER: 'Other / Under investigation',
}

export const REFERRAL_LABELS: Record<SafeguardingReferralDecision, string> = {
  NOT_REQUIRED: 'Not required',
  PENDING: 'Pending',
  MADE: 'Made',
}

export const ACTION_LABELS: Record<SafeguardingAction, string> = {
  SCREEN: 'Screen',
  START_INVESTIGATION: 'Start investigation',
  REFER: 'Refer to LA',
  CLOSE: 'Close',
  REOPEN: 'Reopen',
}

/** Which workflow actions are offered from a given status (mirrors the server). */
export function availableActions(status: SafeguardingStatus): SafeguardingAction[] {
  switch (status) {
    case 'RAISED':
      return ['SCREEN', 'START_INVESTIGATION', 'CLOSE']
    case 'SCREENING':
      return ['START_INVESTIGATION', 'REFER', 'CLOSE']
    case 'INVESTIGATING':
      return ['REFER', 'CLOSE']
    case 'REFERRED':
      return ['CLOSE']
    case 'CLOSED':
      return ['REOPEN']
    default:
      return []
  }
}

export const CATEGORY_OPTIONS = Object.keys(CATEGORY_LABELS) as SafeguardingCategory[]
export const RISK_OPTIONS = Object.keys(RISK_LABELS) as SafeguardingRisk[]
export const REFERRAL_OPTIONS = Object.keys(REFERRAL_LABELS) as SafeguardingReferralDecision[]

export const PERSON_SAFE_LABELS: Record<PersonSafe, string> = {
  YES: 'Yes',
  NO: 'No',
  NOT_KNOWN: 'Not known',
}

export const CAPACITY_LABELS: Record<Capacity, string> = {
  YES: 'Yes, has capacity',
  NO: 'No, lacks capacity',
  FLUCTUATING: 'Fluctuating',
  NOT_ASSESSED: 'Not assessed yet',
}

export const MEETING_LABELS: Record<MeetingHeld, string> = {
  YES: 'Yes',
  NO: 'No',
  PLANNED: 'Planned',
}

/** Agencies commonly involved in a safeguarding enquiry (from the reference case record). */
export const AGENCIES = [
  'CQC',
  'Police',
  'GP',
  'Social Worker',
  'Local Authority safeguarding team',
  'District / community nurse',
  'Advocate',
  'Family / representative',
  'Commissioner',
] as const

export const fmtDate = (iso: string | null | undefined) => (iso ? formatOrganisationDate(iso) : '—')
export const fmtDateTime = (iso: string | null | undefined) => (iso ? formatOrganisationDateTime(iso) : '—')

/** Ring-style badges for the list page tables (dot colour for risk). */
export const RISK_BADGE: Record<SafeguardingRisk, { badge: string; dot: string }> = {
  LOW: { badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:ring-emerald-900', dot: 'bg-emerald-500' },
  MEDIUM: { badge: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:ring-amber-900', dot: 'bg-amber-500' },
  HIGH: { badge: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/30 dark:text-red-400 dark:ring-red-900', dot: 'bg-red-500' },
}

export const STATUS_BADGE: Record<SafeguardingStatus, string> = {
  RAISED: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/30 dark:text-sky-400 dark:ring-sky-900',
  SCREENING: 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-400 dark:ring-indigo-900',
  INVESTIGATING: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:ring-amber-900',
  REFERRED: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-950/30 dark:text-violet-400 dark:ring-violet-900',
  CLOSED: 'bg-muted text-muted-foreground ring-border',
}
