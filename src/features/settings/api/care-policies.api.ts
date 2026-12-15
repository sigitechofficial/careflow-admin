import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import { settingsKeys } from '@/features/settings/keys'

/** RC14 care policies: rules the office sets per organisation, branch or client. */
export type CarePolicyLevel = 'ORGANISATION' | 'BRANCH' | 'SERVICE_USER'
export type CarePolicySource = CarePolicyLevel | 'DEFAULT'
export type CarePolicyOption = { value: string; label: string }

export type CareAlertRouteValue = {
  tier: 'URGENT' | 'BELL' | 'DIGEST' | 'NONE'
  carerAction: 'NONE' | 'CALL_OFFICE' | 'CALL_111' | 'CALL_999'
  dialog: boolean
}
export type IncidentLookbackValue = {
  mode: 'IN_PROGRESS' | 'TODAY' | 'LAST_DAYS'
  days: number
}

/** TK7: one reason a task was partial or declined. */
export type TaskOutcomeReasonValue = {
  code: string
  label: string
  needsNote: boolean
  active: boolean
}

type RuleBase = {
  key: string
  group: string
  label: string
  description: string
  levels: CarePolicyLevel[]
  decision: string
  appliesWhen?: string
}

export type CarePolicyRule =
  | (RuleBase & {
      kind: 'alertRoute'
      default: CareAlertRouteValue
      minTier: CareAlertRouteValue['tier']
      tierOptions: CarePolicyOption[]
      carerActionOptions: CarePolicyOption[]
    })
  | (RuleBase & {
      kind: 'number'
      default: number | null
      min: number
      max: number
      unit: string
      allowOff: boolean
    })
  | (RuleBase & {
      kind: 'incidentLookback'
      default: IncidentLookbackValue
      modeOptions: CarePolicyOption[]
    })
  | (RuleBase & {
      kind: 'choice'
      default: string
      options: CarePolicyOption[]
    })
  | (RuleBase & {
      /** Any number of the options (HR-2). */
      kind: 'multiChoice'
      default: string[]
      options: CarePolicyOption[]
    })
  | (RuleBase & {
      kind: 'reasonList'
      default: TaskOutcomeReasonValue[]
      maxItems: number
    })

export type CarePolicyResolved = {
  key: string
  value: unknown
  source: CarePolicySource
}

export type CarePolicyRow = {
  rule: CarePolicyRule
  ownValue: unknown
  isSetHere: boolean
  inherited: CarePolicyResolved
  effective: CarePolicyResolved
}

export type CarePoliciesList = {
  groups: Record<string, string>
  rules: CarePolicyRow[]
}

function scopeQuery(level: CarePolicyLevel, scopeId?: string | null): string {
  const q = new URLSearchParams({ level })
  if (scopeId) q.set('scopeId', scopeId)
  return q.toString()
}

export async function fetchCarePolicies(
  level: CarePolicyLevel,
  scopeId?: string | null,
  init?: RequestInit,
): Promise<CarePoliciesList> {
  const res = await apiJson<ApiEnvelope<CarePoliciesList>>(
    `/care-policies?${scopeQuery(level, scopeId)}`,
    { method: 'GET', ...init },
  )
  return res.data
}

export async function setCarePolicy(
  key: string,
  level: CarePolicyLevel,
  scopeId: string | null | undefined,
  value: unknown,
): Promise<CarePolicyResolved> {
  const res = await apiJson<ApiEnvelope<CarePolicyResolved>>(
    `/care-policies/${encodeURIComponent(key)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ level, ...(scopeId ? { scopeId } : {}), value }),
    },
  )
  return res.data
}

export async function clearCarePolicy(
  key: string,
  level: CarePolicyLevel,
  scopeId?: string | null,
): Promise<CarePolicyResolved> {
  const res = await apiJson<ApiEnvelope<CarePolicyResolved>>(
    `/care-policies/${encodeURIComponent(key)}?${scopeQuery(level, scopeId)}`,
    { method: 'DELETE' },
  )
  return res.data
}

export function useCarePolicies(level: CarePolicyLevel, scopeId?: string | null) {
  return useQuery({
    queryKey: settingsKeys.carePolicies(level, scopeId ?? null),
    queryFn: ({ signal }) => fetchCarePolicies(level, scopeId, { signal }),
    enabled: level === 'ORGANISATION' || Boolean(scopeId),
    staleTime: 30_000,
  })
}

/** Set or reset a rule; every level's list is refreshed (inherited values change too). */
export function useSaveCarePolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      key: string
      level: CarePolicyLevel
      scopeId?: string | null
      value?: unknown
      reset?: boolean
    }) =>
      input.reset
        ? clearCarePolicy(input.key, input.level, input.scopeId)
        : setCarePolicy(input.key, input.level, input.scopeId, input.value),
    onSuccess: () => qc.invalidateQueries({ queryKey: settingsKeys.carePoliciesAll() }),
  })
}

export const CARE_POLICY_SOURCE_LABEL: Record<CarePolicySource, string> = {
  DEFAULT: 'the default',
  ORGANISATION: 'the organisation setting',
  BRANCH: 'the branch setting',
  SERVICE_USER: "this client's setting",
}
