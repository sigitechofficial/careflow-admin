import * as React from 'react'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { useAuthStore } from '@/features/auth/store'
import type { ServiceUserCalendarEvent } from '../types/service-user-calendar.types'
import { useCalendarEventTypes } from '../hooks/useCalendarEventTypes'
import { useCalendarEventMutations } from '../hooks/useServiceUserCalendarEvents'
import { useCalendarNotifyOptions } from '../hooks/useCalendarNotifyOptions'
import { useServiceUsersForCalendar } from '../hooks/useServiceUsersForCalendar'
import {
  CalendarEventForm,
  CalendarEventFormActions,
  calendarSaveErrorMessage,
  eventToFormValues,
  formValuesToPayload,
  formValuesToUpdatePayload,
  validateCalendarEventTimes,
  type CalendarEventFormValues,
} from './CalendarEventForm'
import { extractApiErrorMessage } from '@/shared/lib/toast'

import { formatOrganisationDay } from '@/shared/lib/organisation-display-format.store'
export function CalendarEventDialog({
  open,
  onOpenChange,
  fixedServiceUserId,
  event,
  defaultDate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** When set (profile tab), service user is fixed. Global calendar leaves this unset. */
  fixedServiceUserId?: string
  event?: ServiceUserCalendarEvent | null
  defaultDate?: string
}) {
  const can = useAuthStore(s => s.can)
  const canCreate = can('service_users.calendar.create')
  const canUpdate = can('service_users.calendar.update')
  const canDelete = can('service_users.calendar.delete')
  const readOnly = event ? !canUpdate : !canCreate
  const showServiceUserPicker = !fixedServiceUserId && !event

  const { data: eventTypes = [] } = useCalendarEventTypes()
  const { data: serviceUserOptions = [], isLoading: loadingServiceUsers } = useServiceUsersForCalendar(
    open && showServiceUserPicker,
  )

  const [pickedServiceUserId, setPickedServiceUserId] = React.useState('')
  const activeServiceUserId = fixedServiceUserId ?? event?.serviceUserId ?? pickedServiceUserId

  const notifyOptions = useCalendarNotifyOptions(activeServiceUserId || undefined, open)

  const { create, update, remove } = useCalendarEventMutations(activeServiceUserId || '__pending__')

  const [values, setValues] = React.useState<CalendarEventFormValues>(() => {
    const base = eventToFormValues(event)
    if (!event && defaultDate) base.startDate = defaultDate
    return base
  })
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  /** E1: why the server refused the last save (shown in the dialog). */
  const [saveError, setSaveError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!open) return
    const base = eventToFormValues(event)
    if (!event && defaultDate) base.startDate = defaultDate
    if (!event && !base.eventTypeId) {
      const customerType = eventTypes.find(t => t.code === 'CUSTOMER_EVENT')
      if (customerType) base.eventTypeId = customerType.id
    }
    setValues(base)
    setErrors({})
    setSaveError(null)
    if (fixedServiceUserId) setPickedServiceUserId(fixedServiceUserId)
    else if (!event) setPickedServiceUserId('')
  }, [open, event, defaultDate, eventTypes, fixedServiceUserId])

  const validate = () => {
    const e: Record<string, string> = {}
    if (showServiceUserPicker && !pickedServiceUserId) {
      e.serviceUserId = 'Service user is required'
    }
    if (!activeServiceUserId) e.serviceUserId = 'Service user is required'
    if (!values.title.trim()) e.title = 'Title is required'
    Object.assign(e, validateCalendarEventTimes(values))
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSave = async () => {
    if (!validate() || !activeServiceUserId) return
    setSaveError(null)
    try {
      if (event) {
        await update.mutateAsync({ eventId: event.id, payload: formValuesToUpdatePayload(values) })
      } else {
        await create.mutateAsync(formValuesToPayload(values))
      }
    } catch (err) {
      setSaveError(calendarSaveErrorMessage(extractApiErrorMessage(err)))
      return
    }
    onOpenChange(false)
  }

  const handleDelete = async () => {
    if (!event || !canDelete || !activeServiceUserId) return
    if (!window.confirm('Delete this calendar event?')) return
    setSaveError(null)
    try {
      await remove.mutateAsync(event.id)
    } catch (err) {
      setSaveError(calendarSaveErrorMessage(extractApiErrorMessage(err, 'The event could not be deleted. Please try again.')))
      return
    }
    onOpenChange(false)
  }

  const loading = create.isPending || update.isPending || remove.isPending
  const createTitle = showServiceUserPicker ? 'Add Service User Event' : 'Add Customer Event'
  const editTitle = showServiceUserPicker ? 'Edit Service User Event' : 'Edit customer event'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[90vh] max-w-lg flex-col overflow-hidden p-0"
        data-testid="calendar-event-dialog"
      >
        <DialogHeader>
          <DialogTitle>{event ? editTitle : createTitle}</DialogTitle>
          <DialogDescription>
            {defaultDate && !event ? (
              <span>
                Date <strong>{formatOrganisationDay(defaultDate)}</strong> is prefilled. Choose service user, event type, time, and
                notes.
              </span>
            ) : (
              'Appointments, birthdays, reviews, and reminders — not scheduling visits.'
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="overflow-y-auto">
          <CalendarEventForm
            values={values}
            onChange={setValues}
            eventTypes={eventTypes}
            errors={errors}
            readOnly={readOnly}
            showServiceUserPicker={showServiceUserPicker}
            serviceUserId={pickedServiceUserId}
            serviceUserOptions={serviceUserOptions}
            loadingServiceUsers={loadingServiceUsers}
            onServiceUserChange={setPickedServiceUserId}
            notifyOptions={activeServiceUserId && !notifyOptions.isError ? notifyOptions.data : undefined}
          />
          {saveError ? (
            <p
              className="mt-4 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              role="alert"
              data-testid="calendar-event-save-error"
            >
              {saveError}
            </p>
          ) : null}
        </DialogBody>
        <DialogFooter className="flex-wrap justify-between gap-3 sm:justify-between">
          {event && canDelete ? (
            <button
              type="button"
              className="text-sm text-destructive hover:underline"
              onClick={() => void handleDelete()}
              disabled={loading}
            >
              Delete event
            </button>
          ) : (
            <span className="hidden sm:block" />
          )}
          {!readOnly ? (
            <CalendarEventFormActions
              onCancel={() => onOpenChange(false)}
              onSubmit={() => void handleSave()}
              submitLabel={event ? 'Save changes' : 'Save event'}
              loading={loading}
              canSubmit={!!activeServiceUserId || !showServiceUserPicker}
              compact
            />
          ) : (
            <CalendarEventFormActions
              onCancel={() => onOpenChange(false)}
              onSubmit={() => onOpenChange(false)}
              submitLabel="Close"
              compact
            />
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
