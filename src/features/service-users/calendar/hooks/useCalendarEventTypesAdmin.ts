import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiBaseUrl } from '@/shared/lib/api-base'
import { useAuthStore } from '@/features/auth/store'
import {
  createCalendarEventType,
  getAllCalendarEventTypes,
  updateCalendarEventType,
} from '@/features/service-users/api/service-user-calendar.api'
import type { CalendarEventTypePayload } from '../types/service-user-calendar.types'

const ADMIN_KEY = ['calendar-event-types', 'all'] as const

/** Settings › Calendar event types: all types, switched off ones included. */
export function useAllCalendarEventTypes() {
  const hasApi = !!getApiBaseUrl()
  const can = useAuthStore(s => s.can('service_users.calendar_event_types.read'))
  return useQuery({ queryKey: ADMIN_KEY, queryFn: getAllCalendarEventTypes, enabled: hasApi && can })
}

export function useCalendarEventTypeMutations() {
  const qc = useQueryClient()
  // The calendar's type list, its events (type colour and "Carers see this") and this page all change.
  const invalidate = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['calendar-event-types'] }),
      qc.invalidateQueries({ queryKey: ['service-users-calendar'] }),
      qc.invalidateQueries({ predicate: q => q.queryKey[0] === 'service-users' && q.queryKey[2] === 'calendar' }),
    ])
  }
  const create = useMutation({
    mutationFn: (payload: CalendarEventTypePayload) => createCalendarEventType(payload),
    onSuccess: invalidate,
  })
  const update = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<CalendarEventTypePayload> }) =>
      updateCalendarEventType(id, payload),
    onSuccess: invalidate,
  })
  return { create, update }
}
