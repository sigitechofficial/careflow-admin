import * as React from 'react'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { serviceUserKeys } from '@/features/service-users/keys'
import { schedulingKeys } from '@/features/scheduling/keys'
import type { SuspendVisitPlanPayload, EndVisitPlanPayload } from '@/features/service-users/visit-plan/api'
import {
  activateServiceUserVisitPlan,
  createServiceUserVisitPlan,
  endServiceUserVisitPlan,
  fetchActiveServiceUserVisitPlan,
  fetchServiceUserVisitPlans,
  fetchWorkingServiceUserVisitPlan,
  generateScheduleFromVisitPlan,
  prefillVisitPlanFromDomCare,
  previewVisitPlanWeeklyHours,
  suspendServiceUserVisitPlan,
  updateServiceUserVisitPlan,
  type VisitPlanSlotInput,
} from '@/features/service-users/visit-plan/api'
import { fetchAcceptedCarePlans } from '@/features/service-users/initial-assessment/api'
import type { AcceptedCarePlanItem } from '@/features/service-users/initial-assessment/api'
import { initialAssessmentKeys } from '@/features/service-users/initial-assessment/keys'
import type { ServiceUserVisitPlan, VisitPlanSlot } from '@/features/service-users/visit-plan/types'
import {
  parseWeeklyContractedHours,
  visitPlanWeeklyPlannedMinutes,
} from '@/features/service-users/visit-plan/visit-plan-weekly-hours.util'

export type VisitPlanContractContext = {
  contractedHours: number | null
  slots: VisitPlanSlot[]
  plannedMinutes: number
}

function mergePlanIntoList(list: ServiceUserVisitPlan[] | undefined, plan: ServiceUserVisitPlan) {
  const rows = Array.isArray(list) ? list : []
  const idx = rows.findIndex((p) => p.id === plan.id)
  if (idx < 0) return [plan, ...rows]
  const next = [...rows]
  next[idx] = plan
  return next
}

export function useServiceUserVisitPlans(serviceUserId: string) {
  return useQuery({
    queryKey: serviceUserKeys.visitPlans(serviceUserId),
    queryFn: () => fetchServiceUserVisitPlans(serviceUserId),
    enabled: Boolean(serviceUserId),
  })
}

export function useActiveServiceUserVisitPlan(serviceUserId: string) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: serviceUserKeys.visitPlanActive(serviceUserId),
    queryFn: async () => {
      const active = await fetchActiveServiceUserVisitPlan(serviceUserId)
      const cachedPlans = qc.getQueryData<ServiceUserVisitPlan[]>(serviceUserKeys.visitPlans(serviceUserId))
      if (cachedPlans && cachedPlans.length === 0) return null
      if (active?.id && cachedPlans && !cachedPlans.some((p) => p.id === active.id)) return null
      return active
    },
    enabled: Boolean(serviceUserId),
  })
}

/** Active plan first; otherwise suspended or draft (for overview / hours checks). */
export function useWorkingServiceUserVisitPlan(serviceUserId: string) {
  return useQuery({
    queryKey: serviceUserKeys.visitPlanWorking(serviceUserId),
    queryFn: () => fetchWorkingServiceUserVisitPlan(serviceUserId),
    enabled: Boolean(serviceUserId),
    staleTime: 60_000,
  })
}

export function useVisitPlanContractByServiceUser(serviceUserIds: string[]) {
  const uniqueIds = [...new Set(serviceUserIds.filter(Boolean))]
  const queries = useQueries({
    queries: uniqueIds.map((serviceUserId) => ({
      queryKey: serviceUserKeys.visitPlanWorking(serviceUserId),
      queryFn: () => fetchWorkingServiceUserVisitPlan(serviceUserId),
      enabled: Boolean(serviceUserId),
      staleTime: 60_000,
    })),
  })

  return React.useMemo(() => {
    const map = new Map<string, VisitPlanContractContext>()
    for (const query of queries) {
      const plan = query.data
      if (!plan) continue
      const slots = plan.slots ?? []
      map.set(plan.serviceUserId, {
        contractedHours: parseWeeklyContractedHours(plan.weeklyContractedHours),
        slots,
        plannedMinutes: visitPlanWeeklyPlannedMinutes(slots),
      })
    }
    return map
  }, [queries])
}

export function useVisitPlanContractedHoursByServiceUser(serviceUserIds: string[]) {
  const contractByServiceUser = useVisitPlanContractByServiceUser(serviceUserIds)
  return React.useMemo(() => {
    const map = new Map<string, number>()
    for (const [serviceUserId, context] of contractByServiceUser) {
      if (context.contractedHours != null) map.set(serviceUserId, context.contractedHours)
    }
    return map
  }, [contractByServiceUser])
}

export function useAcceptedCarePlansByServiceUser(serviceUserIds: string[]) {
  const uniqueIds = [...new Set(serviceUserIds.filter(Boolean))]
  const queries = useQueries({
    queries: uniqueIds.map((serviceUserId) => ({
      queryKey: initialAssessmentKeys.acceptedCarePlans(serviceUserId),
      queryFn: () => fetchAcceptedCarePlans(serviceUserId),
      enabled: Boolean(serviceUserId),
      staleTime: 60_000,
    })),
  })

  return React.useMemo(() => {
    const map = new Map<string, AcceptedCarePlanItem[]>()
    for (let i = 0; i < uniqueIds.length; i++) {
      const serviceUserId = uniqueIds[i]!
      const items = queries[i]?.data?.items
      if (items?.length) map.set(serviceUserId, items)
    }
    return map
  }, [queries, uniqueIds])
}

