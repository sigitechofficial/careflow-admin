import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAuthStore } from '@/features/auth/store'
import type { AuthUser } from '@/features/auth/types'
import type { CalendarEventTypeRow } from '@/features/service-users/calendar/types/service-user-calendar.types'

/** Settings › Calendar event types (SU events A-E3). */
const m = vi.hoisted(() => ({
  rows: [] as CalendarEventTypeRow[],
  create: vi.fn(),
  update: vi.fn(),
}))
vi.mock('@/features/service-users/calendar/hooks/useCalendarEventTypesAdmin', () => ({
  useAllCalendarEventTypes: () => ({ data: m.rows, isLoading: false, error: null }),
  useCalendarEventTypeMutations: () => ({
    create: { mutateAsync: m.create, isPending: false },
    update: { mutateAsync: m.update, isPending: false },
  }),
}))

import { CalendarEventTypesSettingsPanel, codeForTypeName } from './CalendarEventTypesSettingsPanel'

const row = (code: string, name: string, sortOrder: number, showToCarers: boolean, isActive = true): CalendarEventTypeRow => ({
  id: code.toLowerCase(),
  code,
  name,
  sortOrder,
  showToCarers,
  isActive,
  color: '#2563EB',
})

const signIn = (permissions: string[]) =>
  useAuthStore.setState({ user: { id: 'u1', email: 'x@y.z', displayName: 'X', role: 'admin', permissions } as AuthUser })

const ALL = [
  'service_users.calendar_event_types.read',
  'service_users.calendar_event_types.create',
  'service_users.calendar_event_types.update',
]

beforeEach(() => {
  m.rows = [row('GP_APPOINTMENT', 'GP Appointment', 30, true), row('ASSESSMENT', 'Assessment', 90, false)]
  m.create.mockReset().mockResolvedValue({})
  m.update.mockReset().mockResolvedValue({})
})
afterEach(() => useAuthStore.setState({ user: null }))

describe('Calendar event types settings', () => {
  it('lists each type in order with whether carers see it', () => {
    signIn(ALL)
    render(<CalendarEventTypesSettingsPanel />)
    expect(within(screen.getByTestId('calendar-event-type-GP_APPOINTMENT')).getByText('Shown to carers')).toBeInTheDocument()
    expect(within(screen.getByTestId('calendar-event-type-ASSESSMENT')).getByText('Hidden from carers')).toBeInTheDocument()
  })

  it('adds a type with a code made from its name, after the last one', async () => {
    signIn(ALL)
    render(<CalendarEventTypesSettingsPanel />)
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Abeeha dentist' } })
    await userEvent.click(screen.getByLabelText('Show to carers'))
    await userEvent.click(screen.getByRole('button', { name: 'Add type' }))
    expect(m.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Abeeha dentist', code: 'ABEEHA_DENTIST', showToCarers: true, sortOrder: 100 }),
    )
  })

  it('switches a type off and on', async () => {
    signIn(ALL)
    render(<CalendarEventTypesSettingsPanel />)
    await userEvent.click(within(screen.getByTestId('calendar-event-type-ASSESSMENT')).getByRole('button', { name: 'Switch off' }))
    expect(m.update).toHaveBeenCalledWith({ id: 'assessment', payload: { isActive: false } })
  })

  it('moves a type down by swapping places with the next one', async () => {
    signIn(ALL)
    render(<CalendarEventTypesSettingsPanel />)
    await userEvent.click(screen.getByRole('button', { name: 'Move GP Appointment down' }))
    expect(m.update).toHaveBeenNthCalledWith(1, { id: 'gp_appointment', payload: { sortOrder: 90 } })
    expect(m.update).toHaveBeenNthCalledWith(2, { id: 'assessment', payload: { sortOrder: 30 } })
  })

  it('edits the name, colour and Show to carers', async () => {
    signIn(ALL)
    render(<CalendarEventTypesSettingsPanel />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit Assessment' }))
    await userEvent.click(screen.getByLabelText('Show to carers', { selector: '#cet-edit-assessment' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(m.update).toHaveBeenCalledWith({
      id: 'assessment',
      payload: { name: 'Assessment', color: '#2563EB', showToCarers: true },
    })
  })

  it('is read only without the edit permissions, and closed without read', () => {
    signIn(['service_users.calendar_event_types.read'])
    const { unmount } = render(<CalendarEventTypesSettingsPanel />)
    expect(screen.queryByRole('button', { name: 'Add type' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Switch off' })).toBeNull()
    unmount()
    signIn([])
    render(<CalendarEventTypesSettingsPanel />)
    expect(screen.getByText('You don’t have access to calendar event types.')).toBeInTheDocument()
  })

  it('makes a unique code when the name is already taken', () => {
    expect(codeForTypeName('GP appointment', ['GP_APPOINTMENT'])).toBe('GP_APPOINTMENT_2')
    expect(codeForTypeName('  ', [])).toBe('TYPE')
  })
})
