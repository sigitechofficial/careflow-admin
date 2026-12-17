import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { CalendarNotifyOptions } from '../types/service-user-calendar.types'
import { eventToFormValues, formValuesToPayload, formValuesToUpdatePayload } from './CalendarEventForm'
import { CalendarNotifyFields } from './CalendarNotifyFields'

const none = { notifyKeyWorker: false, notifyNamedNurse: false, notifyManager: false }
const options = (over: Partial<CalendarNotifyOptions> = {}): CalendarNotifyOptions => ({
  careAppNotices: true,
  keyWorker: { name: 'Abeeha Ali', website: true, careApp: true, isYou: false },
  namedNurse: null,
  managers: ['A One', 'B Two', 'C Three', 'D Four'].map(name => ({ name, isYou: false })),
  ...over,
})

function show(o: CalendarNotifyOptions | undefined, values = none, hasReminder = false) {
  const onChange = vi.fn()
  render(<CalendarNotifyFields values={values} onChange={onChange} options={o} hasReminder={hasReminder} />)
  return onChange
}

describe('Notify on a service user event (CAL-2)', () => {
  it('says who each box reaches and where', () => {
    const onChange = show(options())
    expect(screen.getByText('Abeeha Ali: Care app and website')).toBeInTheDocument()
    expect(screen.getByText('A One, B Two, C Three and 1 more: website')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Key worker' }))
    expect(onChange).toHaveBeenCalledWith({ notifyKeyWorker: true })
  })

  it('a box that reaches nobody says why and cannot be ticked', () => {
    show(options())
    expect(screen.getByText('No named nurse is set for this person. Add one in Personal Details.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Named nurse' })).toBeDisabled()
  })

  it('one ticked earlier that now reaches nobody can still be unticked', () => {
    const onChange = show(options(), { ...none, notifyNamedNurse: true })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Named nurse' }))
    expect(onChange).toHaveBeenCalledWith({ notifyNamedNurse: false })
  })

  it('explains someone with no sign-in, and Care app notices being off', () => {
    show(options({ careAppNotices: false, keyWorker: { name: 'Abeeha Ali', website: false, careApp: false, isYou: false } }))
    expect(screen.getByText(/no website sign-in, and Care app notices are off/)).toBeInTheDocument()
  })

  it('asks who should get a reminder when nobody is ticked', () => {
    show(options(), none, true)
    expect(screen.getByRole('status')).toHaveTextContent('Tick who should get the reminder')
  })

  it('works as before when the details cannot be loaded', () => {
    show(undefined)
    for (const name of ['Key worker', 'Named nurse', 'Managers']) expect(screen.getByRole('checkbox', { name })).toBeEnabled()
  })

  it('emptying the reminder, place or notes on an edit clears them on the server', () => {
    const v = { ...eventToFormValues(null), title: 'Abeeha', startDate: '2026-12-18', startTime: '10:00' }
    expect(formValuesToUpdatePayload(v)).toMatchObject({ reminderBeforeMinutes: null, location: null, description: null, endDateTime: null })
    expect(formValuesToPayload(v).reminderBeforeMinutes).toBeUndefined()
  })
})
