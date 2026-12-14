/**
 * Care-delivery operational calendar.
 * Uses OrganisationGeneralSettings.timezone once synced (see OrganisationDisplayFormatProvider).
 * Browser local TZ must never define "today" for board / ECM / visit days.
 */

export const DEFAULT_OPERATIONAL_TIMEZONE = 'Europe/London'

/** Alias used by ECM period util historically. */
export const ECM_OPERATIONAL_TIMEZONE = DEFAULT_OPERATIONAL_TIMEZONE

export type OperationalDateDisplayFormat = 'DD_MM_YYYY' | 'MM_DD_YYYY' | 'YYYY_MM_DD'

let syncedOperationalTimezone = DEFAULT_OPERATIONAL_TIMEZONE
let syncedDateDisplayFormat: OperationalDateDisplayFormat = 'DD_MM_YYYY'

/** Resolve org ops TZ from a settings value (falls back to Europe/London). */
export function getOperationalTimeZone(orgTimezone?: string | null): string {
  const trimmed = orgTimezone?.trim()
  return trimmed || DEFAULT_OPERATIONAL_TIMEZONE
}

/** Persist last-known organisation timezone for non-React helpers. */
export function syncOrganisationOperationalTimezone(orgTimezone?: string | null): void {
  syncedOperationalTimezone = getOperationalTimeZone(orgTimezone)
}

/** Persist organisation date display format for non-React helpers (avoids circular imports). */
export function syncOrganisationDateDisplayFormat(
  format?: OperationalDateDisplayFormat | null,
): void {
  if (format === 'MM_DD_YYYY' || format === 'YYYY_MM_DD' || format === 'DD_MM_YYYY') {
    syncedDateDisplayFormat = format
  }
}

/** Last synced organisation operational timezone (default Europe/London until settings load). */
export function getSyncedOperationalTimeZone(): string {
  return syncedOperationalTimezone
}

/** Format a YYYY-MM-DD calendar day with the synced organisation date display format. */
export function formatOperationalIsoDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate?.trim() ?? '')
  if (!match) return isoDate
  const [, year, month, day] = match
  switch (syncedDateDisplayFormat) {
    case 'MM_DD_YYYY':
      return `${month}/${day}/${year}`
    case 'YYYY_MM_DD':
      return `${year}-${month}-${day}`
    case 'DD_MM_YYYY':
    default:
      return `${day}/${month}/${year}`
  }
}

/** Operational calendar day as YYYY-MM-DD. */
export function operationalTodayIso(
  now = new Date(),
  timeZone = getSyncedOperationalTimeZone(),
): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** @deprecated Prefer operationalTodayIso — same behaviour. */
export function todayIsoLocal(
  now = new Date(),
  timeZone = getSyncedOperationalTimeZone(),
): string {
  return operationalTodayIso(now, timeZone)
}

/** Calendar day of an instant in the operational timezone. */
export function dayKeyInTimeZone(
  instant: Date | string,
  timeZone = getSyncedOperationalTimeZone(),
): string {
  const d = typeof instant === 'string' ? new Date(instant) : instant
  if (Number.isNaN(d.getTime())) return ''
  return operationalTodayIso(d, timeZone)
}

/**
 * A5: YYYY-MM-DD of a calendar date built in UTC (Date.UTC(...), setUTCDate, a stored date-only value
 * at UTC midnight). Use it for calendar arithmetic only — never for "today" or an instant, which are
 * operationalTodayIso() / dayKeyFromInstant().
 */
export function utcCalendarDayIso(date: Date): string {
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString().slice(0, 10)
}

/**
 * A5: YYYY-MM-DD of a day picked in a calendar widget (or built from local fields with new Date(y, m, d)).
 * Such a Date is local midnight; toISOString() would give the day before east of UTC (and in British
 * Summer Time), so the local calendar fields are read instead.
 */
