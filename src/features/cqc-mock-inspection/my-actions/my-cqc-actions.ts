import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
  /** The action as a whole: DONE once everyone assigned has marked it done (or the office did). */
  status: 'OPEN' | 'DONE'
  completedAt: string | null
  /** My own "done", with what I wrote; null until I mark my part done. */
  /** recordedBy: the office user who marked it done for me (null when I did). */
  myCompletion: { note: string; completedAt: string; recordedBy?: string | null } | null
  /** How many of the staff assigned to it have marked it done, out of how many. */
  doneCount: number
  assignedCount: number
  statement: { code: string; title: string; keyQuestion: string } | null
  inspection: { id: string; title: string }
  /** Who gave the action (its owner, else who added it): the person to tell when it is done. */
  givenBy: string | null
}

export type MyCqcActionsPayload = {
  /** False when this login is not matched to a staff record (same email). */
  linked: boolean
  openCount?: number
  items: MyCqcAction[]
}

const MY_ACTIONS_KEY = ['cqc-mock-inspections', 'my-actions'] as const

export function useMyCqcActions() {
  return useQuery({
    queryKey: MY_ACTIONS_KEY,
    queryFn: async () => (await apiJson<ApiEnvelope<MyCqcActionsPayload>>('/my-cqc-actions', { method: 'GET' })).data,
  })
}

/** Mark one of my actions done, saying what I did. */
export function useCompleteMyCqcAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ actionId, note }: { actionId: string; note: string }) =>
      (
        await apiJson<ApiEnvelope<{ actionDone: boolean; doneCount: number; assignedCount: number }>>(
          `/my-cqc-actions/${actionId}/done`,
          { method: 'POST', body: JSON.stringify({ note }) },
        )
      ).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: MY_ACTIONS_KEY }),
  })
}
