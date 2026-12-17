import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/shared/api/api-client'
import { useAuthStore } from '@/features/auth/store'
import type { AuthUser } from '@/features/auth/types'
import {
  calendarSaveErrorMessage,
  formValuesToPayload,
  validateCalendarEventTimes,
  type CalendarEventFormValues,
} from './CalendarEventForm'

/** Add / edit event dialog fixes: E1 refusals shown, E2 end time without end date, E3 status words, E5 start time. */
const { create, noTypes, noPeople } = vi.hoisted(() => ({
  create: { mutateAsync: vi.fn(), isPending: false },
  noTypes: [] as never[],
  noPeople: [] as never[],
}))
vi.mock('../hooks/useCalendarEventTypes', () => ({ useCalendarEventTypes: () => ({ data: noTypes }) }))
vi.mock('../hooks/useServiceUsersForCalendar', () => ({ useServiceUsersForCalendar: () => ({ data: noPeople, isLoading: false }) }))
vi.mock('../hooks/useCalendarNotifyOptions', () => ({ useCalendarNotifyOptions: () => ({ data: undefined, isError: false }) }))
vi.mock('../hooks/useServiceUserCalendarEvents', () => ({
  useCalendarEventMutations: () => ({
    create,
    update: { mutateAsync: vi.fn(), isPending: false },
    remove: { mutateAsync: vi.fn(), isPending: false },
  }),
}))

import { CalendarEventDialog } from './CalendarEventDialog'

const base: CalendarEventFormValues = {
  title: 'Abeeha GP appointment',
  eventTypeId: '',
  startDate: '2026-07-16',
  startTime: '10:00',
  endDate: '',
  endTime: '',
  allDay: false,
  location: '',
  description: '',
  status: 'SCHEDULED',
  reminderBeforeMinutes: '',
  notifyKeyWorker: false,
  notifyNamedNurse: false,
  notifyManager: false,
}

describe('event times', () => {
  it('E2: an end time with no end date ends on the start date (summer time: London is UTC+1)', () => {
    const p = formValuesToPayload({ ...base, endTime: '11:00' })
    expect(p.startDateTime).toBe('2026-07-16T09:00:00.000Z')
    expect(p.endDateTime).toBe('2026-07-16T10:00:00.000Z')
  })

  it('E5: no start time is refused unless all day; nothing is made up', () => {
    expect(validateCalendarEventTimes({ ...base, startTime: '' })).toEqual({
      startTime: 'Enter a start time, or tick All day.',
    })
    expect(validateCalendarEventTimes({ ...base, startTime: '', allDay: true })).toEqual({})
  })

  it('E1: the end must be after the start; an end date needs an end time', () => {
    expect(validateCalendarEventTimes({ ...base, endTime: '09:30' })).toEqual({ endTime: 'The end must be after the start.' })
    expect(validateCalendarEventTimes({ ...base, endTime: '10:00' })).toEqual({ endTime: 'The end must be after the start.' })
    expect(validateCalendarEventTimes({ ...base, endDate: '2026-07-17' })).toEqual({
      endTime: 'Enter an end time, or clear the end date.',
    })
    expect(validateCalendarEventTimes({ ...base, allDay: true, endDate: '2026-07-15' })).toEqual({
      endDate: 'The end date can’t be before the start date.',
    })
    expect(validateCalendarEventTimes({ ...base, endDate: '2026-07-17', endTime: '09:00' })).toEqual({})
  })

  it('E1: server refusals in office wording', () => {
    expect(calendarSaveErrorMessage('endDateTime must be after startDateTime')).toBe('The end must be after the start.')
    expect(calendarSaveErrorMessage('Invalid event type')).toBe('That event type is no longer available. Choose another type.')
    expect(calendarSaveErrorMessage('')).toBe('The event could not be saved. Please try again.')
  })
})

describe('Add event dialog', () => {
  beforeEach(() => {
    create.mutateAsync.mockReset()
    useAuthStore.setState({
      user: { id: 'u1', email: 'x@y.z', displayName: 'X', role: 'admin', permissions: ['service_users.calendar.create'] } as AuthUser,
    })
  })

  const open = () => render(<CalendarEventDialog open onOpenChange={vi.fn()} fixedServiceUserId="su-1" defaultDate="2026-07-16" />)

  it('E3: the status shows words, not codes', () => {
    open()
    expect(screen.getByText('Scheduled')).toBeInTheDocument()
    expect(screen.queryByText('SCHEDULED')).toBeNull()
  })

  it('E1: a refused save stays open and says why, inside the dialog', async () => {
    create.mutateAsync.mockRejectedValue(new ApiError('endDateTime must be after startDateTime', 400))
    open()
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Abeeha appointment' } })
    await userEvent.click(screen.getByRole('button', { name: 'Save event' }))
    await waitFor(() => expect(screen.getByTestId('calendar-event-save-error')).toHaveTextContent('The end must be after the start.'))
  })

  it('E1: an end before the start is caught on the End field before saving', async () => {
    open()
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Abeeha appointment' } })
    fireEvent.change(screen.getByLabelText('Start time *'), { target: { value: '10:00' } })
    fireEvent.change(screen.getByLabelText('End time'), { target: { value: '09:00' } })
    await userEvent.click(screen.getByRole('button', { name: 'Save event' }))
    expect(screen.getByText('The end must be after the start.')).toBeInTheDocument()
    expect(create.mutateAsync).not.toHaveBeenCalled()
  })
})