export function localCalendarDayIso(date: Date): string {
  if (Number.isNaN(date.getTime())) return ''
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${String(y).padStart(4, '0')}-${m}-${d}`
}

/**
 * A5: the calendar day of a stored date-only value (the API sends dates as UTC midnight, e.g.
 * 2026-12-07T00:00:00.000Z), for a date box. Not for instants — use dayKeyFromInstant().
 */
export function storedDayIso(value: string | Date | null | undefined): string {
  if (!value) return ''
  if (value instanceof Date) return utcCalendarDayIso(value)
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '' : utcCalendarDayIso(d)
}

/** A5: YYYY-MM-DD → Date at local midnight, for calendar widgets (the inverse of localCalendarDayIso). */
export function localDateFromIsoDay(iso: string | null | undefined): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '')
  if (!m) return undefined
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

/** A5: add calendar months to a YYYY-MM-DD label; a day past the target month's end becomes its last day. */
export function addMonthsToOperationalIso(iso: string, months: number): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return iso
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate()
  return utcCalendarDayIso(new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))))
}

/** Add calendar days to a YYYY-MM-DD label (date arithmetic on the label). */
export function addDaysToOperationalIso(iso: string, delta: number): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return iso
  const dt = new Date(Date.UTC(y, m - 1, d))
  dt.setUTCDate(dt.getUTCDate() + delta)
  return dt.toISOString().slice(0, 10)
}

/** Minutes since midnight in the operational timezone. */
export function minutesInOperationalTimeZone(
  now = new Date(),
  timeZone = getSyncedOperationalTimeZone(),
): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const hour = Number(parts.find(p => p.type === 'hour')?.value ?? 0)
  const minute = Number(parts.find(p => p.type === 'minute')?.value ?? 0)
  return hour * 60 + minute
}

/** Short label for UI: "Operational day · Europe/London · 06/08/2026" (org date format). */
export function formatOperationalDayLabel(
  dayIso: string = operationalTodayIso(),
  timeZone = getSyncedOperationalTimeZone(),
): string {
  const day = dayIso?.trim().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return `Operational day · ${timeZone}`
  return `Operational day · ${timeZone} · ${formatOperationalIsoDate(day)}`
}

/** Format an instant's calendar day in ops TZ (en-GB short). */
export function formatOpsCalendarDate(
  iso: string | null | undefined,
  timeZone = getSyncedOperationalTimeZone(),
): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d)
}

/** Format clock time of an instant in ops TZ. */
export function formatOpsClockTime(
  iso: string | null | undefined,
  timeZone = getSyncedOperationalTimeZone(),
): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(d)
}

/** Minutes since midnight (or dayStartHour) for an instant in the operational timezone. */
export function minutesFromOperationalDayStart(
  iso: string,
  dayStartHour = 0,
  timeZone = getSyncedOperationalTimeZone(),
): number {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 0
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d)
  const hour = Number(parts.find(p => p.type === 'hour')?.value ?? 0)
  const minute = Number(parts.find(p => p.type === 'minute')?.value ?? 0)
  return (hour - dayStartHour) * 60 + minute
}

/**
 * Convert operational calendar day + local HH:mm in org timezone to a true UTC ISO string.
 * Example: Europe/London BST 07:00 → …T06:00:00.000Z
 */
export function combineOperationalDateAndHm(
  dayIso: string,
  hm: string,
  timeZone = getSyncedOperationalTimeZone(),
): string {
  const day = dayIso.slice(0, 10)
  const match = /^(\d{2}):(\d{2})$/.exec(hm.trim())
  if (!match) return ''
  const targetMinutes = Number(match[1]) * 60 + Number(match[2])

  let guess = Date.parse(`${day}T00:00:00.000Z`)
  if (!Number.isFinite(guess)) return ''

  // Align guess to local midnight, then add wall-clock minutes and correct.
  for (let i = 0; i < 48; i++) {
    const key = dayKeyInTimeZone(new Date(guess), timeZone)
    if (key === day) {
      let t = guess
      while (dayKeyInTimeZone(new Date(t - 60_000), timeZone) === day) t -= 60_000
      while (dayKeyInTimeZone(new Date(t - 1000), timeZone) === day) t -= 1000
      guess = t + targetMinutes * 60_000
      break
    }
    if (key < day) guess += 60 * 60_000
    else guess -= 60 * 60_000
  }

  for (let i = 0; i < 8; i++) {
    const instant = new Date(guess)
    const shownDay = dayKeyInTimeZone(instant, timeZone)
    const shown = formatOpsClockTime(instant.toISOString(), timeZone)
    const [sh, sm] = shown.split(':').map(Number)
    const shownMinutes = (sh ?? 0) * 60 + (sm ?? 0)
    let deltaMin = targetMinutes - shownMinutes
    if (shownDay < day) deltaMin += 24 * 60
    else if (shownDay > day) deltaMin -= 24 * 60
    if (deltaMin === 0) return instant.toISOString()
    guess += deltaMin * 60_000
  }

  return new Date(guess).toISOString()
}

/** Numeric calendar date (DD/MM/YYYY) of an instant in the operational timezone. */
export function formatOpsDateNumeric(
  iso: string | null | undefined,
  timeZone = getSyncedOperationalTimeZone(),
): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)
}

/**
 * Numeric date + 24h clock (DD/MM/YYYY HH:mm) of an instant in the operational
 * timezone — so medication/clinical timestamps read in UK time regardless of
 * the viewer's browser timezone.
 */
export function formatOpsDateTimeNumeric(
  iso: string | null | undefined,
  timeZone = getSyncedOperationalTimeZone(),
): string {
  const date = formatOpsDateNumeric(iso, timeZone)
  if (date === '—') return '—'
  return `${date} ${formatOpsClockTime(iso, timeZone)}`
}

/** HH:mm wall clock of an instant in the operational timezone. */
export function formatOpsHm(
  iso: string | null | undefined,
  timeZone = getSyncedOperationalTimeZone(),
): string {
  if (!iso) return ''
  const label = formatOpsClockTime(iso, timeZone)
  return label === '—' ? '' : label
}

/** Calendar YYYY-MM-DD of an instant in the operational timezone. */
export function dayKeyFromInstant(
  iso: string | null | undefined,
  timeZone = getSyncedOperationalTimeZone(),
): string {
  if (!iso) return ''
  return dayKeyInTimeZone(iso, timeZone)
}

// <input type="datetime-local"> values carry no timezone. Staff enter organisation wall-clock time,
// so convert via the org timezone — `new Date(value)` would use the device's timezone instead.

/** datetime-local value (YYYY-MM-DDTHH:mm, organisation wall clock) → UTC ISO; '' when unparseable. */
export function orgDatetimeLocalToIso(
  value: string | null | undefined,
  timeZone = getSyncedOperationalTimeZone(),
): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return ''
  return combineOperationalDateAndHm(value.slice(0, 10), value.slice(11, 16), timeZone)
}

/** A5: the instant a YYYY-MM-DD organisation day starts (00:00 organisation time) as UTC ISO; '' when invalid. */
export function orgDayStartIso(day: string, timeZone = getSyncedOperationalTimeZone()): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(day)) return ''
  return combineOperationalDateAndHm(day.slice(0, 10), '00:00', timeZone)
}

/** A5: the last millisecond of a YYYY-MM-DD organisation day as UTC ISO; '' when invalid. */
export function orgDayEndIso(day: string, timeZone = getSyncedOperationalTimeZone()): string {
  const next = orgDayStartIso(addDaysToOperationalIso(day.slice(0, 10), 1), timeZone)
  return next ? new Date(Date.parse(next) - 1).toISOString() : ''
}

/** UTC ISO → datetime-local value in the organisation timezone; '' when missing/invalid. */
export function isoToOrgDatetimeLocal(
  iso: string | null | undefined,
  timeZone = getSyncedOperationalTimeZone(),
): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${dayKeyInTimeZone(d, timeZone)}T${formatOpsHm(d.toISOString(), timeZone)}`
}

/** Current organisation wall-clock time as a datetime-local value. */
export function nowOrgDatetimeLocal(timeZone = getSyncedOperationalTimeZone()): string {
  return isoToOrgDatetimeLocal(new Date().toISOString(), timeZone)
}
