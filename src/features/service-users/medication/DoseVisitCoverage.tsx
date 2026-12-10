import type { MedicationVisitCoverage } from '@/features/service-users/api/medication-schedule-preview.api'

const dayList = (days: string[]) =>
  days.length === 7 ? 'every day' : days.map(d => d.charAt(0) + d.slice(1).toLowerCase()).join(', ')

/** Which visit each dose time falls in, from the person's active visit plan (JRY-144). */
export function DoseVisitCoverage({ coverage }: { coverage: MedicationVisitCoverage | null | undefined }) {
  if (!coverage) return null
  if (coverage.planStatus === 'NO_ACTIVE_PLAN') {
    return (
      <p className="text-xs text-muted-foreground" data-testid="dose-visit-coverage">
        No active visit plan yet, so dose times cannot be matched to visits.
      </p>
    )
  }
  return (
    <ul className="space-y-0.5 text-xs" data-testid="dose-visit-coverage">
      {coverage.doses.map(d => (
        <li key={d.dueTime} className={d.uncoveredDays.length ? 'text-destructive' : 'text-muted-foreground'}>
          <span className="tabular-nums">{d.dueTime}</span>
          {d.coveredBy.length ? ` → ${d.coveredBy.map(c => `${c.slotCode.toLowerCase()} visit ${c.startHm}–${c.endHm}`).join(', ')}` : ''}
          {d.uncoveredDays.length ? `${d.coveredBy.length ? '; ' : ' → '}no visit on ${dayList(d.uncoveredDays)}` : ''}
        </li>
      ))}
    </ul>
  )
}
