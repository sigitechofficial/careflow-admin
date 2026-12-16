import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchDoseExceptions,
  fetchDoseReport,
  fetchMarCompletion,
  fetchMedicationOverview,
  fetchMedicationPeople,
  fetchStockMovements,
  reviewDose,
  type DoseExceptionStatus,
  type MedicationPeopleFilter,
} from '@/features/emar/api/emar.api'

export type {
  AdministeredDose,
  DoseException,
  DoseExceptionList,
  DoseExceptionStatus,
  DoseStatus,
  MarCompletion,
  MedicationOverview,
  MedicationPeopleFilter,
  MedicationPerson,
  StockMovement,
  SupportLevelBucket,
  StockMovementType,
} from '@/features/emar/api/emar.api'

export const medicationKeys = {
  all: ['medication-module'] as const,
  overview: (loc: string | null | undefined, days: number) => [...medicationKeys.all, 'overview', loc ?? null, days] as const,
  exceptions: (p: object) => [...medicationKeys.all, 'exceptions', p] as const,
  report: (kind: string, p: object) => [...medicationKeys.all, 'report', kind, p] as const,
  marCompletion: (loc: string | null | undefined, days: number) => [...medicationKeys.all, 'mar-completion', loc ?? null, days] as const,
  people: (p: object) => [...medicationKeys.all, 'people', p] as const,
  stock: (p: object) => [...medicationKeys.all, 'stock', p] as const,
}

/** Medication module dashboard figures (last `days` days). Refreshes every minute. */
export function useMedicationOverview(locationId: string | null | undefined, days: number, enabled: boolean) {
  return useQuery({
    queryKey: medicationKeys.overview(locationId, days),
    queryFn: ({ signal }) => fetchMedicationOverview({ days, locationId }, signal),
    enabled,
    refetchInterval: 60_000,
    staleTime: 30_000,
  })
}

/** Due doses against the MAR; worked out on the server from every visit, so not refetched every minute. */
export function useMarCompletion(locationId: string | null | undefined, days = 30, enabled = true) {
  return useQuery({
    queryKey: medicationKeys.marCompletion(locationId, days),
    queryFn: ({ signal }) => fetchMarCompletion({ days, locationId }, signal),
    enabled,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  })
}

/** Everyone on medication with their support level and review dates. */
export function useMedicationPeople(params: { locationId?: string | null; filter?: MedicationPeopleFilter }) {
  return useQuery({
    queryKey: medicationKeys.people(params),
    queryFn: ({ signal }) => fetchMedicationPeople(params, signal),
    placeholderData: keepPreviousData,
  })
}

export function useDoseExceptions(params: {
  dateFrom: string
  dateTo: string
  locationId?: string | null
  status?: DoseExceptionStatus
  unreviewedOnly?: boolean
}) {
  const p = { ...params, limit: 200 }
  return useQuery({
    queryKey: medicationKeys.exceptions(p),
    queryFn: ({ signal }) => fetchDoseExceptions(p, signal),
    placeholderData: keepPreviousData,
  })
}

export function useDoseReport(
  kind: 'administered' | 'late-administrations',
  params: { dateFrom: string; dateTo: string; page: number; limit: number },
) {
  return useQuery({
    queryKey: medicationKeys.report(kind, params),
    queryFn: ({ signal }) => fetchDoseReport(kind, params, signal),
    placeholderData: keepPreviousData,
  })
}

export function useStockMovements(params: { dateFrom: string; dateTo: string }) {
  return useQuery({
    queryKey: medicationKeys.stock(params),
    queryFn: ({ signal }) => fetchStockMovements(params, signal),
    placeholderData: keepPreviousData,
  })
}

/** Mark a missed / refused / not given / held dose as reviewed by a manager. */
export function useReviewDose() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { serviceUserId: string; eventId: string; notes?: string }) => reviewDose(v.serviceUserId, v.eventId, v.notes),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: medicationKeys.all })
      void qc.invalidateQueries({ queryKey: ['home-signals'] })
    },
  })
}
