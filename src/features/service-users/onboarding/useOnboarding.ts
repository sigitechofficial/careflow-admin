import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchOnboarding, fetchOnboardingQueue, retryConversionStep } from './onboarding.api'

export const onboardingKeys = {
  person: (id: string) => ['service-users', 'onboarding', id] as const,
  queue: (p: Record<string, string | undefined>) => ['service-users', 'onboarding-queue', p] as const,
}

export function useOnboarding(serviceUserId: string | undefined) {
  return useQuery({ queryKey: onboardingKeys.person(serviceUserId ?? ''), queryFn: () => fetchOnboarding(serviceUserId as string), enabled: Boolean(serviceUserId) })
}

export function useOnboardingQueue(params: { locationId?: string; stage?: string; ownerId?: string }) {
  return useQuery({ queryKey: onboardingKeys.queue(params), queryFn: () => fetchOnboardingQueue(params) })
}

export function useRetryConversionStep() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ enquiryId, effectId }: { enquiryId: string; effectId: string }) => retryConversionStep(enquiryId, effectId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['service-users'] }),
  })
}
