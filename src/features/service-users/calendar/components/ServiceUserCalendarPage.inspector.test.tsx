import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ApiError } from '@/shared/api/api-client'
import { useAuthStore } from '@/features/auth/store'
import type { AuthUser } from '@/features/auth/types'

const calendar = vi.hoisted(() => ({ error: null as unknown }))

vi.mock('../hooks/useServiceUserCalendar', () => ({
  useGlobalServiceUserCalendar: () => ({ isLoading: false, isError: Boolean(calendar.error), error: calendar.error, data: undefined }),
}))
vi.mock('../hooks/useCalendarEventTypes', () => ({ useCalendarEventTypes: () => ({ data: [] }) }))
vi.mock('@/shared/lib/api-base', () => ({ getApiBaseUrl: () => 'http://api.test' }))
vi.mock('@/features/locations/hooks/useGlobalLocationScope', () => ({ useGlobalLocationScope: () => ({ locationId: null }) }))

import { ServiceUserCalendarPage } from './ServiceUserCalendarPage'

const signIn = (role: AuthUser['role']) =>
  useAuthStore.setState({ user: { id: 'u1', email: 'x@y.z', displayName: 'X', role, permissions: ['service_users.calendar.read'] } as AuthUser })

afterEach(() => {
  useAuthStore.setState({ user: null })
  calendar.error = null
})

describe('Calendar when the events cannot be loaded', () => {
  it('tells a temporary inspector calmly that it is not part of their access', () => {
    signIn('temporary_inspector')
    calendar.error = new ApiError('This is not available with inspector access.', 403)
    render(<ServiceUserCalendarPage serviceUserId="su-1" embedded />)
    expect(screen.getByTestId('calendar-not-available')).toHaveTextContent('Not available with inspector access.')
    expect(screen.queryByText('Failed to load calendar events.')).toBeNull()
  })

  it('still reports a real failure to office users', () => {
    signIn('admin')
    calendar.error = new ApiError('Server error', 500)
    render(<ServiceUserCalendarPage serviceUserId="su-1" embedded />)
    expect(screen.getByText('Failed to load calendar events.')).toBeInTheDocument()
  })

  it('still reports a real failure (not a refusal) to an inspector', () => {
    signIn('temporary_inspector')
    calendar.error = new ApiError('Server error', 500)
    render(<ServiceUserCalendarPage serviceUserId="su-1" embedded />)
    expect(screen.getByText('Failed to load calendar events.')).toBeInTheDocument()
  })
})
