import { formatOrganisationDay, formatOrganisationTime } from '@/shared/lib/organisation-display-format.store'
import type { ScheduleImpactSummary } from '@/features/employees/api/employees.api'

/** "Taken off 2 visits, which now need cover: Morning call Mon 4 Jan 09:00; ..." or null when none were. */
export function takenOffVisits(impact: ScheduleImpactSummary | undefined): string | null {
  const total = impact?.jobsUnallocated ?? 0
  if (!total) return null
  const shown = (impact?.visits ?? []).slice(0, 5)
  const list = shown
    .map(v => [v.jobName || 'Visit', v.start && `${formatOrganisationDay(v.start)} ${formatOrganisationTime(v.start)}`].filter(Boolean).join(' '))
    .join('; ')
  const more = shown.length && total > shown.length ? `; and ${total - shown.length} more` : ''
  return `Taken off ${total} visit${total === 1 ? '' : 's'}, which now need${total === 1 ? 's' : ''} cover${list ? `: ${list}${more}` : ''}.`
}
