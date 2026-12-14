import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TimelineJob } from '@/features/scheduling/types/scheduling.types'

const candidate = (id: string) => ({
  employeeId: id,
  displayName: `Abeeha Carer ${id}`,
  role: 'Carer',
  jobTitle: null,
  fit: 'GOOD',
  isPreferred: false,
  isBlocked: false,
  availability: { availableDays: [], unavailableDays: [], timeWindowOk: true, summary: '' },
  skills: { matched: [], missing: [] },
  complianceIssues: 0,
  warnings: [],
})

vi.mock('@/features/service-users/visit-plan/api', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  suggestVisitPlanCarers: vi.fn(async () => ({ candidates: [candidate('e1'), candidate('e2')] })),
}))
vi.mock('@/features/scheduling/hooks/useScheduleEmployeesCatalog', () => ({
  useScheduleEmployeesCatalog: () => ({ employees: [], isLoading: false, isError: false }),
}))
vi.mock('@/features/scheduling/hooks/useSchedulingSettings', () => ({
  useShowBlockedCarersInSchedule: () => false,
}))
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

import { ScheduleJobAllocateDialog } from './ScheduleJobAllocateDialog'
import { ScheduleJobRecommendedCarers } from './ScheduleJobRecommendedCarers'

const job: TimelineJob = {
  id: 'job-1',
  jobName: 'Abeeha Journey · Q2',
  status: 'UNALLOCATED',
  serviceUserId: 'su-1',
  serviceUser: { id: 'su-1', firstName: 'Abeeha', lastName: 'Journey' },
  scheduledStartDateTime: '2026-12-15T08:00:00.000Z',
  scheduledEndDateTime: '2026-12-15T09:00:00.000Z',
  requiredCarers: 1,
  allocations: [],
  visits: [{ id: 'visit-1', visitName: 'Q2', visitPlanSlotId: null, medicationRequired: false }],
} as unknown as TimelineJob

describe('S-1: Manage carers on a visit with no carer', () => {
  it('opens and lists the suggested carers without an update loop', async () => {
    const errors: unknown[] = []
    const spy = vi.spyOn(console, 'error').mockImplementation((...args) => {
      errors.push(args[0])
    })
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <ScheduleJobAllocateDialog open onOpenChange={() => {}} job={job} />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(screen.getAllByText(/Abeeha Carer e1/).length).toBeGreaterThan(0))
    spy.mockRestore()
    expect(errors.map(String).filter((e) => /Maximum update depth/.test(e))).toEqual([])
  })

  it('reports the suggested carers to the dialog only when they change, not on every render', async () => {
    const onCandidatesChange = vi.fn()
    const qc = new QueryClient()
    const view = (n: number) => (
      <QueryClientProvider client={qc}>
        <ScheduleJobRecommendedCarers
          job={job}
          allocatedEmployeeIds={new Set([`x${n}`])}
          onAssign={() => {}}
          onCandidatesChange={onCandidatesChange}
        />
      </QueryClientProvider>
    )
    const { rerender } = render(view(0))
    await waitFor(() => expect(onCandidatesChange).toHaveBeenLastCalledWith(expect.arrayContaining([expect.objectContaining({ employeeId: 'e1' })])))
    const calls = onCandidatesChange.mock.calls.length
    for (let n = 1; n <= 5; n += 1) rerender(view(n))
    expect(onCandidatesChange.mock.calls.length).toBe(calls)
  })
})
