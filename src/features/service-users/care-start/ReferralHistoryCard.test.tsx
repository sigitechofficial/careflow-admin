import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

import { ReferralHistoryCard } from './ReferralHistoryCard'

describe('A4: referral history on the person record', () => {
  it('lists every referral, newest first, with who referred, the reason and the hours asked for', () => {
    render(
      <ReferralHistoryCard
        referrals={[
          {
            id: 'e2', reference: 'ENQ-2026-0010', kind: 'REFERRAL', stage: 'ASSESSMENT', isOrigin: false,
            referredBy: 'Greenwich Council', referrerRole: 'Social worker', source: 'LOCAL_AUTHORITY',
            reason: 'Abeeha test: more help after a fall', hoursPerWeek: 14, visitsPerDay: 2, receivedAt: '2026-12-14T09:00:00.000Z',
          },
          {
            id: 'e1', reference: 'ENQ-2026-0001', kind: 'ENQUIRY', stage: 'WON', isOrigin: true,
            referredBy: null, referrerRole: null, source: 'FAMILY', reason: null, hoursPerWeek: null, visitsPerDay: null,
            receivedAt: '2026-01-02T09:00:00.000Z',
          },
        ]}
      />,
    )
    const rows = screen.getAllByTestId('service-user-referral')
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveTextContent('ENQ-2026-0010')
    expect(rows[0]).toHaveTextContent('Greenwich Council · Social worker')
    expect(rows[0]).toHaveTextContent('Abeeha test: more help after a fall')
    expect(rows[0]).toHaveTextContent('14 h/week · 2 visits/day')
    expect(rows[1]).toHaveTextContent('First referral')
    expect(rows[1]).toHaveTextContent('Not recorded')
  })

  it('shows nothing without referrals', () => {
    const { container } = render(<ReferralHistoryCard referrals={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
