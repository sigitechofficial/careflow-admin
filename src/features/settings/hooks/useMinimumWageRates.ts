import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createMinimumWageRate,
  deleteMinimumWageRate,
  fetchMinimumWageRates,
  fetchPayCardsBelowMinimumWage,
  updateMinimumWageRate,
  type SaveMinimumWageRateBody,
} from '@/features/settings/api/minimum-wage-rates.api'

const KEY = ['settings', 'minimum-wage-rates'] as const

export function useMinimumWageRates() {
  return useQuery({ queryKey: KEY, queryFn: fetchMinimumWageRates })
}

export function usePayCardsBelowMinimumWage() {
  return useQuery({ queryKey: [...KEY, 'pay-cards-below'], queryFn: fetchPayCardsBelowMinimumWage })
}

function useRatesMutation<T>(fn: (input: T) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: KEY }) })
}

export function useCreateMinimumWageRate() {
  return useRatesMutation((body: SaveMinimumWageRateBody) => createMinimumWageRate(body))
}

export function useUpdateMinimumWageRate() {
  return useRatesMutation((input: { id: string; body: Partial<SaveMinimumWageRateBody> }) =>
    updateMinimumWageRate(input.id, input.body),
  )
}

export function useDeleteMinimumWageRate() {
  return useRatesMutation((id: string) => deleteMinimumWageRate(id))
}
