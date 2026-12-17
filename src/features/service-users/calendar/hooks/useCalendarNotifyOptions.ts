import { useQuery } from '@tanstack/react-query'
import { getApiBaseUrl } from '@/shared/lib/api-base'
import { getCalendarNotifyOptions } from '@/features/service-users/api/service-user-calendar.api'

/** CAL-2: who the event form's Notify boxes reach for this person. */
export function useCalendarNotifyOptions(serviceUserId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['service-users', serviceUserId, 'calendar', 'notify-options'],
    queryFn: () => getCalendarNotifyOptions(serviceUserId!),
    enabled: enabled && !!serviceUserId && !!getApiBaseUrl(),
    // A key worker may have just been added on the profile.
    staleTime: 0,
    // "Add one in Personal Details" opens another tab: show the new person on coming back.
    refetchOnWindowFocus: true,
  })
}
