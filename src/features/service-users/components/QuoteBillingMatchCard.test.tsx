import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { QuoteBillingCheck } from '@/features/service-users/api/quote-billing.api'

const { state, applyMutate } = vi.hoisted(() => ({
  state: { data: undefined as QuoteBillingCheck | undefined },
  applyMutate: vi.fn(async () => ({ message: 'Accepted quote carried into billing' })),
}))
vi.mock('@/features/service-users/hooks/useQuoteBillingCheck', () => ({
  useQuoteBillingCheck: () => ({ data: state.data, isLoading: false }),
  useApplyAcceptedQuoteToBilling: () => ({ mutateAsync: applyMutate, isPending: false }),
}))
vi.mock('@/shared/lib/toast', () => ({ toastSuccess: vi.fn(), toastApiError: vi.fn() }))

import { QuoteBillingMatchCard } from '@/features/service-users/components/QuoteBillingMatchCard'

const quotation = {
  enquiryId: 'e1',
  quotationId: 'q1',
  versionId: 'v2',
  quotationNumber: 'EQ-2027-0001',
  versionNumber: 2,
  acceptedAt: '2027-03-20T10:00:00Z',
  weeklyTotal: '412.20',
}
const parity = (matches: boolean) => ({
  patternIndex: 0,
  label: 'Morning personal care',
  date: '2027-04-05',
  weekday: 'Monday',
  isBankHoliday: false,
  carers: 1,
  minutes: 45,
  quoteAmount: '18.00',
  quoteRateReference: '£24.00/hour × 45 min',
  billedAmount: matches ? '18.00' : '21.38',
  billedRule: 'HOURLY_PRO_RATA',
  difference: matches ? '0.00' : '3.38',
  matches,
})

describe('QuoteBillingMatchCard (RP-19 "Billing matches quote")', () => {
  beforeEach(() => {
    applyMutate.mockClear()
  })

  it('shows nothing for a person with no accepted quote', () => {
    state.data = { status: 'NO_ACCEPTED_QUOTE' }
    const { container } = render(<QuoteBillingMatchCard serviceUserId="su1" canApply />)
    expect(container).toBeEmptyDOMElement()
  })

  it('says billing matches, with the card built from the quote and the agreed extras', () => {
    state.data = {
      status: 'MATCHES',
      quotation,
      carriedOver: { id: 'c1', at: '2027-03-21T09:00:00Z', invoiceBillingFrequency: 'MONTHLY', summary: { fundingNotCarried: null } },
      multiCarerMode: 'COMBINED',
      ratesMatch: true,
      payersMatch: true,
      cards: [{ chargeCardId: 'card1', source: 'EXPLICIT_FUNDING', payer: null, name: 'Margaret Hughes — quoted rates', code: 'Q-EQ-2027-0001-V2', fromThisQuote: true, matches: true, rows: [parity(true)] }],
      payers: [{ payerKey: 'client-remainder', payer: 'Client', quotedSplitPercent: null, fundingId: 'f1', fundingStatus: 'APPROVED', splitPercent: null, matches: true }],
      agreedCharges: [{ id: 'x', kind: 'SETUP_FEE', description: 'Set-up fee', frequency: 'ONE_OFF', amount: '50.00', percent: null, status: 'ACTIVE', effectiveFrom: '2027-04-05', invoicedAt: null }],
      splitViolations: [],
      issues: [],
    }
    render(<QuoteBillingMatchCard serviceUserId="su1" canApply />)
    expect(screen.getByTestId('quote-billing-status')).toHaveTextContent('Billing matches quote')
    expect(screen.getByText(/1 of 1 quoted visits bill at the quoted price/)).toBeInTheDocument()
    expect(screen.getByText(/built from this quote/)).toBeInTheDocument()
    // RP-29: the invoice frequency set at conversion.
    expect(screen.getByText(/invoiced monthly/)).toBeInTheDocument()
    expect(screen.getByText(/Set-up fee: Set-up fee — £50.00 one-off/)).toBeInTheDocument()
    // RP-19: invoice runs bill agreed charges, so the old "add them by hand" note is gone.
    expect(screen.queryByText(/Invoice runs do not add these yet/)).not.toBeInTheDocument()
    expect(screen.getByText(/Invoice runs add these to the person/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Apply accepted quote' })).not.toBeInTheDocument()
  })

  it('lists the visits that differ and offers Apply when billing was never set up from the quote', async () => {
    state.data = {
      status: 'NOT_CARRIED',
      quotation,
      carriedOver: null,
      multiCarerMode: 'COMBINED',
      ratesMatch: false,
      payersMatch: false,
      cards: [{ chargeCardId: 'org', source: 'MATCHED', payer: null, name: 'Organisation standard', code: 'ORG-STD', fromThisQuote: false, matches: false, rows: [parity(false)] }],
      payers: [{ payerKey: 'client-remainder', payer: 'Client', quotedSplitPercent: null, fundingId: null, fundingStatus: null, splitPercent: null, matches: false }],
      agreedCharges: [],
      splitViolations: [{ from: '2027-01-01', to: null, fundingIds: ['a', 'b'], totalPercent: '80.00', linesWithoutSplit: [], message: '01 Jan 2027 – open-ended: Council 50% + Client 30% = 80%.' }],
      issues: [],
    }
    render(<QuoteBillingMatchCard serviceUserId="su1" canApply />)
    expect(screen.getByTestId('quote-billing-status')).toHaveTextContent('Not set up from the quote')
    expect(screen.getByText('£21.38')).toBeInTheDocument()
    expect(screen.getByText(/Council 50% \+ Client 30% = 80%/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Apply accepted quote' }))
    expect(applyMutate).toHaveBeenCalledTimes(1)
  })
})
