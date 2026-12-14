import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { InvoiceRunCadenceNotice } from './InvoiceRunCadenceNotice'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

describe('InvoiceRunCadenceNotice (RP-29)', () => {
  it('names the people left out of a monthly run for their weekly cadence, with the count', () => {
    render(
      <InvoiceRunCadenceNotice
        exclusions={{
          runCadence: 'MONTHLY',
          count: 2,
          serviceUsers: [
            { serviceUserId: 'a', name: 'Bob', serviceUserNumber: null, invoiceBillingFrequency: 'WEEKLY', approvedVisits: 1 },
            { serviceUserId: 'b', name: 'Margaret Hughes', serviceUserNumber: 'SU-0007', invoiceBillingFrequency: 'WEEKLY', approvedVisits: 2 },
          ],
        }}
      />,
    )
    expect(screen.getByTestId('invoice-run-cadence-notice')).toHaveTextContent(
      '2 people have approved visits in this period but are not on this monthly run',
    )
    expect(screen.getByText('Margaret Hughes')).toBeInTheDocument()
    expect(screen.getByTestId('invoice-run-cadence-notice')).toHaveTextContent('(SU-0007) — invoiced weekly, 2 approved visits')
    expect(screen.getByTestId('invoice-run-cadence-notice')).toHaveTextContent('invoiced weekly, 1 approved visit')
  })

  it('shows nothing when nobody was left out, or for a custom-span run', () => {
    const { container, rerender } = render(<InvoiceRunCadenceNotice exclusions={{ runCadence: 'WEEKLY', count: 0, serviceUsers: [] }} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<InvoiceRunCadenceNotice exclusions={null} />)
    expect(container).toBeEmptyDOMElement()
  })
})
