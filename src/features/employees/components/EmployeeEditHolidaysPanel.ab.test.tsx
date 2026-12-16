import type * as React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ApiError } from '@/shared/api/api-client'

const create = vi.hoisted(() => vi.fn())
const toastSuccess = vi.hoisted(() => vi.fn())
const idle = { mutateAsync: vi.fn(), isPending: false }
vi.mock('@tanstack/react-router', () => ({ Link: (p: { children?: React.ReactNode }) => <a href="#x">{p.children}</a> }))
vi.mock('@/shared/lib/toast', () => ({ toastSuccess, toastApiError: vi.fn() }))
vi.mock('@/features/auth/store', () => ({
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ accessToken: 'a.b.c', can: () => true }),
}))
vi.mock('@/features/employees/hooks/useEmployeeTabs', () => ({ useEmployeeHolidays: () => ({ data: [] }) }))
vi.mock('@/features/employees/hooks/useEmployeeMutations', () => ({
  useCreateEmployeeHoliday: () => ({ mutateAsync: create, isPending: false }),
  useUpdateEmployeeHoliday: () => idle,
  useDeleteEmployeeHoliday: () => idle,
}))
vi.mock('@/features/employees/hooks/useEmployeeAbsences', () => ({
  useEmployeeAbsences: () => ({ data: undefined }),
  useDeleteEmployeeAbsence: () => idle,
}))
vi.mock('@/features/employees/components/EmployeeAbsenceFormDialog', () => ({ EmployeeAbsenceFormDialog: () => null }))
vi.mock('@/shared/ui/date-time-input', () => ({
  DateInput: (p: { value: string; onChange: (e: unknown) => void }) => (
    <input aria-label="date" value={p.value} onChange={p.onChange} />
  ),
}))

import { EmployeeEditHolidaysPanel } from './EmployeeEditHolidaysPanel'

describe('adding a holiday (AB-1, AB-2)', () => {
  beforeEach(() => create.mockReset())

  it('asks about booked visits, sends the answer and names the visits that need cover', async () => {
    create
      .mockRejectedValueOnce(
        new ApiError('They are booked', 409, {
          code: 'ABSENCE_HAS_BOOKED_VISITS',
          message: 'They are booked on 1 visit during this holiday.',
          total: 1,
          visits: [{ scheduledJobId: 'j', jobName: 'Morning call', serviceUserName: 'Abeeha Test', start: '2027-07-05T09:00:00Z', end: null }],
        }),
      )
      .mockResolvedValueOnce({
        data: {},
        scheduleImpact: {
          jobsCancelled: 0,
          jobsUnallocated: 1,
          jobIds: ['j'],
          visits: [{ scheduledJobId: 'j', jobName: 'Morning call', start: '2027-07-05T09:00:00Z' }],
        },
      })
    render(<EmployeeEditHolidaysPanel employeeId="e1" />)
    fireEvent.click(screen.getByTestId('employee-edit-holidays-add'))
    const [from, to] = screen.getAllByLabelText('date')
    fireEvent.change(from!, { target: { value: '2027-07-05' } })
    fireEvent.change(to!, { target: { value: '2027-07-09' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Booked on visits during this holiday')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Take them off' }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2))
    expect(create.mock.calls[0]![0]).not.toHaveProperty('applyToSchedule')
    expect(create.mock.calls[1]![0]).toMatchObject({ bookedVisits: 'UNASSIGN' })
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith('Holiday recorded', expect.stringContaining('Morning call')),
    )
  })
})
