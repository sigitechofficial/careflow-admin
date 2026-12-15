import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

/** SET-2: General settings › Optional › Family Portal (what the portal shows). */
const state = vi.hoisted(() => ({
  medicinesGivenShared: true as boolean | undefined,
  visitNotesShared: true as boolean | undefined,
}))

vi.mock('@/features/service-user-portal/hooks/usePortalAboutMe', () => ({
  usePortalMedications: () => ({
    isLoading: false,
    error: null,
    data: {
      activeMedications: [],
      medicinesGivenShared: state.medicinesGivenShared,
      timeline:
        state.medicinesGivenShared === false
          ? []
          : [
              {
                id: 'e-1',
                medicationName: 'Abeeha test medicine',
                status: 'GIVEN',
                statusLabel: 'Given',
                statusCode: null,
                scheduledAt: null,
                recordedAt: '2026-12-14T08:05:00Z',
                dose: '1 tablet',
                roundLabel: null,
                reason: null,
                isPrn: false,
                carerName: 'Abeeha Carer',
              },
            ],
    },
  }),
  usePortalCompletedVisits: () => ({
    isLoading: false,
    data: [
      {
        id: 'v-1',
        visitName: 'Abeeha morning visit',
        scheduledStartAt: '2026-12-14T08:00:00Z',
        scheduledEndAt: null,
        actualStartAt: null,
        actualEndAt: null,
        status: 'COMPLETED',
        carers: ['Abeeha Carer'],
        notes: state.visitNotesShared === false ? null : 'Abeeha had breakfast.',
      },
    ],
  }),
  usePortalDisplaySettings: () => ({
    data:
      state.visitNotesShared === undefined
        ? { timezone: 'Europe/London' }
        : { timezone: 'Europe/London', sharing: { carePlans: true, visitNotes: state.visitNotesShared, medicinesGiven: true } },
  }),
}))

import PortalMedicationsPage from './PortalMedicationsPage'
import PortalCompletedVisitsPage from './PortalCompletedVisitsPage'

describe('Portal pages follow what the care provider shares', () => {
  beforeEach(() => {
    state.medicinesGivenShared = true
    state.visitNotesShared = true
  })

  it('medicines given shared: the timeline is shown', () => {
    render(<PortalMedicationsPage />)
    expect(screen.queryByTestId('portal-medicines-given-not-shared')).toBeNull()
    expect(screen.getByText('Abeeha test medicine')).toBeInTheDocument()
  })

  it('medicines given not shared: the portal says so instead of "none recorded"', () => {
    state.medicinesGivenShared = false
    render(<PortalMedicationsPage />)
    expect(screen.getByTestId('portal-medicines-given-not-shared')).toHaveTextContent(
      'Not shared by your care provider.',
    )
    expect(screen.queryByText(/No medication administrations recorded/)).toBeNull()
  })

  it('visit notes shared: the notes are shown', () => {
    render(<PortalCompletedVisitsPage />)
    expect(screen.getByText('Abeeha had breakfast.')).toBeInTheDocument()
  })

  it('visit notes not shared: each visit says the notes are not shared', () => {
    state.visitNotesShared = false
    render(<PortalCompletedVisitsPage />)
    expect(screen.getByText('Not shared by your care provider.')).toBeInTheDocument()
  })

  it('older API without sharing: notes shown as before', () => {
    state.visitNotesShared = undefined
    render(<PortalCompletedVisitsPage />)
    expect(screen.queryByText('Not shared by your care provider.')).toBeNull()
  })
})