export function useServiceUserVisitPlanMutations(serviceUserId: string) {
  const qc = useQueryClient()
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: serviceUserKeys.visitPlans(serviceUserId) })
    void qc.invalidateQueries({ queryKey: serviceUserKeys.visitPlanActive(serviceUserId) })
    void qc.invalidateQueries({ queryKey: serviceUserKeys.visitPlanWorking(serviceUserId) })
    // Weekly contracted hours are copied to DOM Care on save.
    void qc.invalidateQueries({ queryKey: serviceUserKeys.domCare(serviceUserId) })
  }

  const create = useMutation({
    mutationFn: (body: Parameters<typeof createServiceUserVisitPlan>[1]) =>
      createServiceUserVisitPlan(serviceUserId, body),
    onSuccess: (plan: ServiceUserVisitPlan) => {
      qc.setQueryData(serviceUserKeys.visitPlans(serviceUserId), (old: ServiceUserVisitPlan[] | undefined) =>
        mergePlanIntoList(old, plan),
      )
      invalidate()
    },
  })

  const update = useMutation({
    mutationFn: ({ planId, ...body }: Parameters<typeof updateServiceUserVisitPlan>[2] & { planId: string }) =>
      updateServiceUserVisitPlan(serviceUserId, planId, body),
    onSuccess: (result) => {
      const plan = result.plan
      qc.setQueryData(serviceUserKeys.visitPlans(serviceUserId), (old: ServiceUserVisitPlan[] | undefined) =>
        mergePlanIntoList(old, plan),
      )
      if (plan.status === 'ACTIVE') {
        qc.setQueryData(serviceUserKeys.visitPlanActive(serviceUserId), plan)
      }
      invalidate()
      void qc.invalidateQueries({ queryKey: schedulingKeys.all() })
      void qc.invalidateQueries({ queryKey: ['hours-approvals'] })
    },
  })

  const activate = useMutation({
    mutationFn: ({
      planId,
      reactivationReason,
      cancelEndedPlanJobs,
      overrideReason,
      quotedHoursOverrideReason,
      careStartsOn,
    }: {
      planId: string
      /** Draft only: the day care starts (YYYY-MM-DD). */
      careStartsOn?: string
      reactivationReason?: string
      cancelEndedPlanJobs?: boolean
      /** RP-12: manager override of unmet care-start checks (recorded and audited). */
      overrideReason?: string
      /** RP-14: manager reason for activating above the accepted quote's weekly hours (audited). */
      quotedHoursOverrideReason?: string
    }) =>
      activateServiceUserVisitPlan(serviceUserId, planId, {
        reactivationReason,
        cancelEndedPlanJobs,
        ...(overrideReason ? { overrideReason } : {}),
        ...(quotedHoursOverrideReason ? { quotedHoursOverrideReason } : {}),
        ...(careStartsOn ? { careStartsOn } : {}),
      }),
    onSuccess: invalidate,
  })

  const suspend = useMutation({
    mutationFn: ({
      planId,
      ...body
    }: {
      planId: string
    } & SuspendVisitPlanPayload) =>
      suspendServiceUserVisitPlan(serviceUserId, planId, body),
    onSuccess: () => {
      invalidate()
      void qc.invalidateQueries({ queryKey: schedulingKeys.all() })
    },
  })

  const end = useMutation({
    mutationFn: ({
      planId,
      ...body
    }: {
      planId: string
    } & EndVisitPlanPayload) => endServiceUserVisitPlan(serviceUserId, planId, body),
    onSuccess: () => {
      invalidate()
      void qc.invalidateQueries({ queryKey: schedulingKeys.all() })
    },
  })

  const prefillDomCare = useMutation({
    mutationFn: (planId: string) => prefillVisitPlanFromDomCare(serviceUserId, planId),
    onSuccess: invalidate,
  })

  const generateSchedule = useMutation({
    mutationFn: ({
      planId,
      ...body
    }: {
      planId: string
      fromDate: string
      toDate: string
      scheduleAreaId?: string | null
      backfillDays?: number
      backfillOnly?: boolean
      respectWorkingPatternOnSync?: boolean
    }) =>
      generateScheduleFromVisitPlan(serviceUserId, planId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: schedulingKeys.all() })
    },
  })

  return { create, update, activate, suspend, end, prefillDomCare, generateSchedule }
}

/**
 * Server count of weekly visit hours for the schedule being edited (busiest of the next weeks),
 * against the service user's weekly contracted hours. Waits a moment after typing stops.
 */
export function useVisitPlanWeeklyHoursPreview(
  serviceUserId: string,
  planId: string | null | undefined,
  slots: VisitPlanSlotInput[],
) {
  const key = JSON.stringify(slots)
  const [debouncedKey, setDebouncedKey] = React.useState(key)
  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedKey(key), 400)
    return () => window.clearTimeout(t)
  }, [key])
  return useQuery({
    queryKey: [...serviceUserKeys.visitPlans(serviceUserId), 'weekly-hours', planId ?? '', debouncedKey],
    queryFn: ({ signal }) =>
      previewVisitPlanWeeklyHours(serviceUserId, planId!, JSON.parse(debouncedKey) as VisitPlanSlotInput[], {
        signal,
      }),
    enabled: Boolean(serviceUserId && planId),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
}
