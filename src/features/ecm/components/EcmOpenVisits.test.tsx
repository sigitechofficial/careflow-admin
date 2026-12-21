import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { EcmExceptionRow, EcmLiveDashboardData, EcmLiveVisitRow } from '@/features/ecm/types/ecm.types'

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  useLive: vi.fn(),
  fetchLive: vi.fn(),
  invalidate: () => undefined,
  mutation: () => ({ mutateAsync: vi.fn(), acknowledgeAll: vi.fn(), isPending: false, isError: false }),
}))

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => mocks.navigate }))
vi.mock('@/features/ecm/hooks/useEcm', () => ({
  useEcmLiveDashboard: mocks.useLive,
  useInvalidateEcmQueries: () => mocks.invalidate,
  useAcknowledgeEcmException: mocks.mutation,
  useCloseSosEcmException: mocks.mutation,
  useAllowVisitContinue: mocks.mutation,
  useAuthoriseCheckInMethodGrant: mocks.mutation,
  useRejectCheckInMethodGrant: mocks.mutation,
}))
vi.mock('@/features/ecm/api/ecm.api', () => ({ fetchEcmLiveDashboard: mocks.fetchLive }))
vi.mock('@/features/ecm/hooks/useEcmOperationalPeriod', () => ({
  useEcmOperationalPeriod: () => ({
    preset: 'this_month',
    dateFrom: '2026-12-01',
    dateTo: '2026-12-31',
    periodLabel: 'This month',
    multiDay: true,
  }),
}))
vi.mock('@/features/locations/hooks/useGlobalLocationScope', () => ({
  useGlobalLocationScope: () => ({ locationId: null }),
}))
vi.mock('@/features/scheduling/hooks/useVisitVoiceNotes', () => ({ useVisitVoiceNotes: () => ({ groups: [] }) }))
vi.mock('@/features/employees/components/CarerSuspendedTag', () => ({
  CarerSuspendedTag: () => null,
  CarerSuspendedTags: () => null,
}))
vi.mock('@/features/ecm/components/EcmVisitDetailDialog', () => ({
  EcmVisitDetailDialog: ({ open, jobId }: { open: boolean; jobId: string | null }) =>
    open ? <div data-testid="visit-dialog">{jobId}</div> : null,
}))
vi.mock('@/features/ecm/components/EcmHealthBanner', () => ({ EcmHealthBanner: () => null }))
vi.mock('@/features/ecm/components/EcmOperationalPeriodCard', () => ({ EcmOperationalPeriodCard: () => null }))
vi.mock('@/features/ecm/components/EcmVisitsTable', () => ({
  EcmVisitsTable: ({ rows }: { rows: EcmLiveVisitRow[] }) => (
    <ul data-testid="visits">{rows.map((r) => <li key={r.scheduledJobId}>{r.scheduledJobId}</li>)}</ul>
  ),
}))

import { EcmLiveMonitoringPanel } from './EcmLiveMonitoringPanel'
import { EcmOpenEarlierVisitsCard } from './EcmOpenEarlierVisitsCard'
import { VisitQueueCard } from './EcmVisitQueueCard'

const visit = (id: string, over: Partial<EcmLiveVisitRow> = {}): EcmLiveVisitRow =>
  ({
    scheduledJobId: id,
    serviceUserName: 'Samuel Abeeha',
    slotLabel: 'Morning',
    jobName: 'Morning — Samuel',
    plannedStartDateTime: '2026-12-14T07:00:00Z',
    plannedEndDateTime: '2026-12-14T08:00:00Z',
    actualCheckInAt: '2026-12-14T07:41:00Z',
    actualCheckOutAt: null,
    carers: [{ employeeId: 'e', name: 'Abiha Carer' }],
    buckets: ['inProgress', 'missingCheckout'],
    ...over,
  }) as EcmLiveVisitRow

const counts = { total: 300, missingCheckout: 1, completed: 299 } as EcmLiveDashboardData['counts']
const live = (data: Partial<EcmLiveDashboardData>, isPlaceholderData = false) => ({
  data: { counts, total: 300, nextCursor: null, refreshedAt: '2026-12-17T10:30:00Z', visits: [], ...data },
  isLoading: false,
  isError: false,
  isFetching: false,
  isPlaceholderData,
  refetch: vi.fn(),
})

beforeEach(() => vi.clearAllMocks())

