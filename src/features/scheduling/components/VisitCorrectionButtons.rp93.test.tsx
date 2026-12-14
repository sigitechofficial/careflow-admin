import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuthStore } from '@/features/auth/store'
import { VisitJobTaskResetButton } from '@/features/scheduling/components/ScheduleJobResetTaskDialog'
import { VisitCareConsentSection } from '@/features/scheduling/components/VisitCareConsentSection'

vi.mock('@/features/scheduling/api/scheduling.api', async () => {
  const actual = await vi.importActual<typeof import('@/features/scheduling/api/scheduling.api')>('@/features/scheduling/api/scheduling.api')
  return { ...actual, fetchVisitTaskResetPreview: vi.fn(), fetchVisitConsentVoidPreview: vi.fn(), voidVisitCareConsent: vi.fn() }
})

function signIn(permissions: string[]) {
  useAuthStore.setState({
    user: { id: 'u1', email: 'a@b.c', displayName: 'User', role: 'staff', permissions },
    accessToken: 't',
    refreshToken: null,
    hydrated: true,
  } as never)
}

function wrap(node: React.ReactNode) {
  return render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>)
}

const consent = [{ status: 'GRANTED' as const, reason: null, recordedAt: '2026-12-07T08:05:00.000Z', capturedByEmployeeId: 'e1', capturedByName: 'Amina Yusuf' }]

describe('RP-93: "Reset task" is a manager action', () => {
  it('is hidden from Staff Allocation (scheduled_jobs_housekeeping.complete only)', () => {
    signIn(['scheduled_jobs_housekeeping.read', 'scheduled_jobs_housekeeping.complete'])
    wrap(<VisitJobTaskResetButton jobId="job-1" assignmentId="a1" taskName="Strip wash" />)
    expect(screen.queryByTestId('visit-task-reset-a1')).toBeNull()
  })

  it('is shown to someone holding scheduling.visit.reset', () => {
    signIn(['scheduling.visit.reset'])
    wrap(<VisitJobTaskResetButton jobId="job-1" assignmentId="a1" taskName="Strip wash" />)
    expect(screen.getByTestId('visit-task-reset-a1')).toBeTruthy()
  })
})

describe('RP-94: voiding a consent record is a manager action (no more "Unmark")', () => {
  it('shows the consent but no void action without scheduling.visit.consent.void', () => {
    signIn(['scheduled_jobs.update', 'scheduled_jobs.read'])
    wrap(<VisitCareConsentSection jobId="job-1" consents={consent} />)
    expect(screen.getByText(/consents to today/)).toBeTruthy()
    expect(screen.queryByTestId('visit-consent-void')).toBeNull()
    expect(screen.queryByText('Unmark')).toBeNull()
  })

  it('offers "Void record…" to someone holding scheduling.visit.consent.void', () => {
    signIn(['scheduling.visit.consent.void'])
    wrap(<VisitCareConsentSection jobId="job-1" consents={consent} />)
    expect(screen.getByTestId('visit-consent-void').textContent).toContain('Void record')
  })
})
