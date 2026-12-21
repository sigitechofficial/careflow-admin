import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { suggestVisitPlanCarers } from '@/features/service-users/visit-plan/api'
import type { VisitPlanSlotCode } from '@/features/service-users/visit-plan/types'
import type { TimelineJob } from '@/features/scheduling/types/scheduling.types'
import { isScheduleJobReadOnly } from '@/features/scheduling/types/schedule-job-context-actions.types'
import { buildScheduleJobSuggestCarersRequest } from '@/features/scheduling/utils/schedule-job-recommend-carers.util'
import { carerVisitFit, type CarerVisitFit } from '@/features/scheduling/utils/carer-visit-fit.util'
import { schedulingKeys } from '@/features/scheduling/keys'

const HOVER_DELAY_MS = 300

/** Fit of each carer row for the visit being pointed at or dragged; null when there is none. */
export const CarerVisitFitContext = React.createContext<ReadonlyMap<string, CarerVisitFit> | null>(null)

export function useCarerRowFit(employeeId: string | null | undefined): CarerVisitFit | null {
  const fits = React.useContext(CarerVisitFitContext)
  return (employeeId && fits?.get(employeeId)) || null
}

/**
 * S-2: resting the pointer on a visit, or dragging it, asks which of the carers on the board can take it.
 * One request per visit, kept for a minute.
 */
export function useCarerVisitFit(params: {
  enabled: boolean
  jobsById: ReadonlyMap<string, TimelineJob>
  employeeIds: string[]
  draggingJobId: string | null
}) {
  const { enabled, jobsById, employeeIds, draggingJobId } = params
  const [pointedJobId, setPointedJobId] = React.useState<string | null>(null)
  const timerRef = React.useRef<number | null>(null)

  const point = React.useCallback((jobId: string | null) => {
    if (timerRef.current != null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setPointedJobId(jobId), HOVER_DELAY_MS)
  }, [])
  React.useEffect(
    () => () => {
      if (timerRef.current != null) window.clearTimeout(timerRef.current)
    },
    [],
  )

  const onPointerOver = React.useCallback(
    (e: React.PointerEvent) => {
      const block = (e.target as Element).closest?.('[data-schedule-job-block]')
      point(block?.getAttribute('data-job-id') ?? null)
    },
    [point],
  )
  const onPointerLeave = React.useCallback(() => point(null), [point])

  const jobId = draggingJobId ?? pointedJobId
  const job = enabled && jobId ? jobsById.get(jobId) : undefined
  const active = job && !isScheduleJobReadOnly(job) ? job : undefined

  const query = useQuery({
    queryKey: [
      ...schedulingKeys.all(),
      'carer-visit-fit',
      active?.id,
      active?.scheduledStartDateTime,
      active?.scheduledEndDateTime,
      employeeIds.length,
    ],
    queryFn: () => {
      const body = buildScheduleJobSuggestCarersRequest(active!)
      return suggestVisitPlanCarers(active!.serviceUserId, {
        ...body,
        slotCode: body.slotCode as VisitPlanSlotCode,
        includeEmployeeIds: employeeIds,
      })
    },
    enabled: Boolean(active?.serviceUserId),
    staleTime: 60_000,
    retry: false,
  })

  const fits = React.useMemo(() => {
    if (!active || !query.data) return null
    const assigned = new Set((active.allocations ?? []).map(a => a.employee?.id))
    return new Map(
      query.data.candidates.filter(c => !assigned.has(c.employeeId)).map(c => [c.employeeId, carerVisitFit(c)]),
    )
  }, [active, query.data])

  return { fits, onPointerOver, onPointerLeave }
}
