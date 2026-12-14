import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuthStore } from '@/features/auth/store'
import { ScheduleVisitResetDeliveryButton } from '@/features/scheduling/components/ScheduleVisitResetDeliveryButton'
import type { TimelineJob } from '@/features/scheduling/types/scheduling.types'

vi.mock('@/features/scheduling/api/scheduling.api', async () => {
  const actual = await vi.importActual<typeof import('@/features/scheduling/api/scheduling.api')>('@/features/scheduling/api/scheduling.api')
  return { ...actual, fetchVisitResetPreview: vi.fn() }
})

function signIn(permissions: string[]) {
  useAuthStore.setState({
    user: { id: 'u1', email: 'a@b.c', displayName: 'User', role: 'staff', permissions },
    accessToken: 't',
    refreshToken: null,
    hydrated: true,
  } as never)
}

const completedJob = { id: 'job-1', status: 'COMPLETED', visits: [], allocations: [], serviceUser: { firstName: 'Ann', lastName: 'Lee', preferredName: null }, scheduledStartDateTime: '2026-12-07T08:00:00.000Z', scheduledEndDateTime: '2026-12-07T09:00:00.000Z' } as unknown as TimelineJob

function renderButton() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ScheduleVisitResetDeliveryButton job={completedJob} />
    </QueryClientProvider>,
  )
}

describe('JRY-183: "Reset to planned" is a manager action', () => {
  it('is hidden from Staff Allocation (scheduled_jobs_housekeeping.complete only)', () => {
    signIn(['scheduled_jobs_housekeeping.read', 'scheduled_jobs_housekeeping.complete'])
    renderButton()
    expect(screen.queryByTestId('visit-workspace-reset-delivery')).toBeNull()
  })

  it('is shown to someone holding scheduling.visit.reset', () => {
    signIn(['scheduling.visit.reset'])
    renderButton()
    expect(screen.getByTestId('visit-workspace-reset-delivery')).toBeTruthy()
  })
})
