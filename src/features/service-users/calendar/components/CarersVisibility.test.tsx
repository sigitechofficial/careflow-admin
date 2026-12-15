import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { CalendarEventTypeRow, ServiceUserCalendarEvent } from '../types/service-user-calendar.types'
import {
  CalendarEventForm,
  carerVisibilityEffect,
  eventToFormValues,
  formValuesToPayload,
} from './CalendarEventForm'
import { CalendarEventCard } from './CalendarEventCard'
import { CalendarMonthView } from './CalendarMonthView'

/** SU events A-E2 (per-event Carers choice) and A-E4 (Carers see this marker). */
const type = (id: string, showToCarers: boolean): CalendarEventTypeRow => ({
  id,
  name: showToCarers ? 'GP Appointment' : 'Assessment',
  code: showToCarers ? 'GP_APPOINTMENT' : 'ASSESSMENT',
  sortOrder: 0,
  isActive: true,
  showToCarers,
})
const types = [type('gp', true), type('assess', false)]

describe('Carers choice in the event dialog', () => {
  it('follows the type unless the event overrides it, and never shows a cancelled event', () => {
    expect(carerVisibilityEffect({ carerVisibility: 'INHERIT', eventTypeId: 'gp', status: 'SCHEDULED' }, types).visible).toBe(true)
    expect(carerVisibilityEffect({ carerVisibility: 'INHERIT', eventTypeId: 'assess', status: 'SCHEDULED' }, types).visible).toBe(false)
    expect(carerVisibilityEffect({ carerVisibility: 'SHOW', eventTypeId: 'assess', status: 'SCHEDULED' }, types).visible).toBe(true)
    expect(carerVisibilityEffect({ carerVisibility: 'HIDE', eventTypeId: 'gp', status: 'SCHEDULED' }, types).visible).toBe(false)
    expect(carerVisibilityEffect({ carerVisibility: 'SHOW', eventTypeId: 'gp', status: 'CANCELLED' }, types)).toEqual({
      visible: false,
      text: 'Carers won’t see this while it is cancelled.',
    })
  })

  it('says what carers will see under the choice, naming the type’s setting', () => {
    const values = { ...eventToFormValues(null), eventTypeId: 'gp' }
    render(<CalendarEventForm values={values} onChange={() => {}} eventTypes={types} />)
    expect(screen.getByTestId('calendar-event-carers')).toHaveTextContent('Use the type’s setting (Shown)')
    expect(screen.getByTestId('calendar-event-carers-effect')).toHaveTextContent(
      'Carers will see this on the person’s visits that day',
    )
  })

  it('saves the choice, and starts on the type’s setting', () => {
    expect(eventToFormValues(null).carerVisibility).toBe('INHERIT')
    const values = { ...eventToFormValues(null), title: 'Abeeha', carerVisibility: 'HIDE' as const }
    expect(formValuesToPayload(values).carerVisibility).toBe('HIDE')
  })
})

const ev = (visibleToCarers: boolean): ServiceUserCalendarEvent =>
  ({
    id: visibleToCarers ? 'shown' : 'hidden',
    title: visibleToCarers ? 'Abeeha GP appointment' : 'Abeeha assessment',
    startDateTime: '2026-07-16T13:00:00.000Z',
    endDateTime: null,
    allDay: false,
    status: 'SCHEDULED',
    eventType: null,
    location: null,
    carerVisibility: 'INHERIT',
    visibleToCarers,
  }) as unknown as ServiceUserCalendarEvent

describe('Carers see this marker', () => {
  it('is on day and week cards only for events carers see', () => {
    const { rerender } = render(<CalendarEventCard event={ev(true)} />)
    expect(screen.getByTestId('carers-see-this')).toHaveTextContent('Carers see this')
    rerender(<CalendarEventCard event={ev(false)} compact />)
    expect(screen.queryByTestId('carers-see-this')).toBeNull()
    rerender(<CalendarEventCard event={ev(true)} compact />)
    expect(screen.getByTestId('carers-see-this')).toBeInTheDocument()
  })

  it('is a small eye in the month view', () => {
    render(
      <CalendarMonthView
        year={2026}
        month={6}
        selectedDay={16}
        eventsByDate={{ '2026-07-16': [ev(true), ev(false)] }}
        onSelectDay={() => {}}
      />,
    )
    const markers = screen.getAllByTestId('carers-see-this')
    expect(markers).toHaveLength(1)
    expect(markers[0]).toHaveAttribute('title', 'Carers see this')
  })
})
