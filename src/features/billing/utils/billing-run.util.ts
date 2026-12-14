import { operationalTodayIso, utcCalendarDayIso } from '@/shared/lib/operational-day.util'
import {
  currentOpsMonth,
  salaryMonthDateRange,
  shiftSalaryMonth,
} from '@/features/billing/utils/salary-period.util'

/** Latest full Mon–Sun week in the organisation operational timezone. */
export function defaultBillingWeekRange(): { periodStart: string; periodEnd: string } {
  const parts = operationalTodayIso().split('-').map(Number)
  const y = parts[0]
  const m = parts[1]
  const d = parts[2]
  if (y == null || m == null || d == null) {
    return { periodStart: operationalTodayIso(), periodEnd: operationalTodayIso() }
  }
  const cal = new Date(Date.UTC(y, m - 1, d))
  cal.setUTCDate(cal.getUTCDate() - cal.getUTCDay())
  const periodEnd = utcCalendarDayIso(cal)
  cal.setUTCDate(cal.getUTCDate() - 6)
  return { periodStart: utcCalendarDayIso(cal), periodEnd }
}

/** Previous full calendar month in the organisation operational timezone. */
export function defaultBillingMonthRange(): { periodStart: string; periodEnd: string } {
  const { dateFrom, dateTo } = salaryMonthDateRange(
    shiftSalaryMonth(currentOpsMonth(), -1),
  )
  return { periodStart: dateFrom, periodEnd: dateTo }
}