describe('visits still open from earlier days', () => {
  it('names the visit and goes straight to recording the clock-out', () => {
    const open = vi.fn()
    render(<EcmOpenEarlierVisitsCard open={{ total: 1, visits: [visit('open')] }} onOpenVisit={open} />)
    const card = screen.getByTestId('ecm-open-earlier-visits')
    expect(within(card).getByText('1 visit still open from an earlier day')).toBeTruthy()
    expect(card.textContent).toContain('Abiha Carer')
    expect(card.textContent).toContain('07:41')
    fireEvent.click(screen.getByRole('button', { name: 'Record clock-out' }))
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: '/scheduling/schedule-jobs',
      search: { date: '2026-12-14', visitAction: 'complete', actionJobId: 'open' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'View visit' }))
    expect(open).toHaveBeenCalledWith('open')
  })

  it('lists all of them on request, and nothing when there are none', () => {
    const visits = Array.from({ length: 7 }, (_, i) => visit(`v${i}`))
    const { rerender } = render(<EcmOpenEarlierVisitsCard open={{ total: 7, visits }} onOpenVisit={vi.fn()} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
    fireEvent.click(screen.getByRole('button', { name: 'Show all 7' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(7)
    rerender(<EcmOpenEarlierVisitsCard open={{ total: 0, visits: [] }} onOpenVisit={vi.fn()} />)
    expect(screen.queryByTestId('ecm-open-earlier-visits')).toBeNull()
  })
})

describe('live monitoring tiles', () => {
  it('asks the server for the visits of the tile, so none is left out', () => {
    mocks.useLive.mockImplementation((f: { bucket?: string }) =>
      f.bucket === 'missingCheckout'
        ? live({ visits: [visit('late-in-the-month')], bucket: 'missingCheckout', bucketTotal: 1 })
        : live({ visits: [visit('first-page')] }),
    )
    render(<EcmLiveMonitoringPanel />)
    expect(screen.getByText(/Showing 1 of 300/)).toBeTruthy()
    fireEvent.click(screen.getByTitle('Missing checkout'))
    expect(mocks.useLive).toHaveBeenLastCalledWith(expect.objectContaining({ bucket: 'missingCheckout' }))
    expect(screen.getByTestId('visits').textContent).toBe('late-in-the-month')
    expect(screen.getByText(/Showing 1 of 1 · Missing checkout/)).toBeTruthy()
    fireEvent.click(screen.getByTitle('Missing checkout'))
    expect(screen.getByTestId('visits').textContent).toBe('first-page')
  })

  it('does not show the previous list under a new tile while it loads', () => {
    mocks.useLive.mockImplementation((f: { bucket?: string }) => live({ visits: [visit('old')] }, Boolean(f.bucket)))
    render(<EcmLiveMonitoringPanel />)
    fireEvent.click(screen.getByText('Outstanding'))
    expect(mocks.useLive).toHaveBeenLastCalledWith(expect.objectContaining({ bucket: 'outstanding' }))
    expect(screen.getByTestId('visits').textContent).toBe('')
  })

  it('loads more of the same tile', async () => {
    mocks.useLive.mockImplementation(() => live({ visits: [visit('a')], nextCursor: 'next', bucketTotal: 2 }))
    mocks.fetchLive.mockResolvedValue({ visits: [visit('b')], nextCursor: null })
    render(<EcmLiveMonitoringPanel />)
    fireEvent.click(screen.getByText('Completed late'))
    fireEvent.click(screen.getByRole('button', { name: 'Load more visits' }))
    expect(await screen.findByText('b')).toBeTruthy()
    expect(mocks.fetchLive).toHaveBeenCalledWith(expect.objectContaining({ bucket: 'completedLate', cursor: 'next' }))
  })

  it('shows earlier open visits above the tiles', () => {
    mocks.useLive.mockImplementation(() => live({ openFromEarlierDays: { total: 1, visits: [visit('open')] } }))
    render(<EcmLiveMonitoringPanel />)
    fireEvent.click(screen.getByRole('button', { name: 'View visit' }))
    expect(screen.getByTestId('visit-dialog').textContent).toBe('open')
  })
})

describe('missing clock-out alert card', () => {
  const alert = (kind: string) =>
    ({
      id: kind,
      scheduledJobId: 'job',
      kind,
      lifecycle: 'ALERT_GENERATED',
      title: kind,
      createdAt: '2026-12-14T08:30:00Z',
      jobName: 'Morning',
      jobStatus: 'IN_PROGRESS',
      plannedDate: '2026-12-14',
      serviceUserName: 'Samuel Abeeha',
      overdue: false,
    }) as unknown as EcmExceptionRow

  it('has a banner, says how it closes, and leads to the clock-out', () => {
    render(
      <VisitQueueCard rows={[alert('LATE_ARRIVAL'), alert('MISSING_CHECKOUT')]} expanded onToggle={vi.fn()} onOpenVisit={vi.fn()} />,
    )
    expect(screen.getByText('No clock-out — visit still open')).toBeTruthy()
    expect(screen.getByText(/this alert then closes by itself/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Record clock-out' }))
    expect(mocks.navigate).toHaveBeenCalledTimes(1)
  })

  it('is not shown for other alerts', () => {
    render(<VisitQueueCard rows={[alert('LATE_ARRIVAL')]} expanded onToggle={vi.fn()} onOpenVisit={vi.fn()} />)
    expect(screen.queryByText('No clock-out — visit still open')).toBeNull()
    expect(screen.getByRole('button', { name: 'Record visit outcome' })).toBeTruthy()
  })
})
