import type * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { VisitObservationsPanel } from '@/features/scheduling/components/VisitObservationsPanel'
import { fetchVisitObservations, type VisitObservationRecordedRow } from '@/features/scheduling/api/scheduling.api'

vi.mock('@/features/scheduling/api/scheduling.api', async () => {
  const actual = await vi.importActual<typeof import('@/features/scheduling/api/scheduling.api')>('@/features/scheduling/api/scheduling.api')
  return { ...actual, fetchVisitObservations: vi.fn() }
})
vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router')
  return { ...actual, Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a> }
})
vi.mock('@/features/scheduling/hooks/useVisitVoiceNotes', () => ({
  useVisitVoiceNotes: () => ({ forSource: () => [] }),
}))

const reading = (over: Partial<VisitObservationRecordedRow>): VisitObservationRecordedRow => ({
  id: 'obs-1',
  title: 'Temperature',
  observationTypeCode: 'TEMPERATURE',
  valueLabel: '37.2 °C',
  recordedAt: '2026-12-21T09:00:00.000Z',
  ...over,
})

function renderWith(rows: VisitObservationRecordedRow[]) {
  vi.mocked(fetchVisitObservations).mockResolvedValue({
    scheduledJobId: 'job-1',
    scheduledVisitId: 'visit-1',
    serviceUserId: 'su-1',
    catalog: { title: 'Record observation', anotherTitle: 'Record another', searchPlaceholder: 'Search', sections: [] },
    suggested: [],
    unableReasons: [],
    definitionsByTypeCode: {},
    recordedThisVisit: rows,
    recordedCount: rows.length,
  })
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <VisitObservationsPanel serviceUserId="su-1" scheduledJobId="job-1" scheduledVisitId="visit-1" />
    </QueryClientProvider>,
  )
}

describe('OB-C1: the office sees a carer changing a reading', () => {
  it('shows when the carer changed it and why', async () => {
    renderWith([reading({ correctedAt: '2026-12-21T09:20:00.000Z', correctionReason: 'Wrong number typed' })])
    const line = await screen.findByTestId('observation-changed-obs-1')
    expect(line.textContent).toContain('Changed by the carer')
    expect(line.textContent).toContain('Wrong number typed')
  })

  it('says when an older change has no reason', async () => {
    renderWith([reading({ correctedAt: '2026-12-21T09:20:00.000Z', correctionReason: null })])
    expect((await screen.findByTestId('observation-changed-obs-1')).textContent).toContain('no reason given')
  })

  it('shows nothing for a reading never changed', async () => {
    renderWith([reading({})])
    await screen.findByText('Temperature')
    expect(screen.queryByTestId('observation-changed-obs-1')).toBeNull()
  })
})
