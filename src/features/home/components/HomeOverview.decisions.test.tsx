import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type * as React from 'react'

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router')
  return {
    ...actual,
    Link: ({ children, to, ...rest }: { children: React.ReactNode; to: string; [k: string]: unknown }) => (
      <a href={to} {...(rest as object)}>
        {children}
      </a>
    ),
  }
})

const { perms, summary } = vi.hoisted(() => ({
  perms: { list: [] as string[] },
  summary: { noLead: 2, laPending: 1, cqcPending: 0 },
}))
const ok = <T,>(data: T) => ({ data, isLoading: false })

vi.mock('@/features/auth/store', () => {
  const state = { can: (p: string) => perms.list.includes(p) }
  return { useAuthStore: (sel: (s: typeof state) => unknown) => sel(state) }
})
vi.mock('@/features/safeguarding/hooks/useSafeguarding', () => ({
  useSafeguardingSummary: () => ok({ open: 3, reviewsOverdue: 0, ...summary }),
  useMissedVisitsForReview: () => ok([]),
}))
vi.mock('@/features/complaints/hooks/useComplaints', () => ({
  useFeedbackSummary: () => ok({ openComplaints: 4, overdueComplaints: 0 }),
}))

import { DecisionQueues, decisionTotals, useDecisionTally } from './HomeOverview'

function Harness({ onlyWaiting }: { onlyWaiting?: boolean }) {
  const t = useDecisionTally()
  return (
    <>
      <p data-testid="total">{t.settled ? `${t.total} in ${t.waitingQueues}` : 'loading'}</p>
      <DecisionQueues locationId={null} report={t.report} onlyWaiting={onlyWaiting} />
    </>
  )
}

describe('decisions waiting (H-2)', () => {
  it('adds up only the queues that have their figure', () => {
    const report = vi.fn()
    expect(
      decisionTotals({ a: { value: 3, ready: true }, b: { value: 0, ready: true }, c: { value: 5, ready: false } }, report),
    ).toMatchObject({ total: 3, waitingQueues: 1, settled: false })
    expect(decisionTotals({}, report)).toMatchObject({ total: 0, waitingQueues: 0, settled: true })
  })

  it('counts the decisions the person can act on, the same figures the rows show', () => {
    perms.list = ['safeguarding.read', 'complaints.read']
    render(<Harness />)
    // Safeguarding: 2 with no lead + 1 referral not sent; complaints: 0 overdue; missed visits: 0.
    expect(screen.getByTestId('total').textContent).toBe('3 in 2')
    expect(screen.getByText('Complaints past their deadline')).toBeInTheDocument()
  })

  it('My tasks lists only the queues with something waiting', () => {
    perms.list = ['safeguarding.read', 'complaints.read']
    render(<Harness onlyWaiting />)
    expect(screen.getByText('Safeguarding cases with no lead')).toBeInTheDocument()
    expect(screen.getByText('Safeguarding referrals not sent')).toBeInTheDocument()
    expect(screen.queryByText('Complaints past their deadline')).toBeNull()
    expect(screen.queryByText('Missed visits needing a safeguarding decision')).toBeNull()
  })

  it('without the permission, a queue is neither listed nor counted', () => {
    perms.list = ['complaints.read']
    render(<Harness />)
    expect(screen.getByTestId('total').textContent).toBe('0 in 0')
    expect(screen.queryByText('Safeguarding cases with no lead')).toBeNull()
  })
})
