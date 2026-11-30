import { useQuery } from '@tanstack/react-query'
import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'

/**
 * My CQC actions in the CareFlow web app (API: careflow-api src/cqc-mock-inspection/cqc-mock-actions-my.controller.ts):
 * mock CQC inspection actions given to the signed-in member of staff ("Assign to" on an action).
 */
export type MyCqcAction = {
  id: string
  title: string
  detail: string | null
  /** The check (question) the action came from. */
  checkText: string | null
  dueAt: string | null
  status: 'OPEN' | 'DONE'
  completedAt: string | null
  statement: { code: string; title: string } | null
  inspection: { id: string; title: string }
}

export type MyCqcActionsPayload = {
  /** False when this login is not matched to a staff record (same email). */
  linked: boolean
  openCount?: number
  items: MyCqcAction[]
}

export function useMyCqcActions() {
  return useQuery({
    queryKey: ['cqc-mock-inspections', 'my-actions'] as const,
    queryFn: async () => (await apiJson<ApiEnvelope<MyCqcActionsPayload>>('/my-cqc-actions', { method: 'GET' })).data,
  })
}
