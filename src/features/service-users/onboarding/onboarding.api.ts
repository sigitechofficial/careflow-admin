import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'

/** RP-16: onboarding stage, derived by the API from the enquiry, conversion and care-start readiness. */
export type OnboardingStepCode = 'ENQUIRY' | 'CONVERTED' | 'ASSESSMENT' | 'FUNDING' | 'CHARGE_CARD' | 'CARE_PLAN' | 'ACTIVE'

export type OnboardingStep = {
  code: OnboardingStepCode
  label: string
  state: 'DONE' | 'CURRENT' | 'TODO' | 'OVERRIDDEN' | 'NOT_CHECKED' | 'WARNING'
  detail: string
  fix: { tab: string; label: string } | null
}

export type OnboardingState = {
  serviceUserId: string
  name: string
  status: { code: string | null; name: string | null }
  stage: OnboardingStepCode
  stageLabel: string
  complete: boolean
  steps: OnboardingStep[]
  blockers: string[]
  since: string
  daysInStage: number
  owner: { id: string | null; name: string | null }
  enquiry: { id: string; referenceNumber: string } | null
  sideEffects: Array<{ id: string; label: string; status: 'PENDING' | 'DONE' | 'FAILED'; lastError: string | null }>
}

export type OnboardingQueueRow = OnboardingState & { branch: { id: string | null; name: string | null } }

export const ONBOARDING_STAGES: Array<{ code: OnboardingStepCode; label: string }> = [
  { code: 'ASSESSMENT', label: 'Assessment' },
  { code: 'FUNDING', label: 'Funding' },
  { code: 'CHARGE_CARD', label: 'Charge card' },
  { code: 'CARE_PLAN', label: 'Care plan' },
  { code: 'ACTIVE', label: 'Make active' },
]

export async function fetchOnboarding(serviceUserId: string): Promise<OnboardingState> {
  const res = await apiJson<ApiEnvelope<OnboardingState>>(`/service-users/${serviceUserId}/onboarding`, { method: 'GET' })
  return res.data as OnboardingState
}

export async function fetchOnboardingQueue(params: { locationId?: string; stage?: string; ownerId?: string }) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => Boolean(v)) as Array<[string, string]>).toString()
  const res = await apiJson<ApiEnvelope<OnboardingQueueRow[]> & { meta?: { total: number; byStage: Record<string, number> } }>(
    `/onboarding/queue${q ? `?${q}` : ''}`,
    { method: 'GET' },
  )
  return { rows: (res.data ?? []) as OnboardingQueueRow[], byStage: res.meta?.byStage ?? {} }
}

/** Retry a conversion step that did not complete (RP-13). */
export async function retryConversionStep(enquiryId: string, effectId: string) {
  return apiJson<ApiEnvelope<unknown>>(`/crm/enquiries/${enquiryId}/side-effects/${effectId}/retry`, { method: 'POST' })
}
