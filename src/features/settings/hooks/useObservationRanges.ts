import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchObservationRanges,
  saveObservationRange,
  setObservationMultipleReadings,
  type SaveObservationRangeBody,
} from '@/features/settings/api/observation-ranges.api'

const KEY = ['settings', 'observation-ranges'] as const

export function useObservationRanges() {
  return useQuery({ queryKey: KEY, queryFn: fetchObservationRanges })
}

export function useSetObservationMultipleReadings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { observationTypeId: string; allowsMultipleReadings: boolean }) =>
      setObservationMultipleReadings(input.observationTypeId, input.allowsMultipleReadings),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}

export function useSaveObservationRange() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { observationTypeId: string; body: SaveObservationRangeBody }) =>
      saveObservationRange(input.observationTypeId, input.body),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}
