import type { NotificationListItem } from '@/features/notifications/types/notification.types'

/** Alerts about one thing (a visit, a request) shown together: the newest current one on top. */
export type NotificationGroup = {
  key: string
  head: NotificationListItem
  /** Older or resolved alerts about the same thing, newest first. */
  earlier: NotificationListItem[]
}

function groupKey(item: NotificationListItem): string {
  return item.subjectType && item.subjectId ? `${item.subjectType}:${item.subjectId}` : `id:${item.id}`
}

function newestFirst(a: NotificationListItem, b: NotificationListItem): number {
  return b.createdAt.localeCompare(a.createdAt)
}

/**
 * Group the list by what each alert is about. The head of a group is its newest alert that still
 * needs someone (not resolved); when every alert in the group is resolved, the newest one. Groups are
 * ordered by their newest alert, so the list still reads newest first.
 */
export function groupNotifications(items: NotificationListItem[]): NotificationGroup[] {
  const byKey = new Map<string, NotificationListItem[]>()
  for (const item of items) {
    const key = groupKey(item)
    const list = byKey.get(key)
    if (list) list.push(item)
    else byKey.set(key, [item])
  }
  const groups: NotificationGroup[] = []
  for (const [key, list] of byKey) {
    const sorted = [...list].sort(newestFirst)
    const head = sorted.find(n => !n.resolvedAt) ?? sorted[0]!
    groups.push({ key, head, earlier: sorted.filter(n => n !== head) })
  }
  return groups.sort((a, b) => {
    const latest = (g: NotificationGroup) => [g.head, ...g.earlier].reduce((m, n) => (n.createdAt > m ? n.createdAt : m), '')
    return latest(b).localeCompare(latest(a))
  })
}
