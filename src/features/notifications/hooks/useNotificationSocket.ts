import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/features/auth/store'
import { useToastStore } from '@/store/toast.store'
import {
  canUseNotificationSocket,
  connectNotificationSocket,
  disconnectNotificationSocket,
} from '@/features/notifications/socket/notifications.socket'
import type { NotificationNewEvent, NotificationSeverity } from '@/features/notifications/types/notification.types'
import { useNotificationSound } from '@/features/notifications/hooks/useNotificationSound'
import { ecmKeys } from '@/features/ecm/keys'
import { useUrgentOfficeAlertStore } from '@/features/ecm/store/urgent-office-alert.store'
import { notificationRingsOffice } from '@/features/ecm/utils/ecm-urgent-alert.util'
import { urgentDialogAlertFromNotification } from '@/features/ecm/utils/ecm-urgent-dialog.util'
import { schedulingKeys } from '@/features/scheduling/keys'
import { surveyKeys } from '@/features/surveys/keys'
import { notificationDeepLink } from '@/features/notifications/utils/notification-deep-link'

function severityToToastVariant(
  s: NotificationSeverity,
): 'default' | 'success' | 'warning' | 'destructive' {
  switch (s) {
    case 'SUCCESS':
      return 'success'
    case 'WARNING':
      return 'warning'
    case 'ERROR':
    case 'CRITICAL':
      return 'destructive'
    default:
      return 'default'
  }
}

export function useNotificationSocket() {
  const qc = useQueryClient()
  const token = useAuthStore(s => s.accessToken)
  const user = useAuthStore(s => s.user)
  const isAuthed = useAuthStore(s => s.isAuthenticated())
  const can = useAuthStore(s => s.can('notifications.read'))
  const { tryPlay } = useNotificationSound()

  useEffect(() => {
    const ok =
      !!token &&
      isAuthed &&
      canUseNotificationSocket(user?.role) &&
      can &&
      !!useAuthStore.getState().user
    if (!ok) {
      disconnectNotificationSocket()
      return
    }
    const socket = connectNotificationSocket(token)
    if (!socket) return

    const onNew = (payload: NotificationNewEvent) => {
      void qc.invalidateQueries({ queryKey: ['notifications'], exact: false })
      void qc.invalidateQueries({ queryKey: ['notifications', 'unread-count'] })
      void qc.invalidateQueries({ queryKey: schedulingKeys.all() })
      // A survey closed at its end date: pages showing it refetch.
      if (payload.metadata?.eventType === 'SURVEY_CLOSED_AT_END_DATE') {
        void qc.invalidateQueries({ queryKey: surveyKeys.all() })
      }
      // The server decides what rings (metadata.urgent); kind lists only as a fallback.
      const urgent = notificationRingsOffice(payload.metadata)
      if (urgent) {
        void qc.invalidateQueries({ queryKey: ecmKeys.all })
      }
      const dialogAlert = urgentDialogAlertFromNotification(payload)
      if (dialogAlert) {
        useUrgentOfficeAlertStore.getState().enqueue(dialogAlert)
      }

      const prefs = qc.getQueryData<Array<{ type: string; soundEnabled: boolean }>>(['notification-preferences'])
      const row = prefs?.find(p => p.type === payload.type)
      const soundEnabled = row?.soundEnabled ?? true
      const href = notificationDeepLink(payload)

      useToastStore.getState().push({
        title: payload.title,
        description: payload.message,
        variant: severityToToastVariant(payload.severity),
        href: href ?? undefined,
        duration: 5000,
      })
      void tryPlay(payload.severity, {
        playSound: payload.playSound && soundEnabled,
        urgentRing: urgent,
      })
    }

    const onUnread = (p: { count: number }) => {
      qc.setQueryData(['notifications', 'unread-count'], p.count)
    }

    const onMutate = () => {
      void qc.invalidateQueries({ queryKey: ['notifications'], exact: false })
      void qc.invalidateQueries({ queryKey: ['notifications', 'unread-count'] })
    }

    socket.on('notification:new', onNew)
    socket.on('notification:unread-count', onUnread)
    socket.on('notification:read', onMutate)
    socket.on('notification:read-all', onMutate)
    socket.on('notification:dismissed', onMutate)
    // The condition behind an alert no longer holds: it shows as resolved, and the visit pages refresh.
    const onResolved = () => {
      onMutate()
      void qc.invalidateQueries({ queryKey: ecmKeys.all })
    }
    socket.on('notification:resolved', onResolved)
    socket.on('notification:handled', onMutate)

    return () => {
      socket.off('notification:new', onNew)
      socket.off('notification:unread-count', onUnread)
      socket.off('notification:read', onMutate)
      socket.off('notification:read-all', onMutate)
      socket.off('notification:dismissed', onMutate)
      socket.off('notification:resolved', onResolved)
      socket.off('notification:handled', onMutate)
      disconnectNotificationSocket()
    }
  }, [token, isAuthed, user?.role, can, qc, tryPlay])
}
