import { apiJson } from '@/shared/api/api-client'

/** PAY1 (D42): statutory minimum wage rates by band and start date, and the pay card check. */
export type MinimumWageCategory = 'AGE_21_AND_OVER' | 'AGE_18_TO_20' | 'UNDER_18' | 'APPRENTICE'

export type MinimumWageRate = {
  id: string
  category: MinimumWageCategory
  effectiveFrom: string
  hourlyRate: number
  note: string | null
  inForce: boolean
}

export type MinimumWageRates = {
  categories: Array<{ value: MinimumWageCategory; label: string; currentRate: number }>
  rates: MinimumWageRate[]
  checkMode: 'WARN' | 'BLOCK' | 'OFF'
}

export type PayCardBelowMinimumWage = {
  id: string
  code: string
  name: string
  findings: Array<{ label: string; hourlyRate: number; requiredHourly: number; from: string; message: string }>
}

export type SaveMinimumWageRateBody = {
  category: MinimumWageCategory
  effectiveFrom: string
  hourlyRate: number
  note?: string | null
}

function unwrap<T>(res: unknown): T {
  const r = res as { data?: T }
  return (r && typeof r === 'object' && 'data' in r ? r.data : res) as T
}

const BASE = '/billing/minimum-wage-rates'

export async function fetchMinimumWageRates(): Promise<MinimumWageRates> {
  return unwrap<MinimumWageRates>(await apiJson(BASE))
}

export async function fetchPayCardsBelowMinimumWage(): Promise<PayCardBelowMinimumWage[]> {
  return unwrap<PayCardBelowMinimumWage[]>(await apiJson(`${BASE}/pay-cards-below`))
}

export async function createMinimumWageRate(body: SaveMinimumWageRateBody): Promise<unknown> {
  return apiJson(BASE, { method: 'POST', body: JSON.stringify(body) })
}

export async function updateMinimumWageRate(id: string, body: Partial<SaveMinimumWageRateBody>): Promise<unknown> {
  return apiJson(`${BASE}/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
}

export async function deleteMinimumWageRate(id: string): Promise<unknown> {
  return apiJson(`${BASE}/${id}`, { method: 'DELETE' })
}
