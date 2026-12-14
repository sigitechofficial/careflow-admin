import { describe, expect, it } from 'vitest'
import { groupNotifications } from '@/features/notifications/utils/notification-grouping'
import type { NotificationListItem } from '@/features/notifications/types/notification.types'

function n(id: string, createdAt: string, over: Partial<NotificationListItem> = {}): NotificationListItem {
  return {
    id,
    title: id,
    message: '',
    type: 'SCHEDULE_UNALLOCATED_VISIT',
    module: 'SCHEDULING',
    severity: 'WARNING',
    recordType: null,
    recordId: null,
    metadata: {},
    createdAt,
    readAt: null,
    dismissedAt: null,
    ...over,
  }
}

const visit = { subjectType: 'ScheduledJob', subjectId: 'job-1' }

describe('groupNotifications', () => {
  it('shows one entry per visit: the current alert on top, the superseded ones folded under it', () => {
    const late = n('late', '2026-12-07T13:20:00Z', { ...visit, resolvedAt: '2026-12-07T14:00:00Z', resolvedReason: 'Escalated to Potential missed visit' })
    const missed = n('missed', '2026-12-07T14:00:00Z', visit)
    const safeguarding = n('sg', '2026-12-07T14:00:01Z', { ...visit, resolvedAt: '2026-12-07T15:00:00Z' })
    const other = n('other', '2026-12-07T12:00:00Z')
    const groups = groupNotifications([safeguarding, missed, late, other])
    expect(groups).toHaveLength(2)
    expect(groups[0]!.head.id).toBe('missed')
    expect(groups[0]!.earlier.map(e => e.id)).toEqual(['sg', 'late'])
    expect(groups[1]!.head.id).toBe('other')
  })

  it('when every alert on a visit is resolved, the newest one leads', () => {
    const a = n('a', '2026-12-07T10:00:00Z', { ...visit, resolvedAt: 'x' })
    const b = n('b', '2026-12-07T11:00:00Z', { ...visit, resolvedAt: 'y' })
    expect(groupNotifications([a, b])[0]!.head.id).toBe('b')
  })

  it('alerts with no subject stay on their own', () => {
    const groups = groupNotifications([n('a', '2026-12-07T10:00:00Z'), n('b', '2026-12-07T11:00:00Z')])
    expect(groups.map(g => g.head.id)).toEqual(['b', 'a'])
  })
})
