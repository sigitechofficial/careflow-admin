import type { CareStartAnswerTopic } from './care-start.types'

/** SET-2: what the office is asked for each record check, by gate code. `yes` is null when only "no" can be recorded. */
export const CARE_START_QUESTIONS: Record<
  string,
  { topic: CareStartAnswerTopic; question: string; no: string; yes: string | null; detailsLabel: string }
> = {
  MEDICINE_LIST: {
    topic: 'MEDICINES',
    question: 'Does this person take any medicines?',
    no: 'They take no medicines',
    yes: null,
    detailsLabel: '',
  },
  MHA_STATUS: {
    topic: 'MHA',
    question: 'Is this person subject to the Mental Health Act (detained, on leave, or on a community order)?',
    no: 'No',
    yes: 'Yes',
    detailsLabel: 'Which section, the hospital or team responsible, and the dates',
  },
  RESTRAINT: {
    topic: 'RESTRAINT',
    question: 'Is any restraint or restrictive practice agreed for this person?',
    no: 'No',
    yes: 'Yes',
    detailsLabel: 'What is agreed, when it may be used, and who agreed it',
  },
}
