import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { NotificationItem, notificationHandledLine } from './NotificationItem'
import type { NotificationListItem } from '@/features/notifications/types/notification.types'

const base: NotificationListItem = {
  id: 'n1',
  title: 'Late arrival: Abeeha client',
  message: 'Carer is 20 minutes late',
  type: 'SYSTEM' as NotificationListItem['type'],
  module: 'SCHEDULING' as NotificationListItem['module'],
  severity: 'WARNING',
  recordType: 'EcmException',
  recordId: 'exc-1',
  metadata: {},
  createdAt: new Date().toISOString(),
  readAt: null,
  dismissedAt: null,
}

describe('handled notifications (A1 / D5)', () => {
  it('names who handled it and how', () => {
    expect(
      notificationHandledLine({
        ...base,
        handledAt: new Date().toISOString(),
        handledByName: 'Sam Patel',
        handledAction: 'ACKNOWLEDGED',
      }),
    ).toMatch(/^Acknowledged by Sam Patel · /)
    expect(notificationHandledLine(base)).toBeNull()
  })

  it('is greyed, shows the line and offers no "Mark read"', () => {
    render(
      <NotificationItem
        item={{
          ...base,
          handledAt: new Date().toISOString(),
          handledByName: 'Sam Patel',
          handledAction: 'RESOLVED',
        }}
        onMarkRead={vi.fn()}
        onDismiss={vi.fn()}
      />,
    )
    expect(screen.getByText(/Resolved by Sam Patel/)).toBeInTheDocument()
    expect(screen.queryByTitle('Mark read')).toBeNull()
  })

  it('an unhandled unread item still offers "Mark read"', () => {
    render(<NotificationItem item={base} onMarkRead={vi.fn()} onDismiss={vi.fn()} />)
    expect(screen.getByTitle('Mark read')).toBeInTheDocument()
  })
})
