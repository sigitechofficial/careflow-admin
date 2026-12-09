import { describe, expect, it, vi } from 'vitest'
import * as React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MedicationStatusChangeDialog } from './MedicationStatusChangeDialog'

// Radix Select needs these in jsdom (as in the survey tests).
Object.assign(Element.prototype, {
  hasPointerCapture: () => false,
  setPointerCapture: () => undefined,
  releasePointerCapture: () => undefined,
  scrollIntoView: () => undefined,
})

vi.mock('@/features/service-users/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  getMedicationStatusImpact: vi.fn(async () => ({
    medicationId: 'm1',
    medicationName: 'Metformin',
    status: 'ACTIVE',
    upcomingVisitDoses: [
      { date: '2026-12-09', dueTime: '17:30' },
      { date: '2026-12-10', dueTime: '17:30' },
    ],
    upcomingVisitDoseCount: 2,
    pack: null,
    recordedToday: 1,
    reasons: [
      { code: 'PRESCRIBER_STOPPED', label: 'Stopped by the prescriber' },
      { code: 'ENTERED_IN_ERROR', label: 'Entered in error' },
    ],
    authorisers: ['GP', 'PHARMACIST'],
  })),
  listMedicationStatusChanges: vi.fn(async () => []),
}))

function renderDialog(onConfirm = vi.fn()) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MedicationStatusChangeDialog
        open
        onOpenChange={() => {}}
        serviceUserId="su1"
        medicationId="m1"
        medicationName="Metformin 500mg"
        toStatus="ENDED"
        pending={false}
        error={null}
        onConfirm={onConfirm}
      />
    </QueryClientProvider>,
  )
  return onConfirm
}

describe('MedicationStatusChangeDialog (JRY-145)', () => {
  it('shows what stopping affects and refuses to stop without a reason and authoriser', async () => {
    const onConfirm = renderDialog()
    expect(await screen.findByText(/2 dose\(s\) on visits in the next 7 days/)).toBeInTheDocument()
    expect(screen.getByText(/1 dose\(s\) already recorded today stay on the MAR/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Stop medicine' }))
    expect(screen.getAllByText('Choose a reason').length).toBeGreaterThan(0)
    expect(screen.getByText('Choose who')).toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('needs no prescriber for "Entered in error" and sends the details', async () => {
    const onConfirm = renderDialog()
    await screen.findByText(/2 dose\(s\)/)
    await userEvent.click(screen.getByRole('combobox', { name: 'Reason' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Entered in error' }))
    expect(screen.queryByLabelText(/^Name/)).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/^Source/), 'Added to the wrong person')
    await userEvent.click(screen.getByRole('button', { name: 'Stop medicine' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1))
    expect(onConfirm.mock.calls[0][0]).toMatchObject({
      reasonCode: 'ENTERED_IN_ERROR',
      sourceReference: 'Added to the wrong person',
      authorisedByRole: undefined,
    })
    expect(typeof onConfirm.mock.calls[0][0].effectiveAt).toBe('string')
  })
})
