/**
 * Care under a visit plan starts on `careStartsOn` (YYYY-MM-DD, from the API): the later of the
 * package start and the person's Service Start Date. No visit is made, or drawn on the visit
 * calendar, before it.
 */

/** The later of two YYYY-MM-DD days (an empty / missing one is ignored). */
export function laterIsoDay(a: string, b: string | null | undefined): string {
  if (!b) return a
  if (!a) return b
  return b > a ? b : a
}

/** True when the YYYY-MM-DD `iso` day is before care starts. */
export function isBeforeVisitPlanCareStart(iso: string, careStartsOn: string | null | undefined): boolean {
  return !!careStartsOn && iso < careStartsOn
}

/**
 * Why a chosen care start day can't be used, or null when it can. Mirrors the API rule: not in the
 * past, and not before the person's Service Start Date.
 */
export function visitPlanCareStartChoiceError(
  chosen: string,
  todayIso: string,
  serviceStartDate: string | null | undefined,
): string | null {
  if (!chosen) return 'Choose the day care starts.'
  if (chosen < todayIso) return 'Care cannot start on a day that has passed.'
  if (serviceStartDate && chosen < serviceStartDate) {
    return 'Care cannot start before the Service Start Date on the person’s profile. Change it there first.'
  }
  return null
}
