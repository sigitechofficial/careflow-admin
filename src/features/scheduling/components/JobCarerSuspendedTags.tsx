import { CarerSuspendedTags } from '@/features/employees/components/CarerSuspendedTag'
import type { TimelineJob } from '@/features/scheduling/types/scheduling.types'

/** "Suspended" tags for the carers on one visit, shown after a joined carers label (2 Dec 2026). */
export function JobCarerSuspendedTags({ job, className }: { job: Pick<TimelineJob, 'allocations'>; className?: string }) {
  const carers = (job.allocations ?? [])
    .filter((a) => a.employee)
    .map((a) => ({
      employeeId: a.employeeId ?? a.employee?.id ?? null,
      name: [a.employee?.firstName, a.employee?.lastName].filter(Boolean).join(' '),
    }))
  return <CarerSuspendedTags carers={carers} className={className} />
}
