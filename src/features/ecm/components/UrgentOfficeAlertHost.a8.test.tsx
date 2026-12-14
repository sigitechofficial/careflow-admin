import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const route = vi.hoisted(() => ({ pathname: '/', search: {} as Record<string, unknown> }))

vi.mock('@tanstack/react-router', async importOriginal => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: { pathname: route.pathname, search: route.search } }),
}))
vi.mock('@/features/auth/store', () => ({
  useAuthStore: (select: (s: { isAuthenticated: () => boolean }) => unknown) =>
    select({ isAuthenticated: () => true }),
}))
vi.mock('@/features/ecm/hooks/useEcm', () => ({
  useEcmExceptions: () => ({ data: [] }),
}))
vi.mock('@/features/ecm/components/UrgentOfficeAlertDialog', () => ({
  UrgentOfficeAlertDialog: ({ state }: { state: { activeJobId: string | null } }) => (
    <div data-testid="shown">{state.activeJobId ?? 'none'}</div>
  ),
}))

import { UrgentOfficeAlertHost } from './UrgentOfficeAlertHost'
import { useUrgentOfficeAlertStore } from '@/features/ecm/store/urgent-office-alert.store'

const sos = (jobId: string) => ({
  exceptionId: `sos-${jobId}`,
  scheduledJobId: jobId,
  kind: 'CARER_SOS' as const,
  title: 'Carer SOS',
  message: 'Help',
  createdAt: '2026-12-14T10:00:00.000Z',
})

describe('A8: UrgentOfficeAlertHost and the ECM visit', () => {
  beforeEach(() => {
    useUrgentOfficeAlertStore.getState().reset()
    route.pathname = '/'
    route.search = {}
  })

  it('hides a live SOS while its visit is open in ECM, and shows it again after leaving', () => {
    useUrgentOfficeAlertStore.getState().enqueue(sos('job-1'))
    route.pathname = '/ecm/live'
    route.search = { tab: 'exceptions', jobId: 'job-1' }
    const { rerender } = render(<UrgentOfficeAlertHost />)
    expect(screen.getByTestId('shown')).toHaveTextContent('none')

    route.pathname = '/scheduling/schedule-jobs'
    route.search = {}
    rerender(<UrgentOfficeAlertHost />)
    expect(screen.getByTestId('shown')).toHaveTextContent('job-1')
  })

  it('a new SOS on another visit pops up while the user is on the first one', () => {
    useUrgentOfficeAlertStore.getState().enqueue(sos('job-1'))
    route.pathname = '/ecm/live'
    route.search = { jobId: 'job-1' }
    const { rerender } = render(<UrgentOfficeAlertHost />)
    useUrgentOfficeAlertStore.getState().enqueue(sos('job-2'))
    rerender(<UrgentOfficeAlertHost />)
    expect(screen.getByTestId('shown')).toHaveTextContent('job-2')
  })
})
