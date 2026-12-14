import { apiJson } from '@/shared/api/api-client'

/** OB-V1 / OB-V2 (D40): the ranges that grade observations, guide the carer app and refuse impossible readings. */
export type ObservationRangeField = 'value' | 'systolic' | 'diastolic'

export type ObservationRange = {
  id: string
  field: ObservationRangeField
  normalLow: number | null
  normalHigh: number | null
  criticalLow: number | null
  criticalHigh: number | null
  acceptedLow: number | null
  acceptedHigh: number | null
  source: string | null
  updatedAt: string
}

export type ObservationRangeType = {
  observationTypeId: string
  code: string
  name: string
  unit: string | null
  /** FL2 (D41): carers can record this more than once in a visit. */
  allowsMultipleReadings: boolean
  ranges: ObservationRange[]
}

export type SaveObservationRangeBody = Omit<ObservationRange, 'id' | 'source' | 'updatedAt'>

function unwrap<T>(res: unknown): T {
  const r = res as { data?: T }
  return (r && typeof r === 'object' && 'data' in r ? r.data : res) as T
}

export async function fetchObservationRanges(): Promise<ObservationRangeType[]> {
  return unwrap<ObservationRangeType[]>(await apiJson('/settings/observation-ranges'))
}

export async function setObservationMultipleReadings(
  observationTypeId: string,
  allowsMultipleReadings: boolean,
): Promise<{ observationTypeId: string; allowsMultipleReadings: boolean }> {
  return unwrap(
    await apiJson(`/settings/observation-ranges/${observationTypeId}/multiple-readings`, {
      method: 'PUT',
      body: JSON.stringify({ allowsMultipleReadings }),
    }),
  )
}

export async function saveObservationRange(
  observationTypeId: string,
  body: SaveObservationRangeBody,
): Promise<ObservationRange> {
  return unwrap<ObservationRange>(
    await apiJson(`/settings/observation-ranges/${observationTypeId}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  )
}
