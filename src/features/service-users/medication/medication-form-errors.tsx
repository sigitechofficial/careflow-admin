/**
 * M-3: every missing or invalid field on the add-medication forms at once, each shown next to its
 * field, instead of one message at a time at the top.
 */
export type MedicationFormField =
  | 'packName'
  | 'packItems'
  | 'existingPack'
  | 'medicationName'
  | 'startDate'
  | 'route'
  | 'medicationType'
  | 'prnLimits'
  | 'weekdays'
  | 'times'

export type MedicationFormErrors = Partial<Record<MedicationFormField, string>>

/** Form order, so the page scrolls to the first problem. */
const FIELD_ORDER: MedicationFormField[] = [
  'packName',
  'packItems',
  'existingPack',
  'medicationName',
  'startDate',
  'route',
  'medicationType',
  'prnLimits',
  'weekdays',
  'times',
]

export type MedicationFormValues = {
  /** Left out for a blister pack, whose items carry their own names. */
  medicationName?: string
  startDate: string
  routeChosen: boolean
  typeChosen: boolean
  isPrn: boolean
  prnLimitsError: string | null
  weekly: boolean
  weekdayCount: number
  scheduleCount: number
}

export function medicationFormErrors(v: MedicationFormValues): MedicationFormErrors {
  const e: MedicationFormErrors = {}
  if (v.medicationName !== undefined && !v.medicationName.trim()) e.medicationName = 'Enter the medication name.'
  if (!v.startDate.trim()) e.startDate = 'Choose the start date.'
  if (!v.routeChosen) e.route = 'Choose how the medicine is given.'
  if (!v.typeChosen) e.medicationType = 'Choose the medication type.'
  if (v.isPrn) {
    if (v.prnLimitsError) e.prnLimits = v.prnLimitsError
    return e
  }
  if (v.weekly && v.weekdayCount === 0) e.weekdays = 'Choose at least one weekday.'
  if (v.scheduleCount === 0) e.times = 'Enter a dose on at least one time.'
  return e
}

export function hasMedicationFormErrors(e: MedicationFormErrors): boolean {
  return Object.keys(e).length > 0
}

/** Summary for the top of the form: the fields themselves say what is wrong. */
export function medicationFormErrorSummary(e: MedicationFormErrors): string {
  const n = Object.keys(e).length
  return n === 1 ? '1 field needs your attention.' : `${n} fields need your attention.`
}

export function MedicationFieldError({ field, errors }: { field: MedicationFormField; errors: MedicationFormErrors }) {
  const message = errors[field]
  if (!message) return null
  return (
    <p className="text-xs text-destructive" role="alert" data-medication-error={field}>
      {message}
    </p>
  )
}

/** Brings the first field with a problem into view once its message is on the page. */
export function scrollToFirstMedicationError(e: MedicationFormErrors): void {
  const first = FIELD_ORDER.find(f => e[f])
  if (!first) return
  window.requestAnimationFrame(() => {
    document.querySelector(`[data-medication-error="${first}"]`)?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
  })
}
