import { useState } from 'react'
import { NotificationItem } from '@/features/notifications/components/NotificationItem'
import type { NotificationListItem } from '@/features/notifications/types/notification.types'
import { groupNotifications, type NotificationGroup } from '@/features/notifications/utils/notification-grouping'

type Props = {
  items: NotificationListItem[]
  loading?: boolean
  error?: Error | null
  onMarkRead: (id: string) => void
  onDismiss: (id: string) => void
  onOpen?: (item: NotificationListItem) => void
}

function earlierLabel(group: NotificationGroup): string {
  const n = group.earlier.length
  const about = group.head.subjectType === 'ScheduledJob' ? ' about this visit' : ''
  return `${n} earlier alert${n === 1 ? '' : 's'}${about}`
}

/** One visit (or request) = one entry: its current alert, with the earlier ones folded underneath. */
function NotificationGroupRow({ group, onMarkRead, onDismiss, onOpen }: { group: NotificationGroup } & Omit<Props, 'items' | 'loading' | 'error'>) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-col">
      <NotificationItem item={group.head} onMarkRead={onMarkRead} onDismiss={onDismiss} onOpen={onOpen} />
      {group.earlier.length ? (
        <>
          <button
            type="button"
            className="ml-6 self-start text-[10px] text-muted-foreground underline-offset-2 hover:underline"
            aria-expanded={open}
            onClick={() => setOpen(v => !v)}
          >
            {open ? 'Hide' : 'Show'} {earlierLabel(group)}
          </button>
          {open ? (
            <div className="ml-4 flex flex-col gap-1 border-l border-border pl-2">
              {group.earlier.map(n => (
                <NotificationItem key={n.id} item={n} onMarkRead={onMarkRead} onDismiss={onDismiss} onOpen={onOpen} />
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

export function NotificationList({ items, loading, error, onMarkRead, onDismiss, onOpen }: Props) {
  if (loading && !items.length) {
    return (
      <div className="py-10 text-center text-xs text-muted-foreground">Loading notifications…</div>
    )
  }
  if (error) {
    return (
      <div className="py-8 text-center text-xs text-destructive">
        {error.message || 'Could not load notifications.'}
      </div>
    )
  }
  if (!items.length) {
    return <div className="py-10 text-center text-xs text-muted-foreground">You&apos;re all caught up.</div>
  }
  return (
    <div className="flex max-h-80 flex-col gap-1 overflow-y-auto px-1 py-1">
      {groupNotifications(items).map(g => (
        <NotificationGroupRow key={g.key} group={g} onMarkRead={onMarkRead} onDismiss={onDismiss} onOpen={onOpen} />
      ))}
    </div>
  )
}
