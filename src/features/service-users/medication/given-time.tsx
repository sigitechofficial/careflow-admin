import { TimeInput } from '@/shared/ui/date-time-input'
import { combineOperationalDateAndHm, nowOrgDatetimeLocal, operationalTodayIso } from '@/shared/lib/operational-day.util'

/** Codes that mean some or all of the dose was given, so the time given matters. */
const GIVEN_CODES = new Set(['G', 'PG'])

export function isGivenCode(code: string | null | undefined): boolean {
  return Boolean(code && GIVEN_CODES.has(code))
}

/** Now for a dose recorded today; empty for an earlier day, so the office enters the real time. */
export function defaultTimeGiven(day: string | null | undefined): string {
  return day?.slice(0, 10) === operationalTodayIso() ? nowOrgDatetimeLocal().slice(11, 16) : ''
}

/** The instant a dose was given, in the organisation's timezone; '' when no time is entered. */
export function timeGivenIso(day: string, time: string): string {
  return combineOperationalDateAndHm(day, time)
}

/**
 * M-1: the time the dose was given, not the time the office typed it in. Saving "now" for a dose a
 * carer gave this morning made it count as late on the dashboard.
 */
export function TimeGivenField({
  value,
  onChange,
  hint,
}: {
  value: string
  onChange: (value: string) => void
  hint?: string
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor="dose-time-given" className="block text-sm font-medium text-foreground">
        Time given <span className="text-destructive">*</span>
      </label>
      <TimeInput
        id="dose-time-given"
        className="w-32"
        value={value}
        onChange={e => onChange(e.target.value)}
        data-testid="dose-time-given"
      />
      <p className="text-xs text-muted-foreground">{hint ?? 'When the person took it, not when you are recording it.'}</p>
    </div>
  )
}
