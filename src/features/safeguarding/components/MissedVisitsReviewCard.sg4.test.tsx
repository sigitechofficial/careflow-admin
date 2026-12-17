import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { MissedVisitForReview } from '@/features/safeguarding/types/safeguarding.types'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/x">{children}</a>,
  useNavigate: () => vi.fn(),
}))
vi.mock('@/features/safeguarding/hooks/useSafeguarding', () => ({
  useDecideMissedVisit: () => ({ mutate: vi.fn(), isPending: false }),
  useMissedVisitsForReview: () => ({ data: [] }),
  useSafeguardingRaiseRequirements: () => ({ data: undefined }),
}))

import { MissedVisitRow } from './MissedVisitsReviewCard'

const row = (over: Partial<MissedVisitForReview>) => {
  const visit = {
    scheduledJobId: 'j1', serviceUserId: 's1', serviceUserName: 'Abeeha Journey', priority: 'NORMAL',
    scheduledStart: '2026-12-10T09:00:00.000Z', scheduledEnd: null, address: null, reason: null, reasonNotes: null,
    ...over,
  } as MissedVisitForReview
  return render(<table><tbody><MissedVisitRow visit={visit} canManage /></tbody></table>)
}

describe('Missed visits to review (SG-4)', () => {
  it('says an unallocated visit was not covered, with no carer to check with', () => {
    row({ source: 'NOT_ALLOCATED', carers: [] })
    expect(screen.getByText('No carer allocated – visit not covered')).toBeTruthy()
    expect(screen.queryByText(/check with the carer/)).toBeNull()
    expect(screen.queryByText(/no check-in/)).toBeNull()
  })

  it('still says to check with the carer when there is one', () => {
    row({ source: 'NOT_CHECKED_IN', carers: [{ name: 'Abeeha Test', isLead: true }] })
    expect(screen.getByText(/check with the carer/)).toBeTruthy()
  })
})
