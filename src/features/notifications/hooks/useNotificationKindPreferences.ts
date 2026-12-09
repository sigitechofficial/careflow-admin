import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'

/** One alert kind with this user's choices (GET /notification-preferences/kinds). */
export type NotificationKindPreferenceRow = {
  kind: string
  label: string
  group: string
  description: string
  safetyCritical: boolean
  /** Off for everyone in Settings › Alerts. */
  organisationEnabled: boolean
  channels: Array<'EMAIL' | 'TEXT'>
  inAppEnabled: boolean
  soundEnabled: boolean
  emailEnabled: boolean
  smsEnabled: boolean
}

const KEY = ['notification-preferences', 'kinds'] as const

export function useNotificationKindPreferences(options?: { enabled?: boolean }) {
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: KEY,
    queryFn: async () =>
      (await apiJson<ApiEnvelope<NotificationKindPreferenceRow[]>>('/notification-preferences/kinds', { method: 'GET' })).data,
    enabled: options?.enabled ?? true,
  })
  const m = useMutation({
    mutationFn: async (rows: NotificationKindPreferenceRow[]) =>
      (
        await apiJson<ApiEnvelope<NotificationKindPreferenceRow[]>>('/notification-preferences/kinds', {
          method: 'PATCH',
          body: JSON.stringify({
            preferences: rows.map(r => ({
              kind: r.kind,
              inAppEnabled: r.inAppEnabled,
              soundEnabled: r.soundEnabled,
              ...(r.channels.includes('EMAIL') ? { emailEnabled: r.emailEnabled } : {}),
              ...(r.channels.includes('TEXT') ? { smsEnabled: r.smsEnabled } : {}),
            })),
          }),
        })
      ).data,
    onSuccess: data => qc.setQueryData(KEY, data),
  })
  return { ...q, updateKindPreferences: m.mutateAsync, updatingKinds: m.isPending }
}
