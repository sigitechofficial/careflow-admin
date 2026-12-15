import * as React from 'react'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label, Textarea } from '@/shared/ui/form-field'
import { Checkbox } from '@/shared/ui/toggle-controls'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import type {
  CalendarEventCarerVisibility,
  CalendarEventTypeRow,
  ServiceUserCalendarEvent,
} from '../types/service-user-calendar.types'
import type { ServiceUserPickerOption } from '../hooks/useServiceUsersForCalendar'

import { DateInput, TimeInput } from '@/shared/ui/date-time-input'
import { dayKeyFromInstant, formatOpsHm, combineOperationalDateAndHm, orgDayStartIso, orgDayEndIso } from '@/shared/lib/operational-day.util'
export type CalendarEventFormValues = {
  title: string
  eventTypeId: string
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  allDay: boolean
  location: string
  description: string
  status: string
  reminderBeforeMinutes: string
  notifyKeyWorker: boolean
  notifyNamedNurse: boolean
  notifyManager: boolean
  carerVisibility: CalendarEventCarerVisibility
}

export function eventToFormValues(ev?: ServiceUserCalendarEvent | null): CalendarEventFormValues {
  // A5: dates and times are shown and entered in organisation time, not the browser's.
  const start = ev?.startDateTime ?? new Date().toISOString()
  const end = ev?.endDateTime ?? null
  return {
    title: ev?.title ?? '',
    eventTypeId: ev?.eventTypeId ?? '',
    startDate: dayKeyFromInstant(start),
    startTime: formatOpsHm(start),
    endDate: end ? dayKeyFromInstant(end) : '',
    endTime: end ? formatOpsHm(end) : '',
    allDay: ev?.allDay ?? false,
    location: ev?.location ?? '',
    description: ev?.description ?? '',
    status: ev?.status ?? 'SCHEDULED',
    reminderBeforeMinutes: ev?.reminderBeforeMinutes != null ? String(ev.reminderBeforeMinutes) : '',
    notifyKeyWorker: ev?.notifyKeyWorker ?? false,
    notifyNamedNurse: ev?.notifyNamedNurse ?? false,
    notifyManager: ev?.notifyManager ?? false,
    carerVisibility: ev?.carerVisibility ?? 'INHERIT',
  }
}

/**
 * A-E2: what carers will see, with the same rule as the server (not cancelled, and Show, or the type's
 * setting with a type shown to carers).
 */
export function carerVisibilityEffect(
  values: Pick<CalendarEventFormValues, 'carerVisibility' | 'eventTypeId' | 'status'>,
  eventTypes: readonly CalendarEventTypeRow[],
): { visible: boolean; text: string } {
  if (values.status === 'CANCELLED') return { visible: false, text: 'Carers won’t see this while it is cancelled.' }
  const type = eventTypes.find(t => t.id === values.eventTypeId)
  const visible =
    values.carerVisibility === 'SHOW' || (values.carerVisibility === 'INHERIT' && type?.showToCarers === true)
  if (visible) {
    return {
      visible,
      text: 'Carers will see this on the person’s visits that day, and under “Coming up” on visits in the days before.',
    }
  }
  if (values.carerVisibility === 'INHERIT' && !type) {
    return { visible, text: 'Carers won’t see this. Choose an event type shown to carers, or Show to carers.' }
  }
  return { visible, text: 'Carers won’t see this.' }
}

/** E3: what each status is called on screen. */
export const CALENDAR_EVENT_STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Scheduled',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  MISSED: 'Missed',
  RESCHEDULED: 'Rescheduled',
}

/**
 * The start and end the form describes, in organisation time (null end: none given). E2: an end time with no
 * end date is on the start date. Times are never made up: the form checks they were entered (E5).
 */
function eventInstants(values: CalendarEventFormValues): { start: string | null; end: string | null } {
  if (!values.startDate) return { start: null, end: null }
  if (values.allDay) {
    return {
      start: orgDayStartIso(values.startDate),
      end: values.endDate ? orgDayEndIso(values.endDate) : null,
    }
  }
  const start = values.startTime ? combineOperationalDateAndHm(values.startDate, values.startTime) : null
  const endDate = values.endDate || (values.endTime ? values.startDate : '')
  const end = endDate && values.endTime ? combineOperationalDateAndHm(endDate, values.endTime) : null
  return { start, end }
}

/** E1, E5: what is wrong with the form, by field, in office wording (empty when it can be saved). */
export function validateCalendarEventTimes(values: CalendarEventFormValues): Record<string, string> {
  const e: Record<string, string> = {}
  if (!values.startDate) e.startDate = 'Enter a start date.'
  if (!values.allDay && !values.startTime) e.startTime = 'Enter a start time, or tick All day.'
  if (!values.allDay && values.endDate && !values.endTime) e.endTime = 'Enter an end time, or clear the end date.'
  if (Object.keys(e).length) return e
  const { start, end } = eventInstants(values)
  if (start && end && new Date(end).getTime() <= new Date(start).getTime()) {
    e.endTime = values.allDay ? 'The end date can’t be before the start date.' : 'The end must be after the start.'
    if (values.allDay) {
      e.endDate = e.endTime
      delete e.endTime
    }
  }
  return e
}

/** E1: a refusal from the server, in office wording, to show inside the dialog. */
export function calendarSaveErrorMessage(message: string | null | undefined): string {
  const m = (message ?? '').trim()
  if (/endDateTime must be after startDateTime/i.test(m)) return 'The end must be after the start.'
  if (/^invalid event type$/i.test(m)) return 'That event type is no longer available. Choose another type.'
  if (/^service user not found$/i.test(m)) return 'This person could not be found. They may have been removed.'
  if (/^calendar event not found$/i.test(m)) return 'This event no longer exists. It may have been deleted.'
  return m || 'The event could not be saved. Please try again.'
}

export function formValuesToPayload(values: CalendarEventFormValues) {
  const { start, end } = eventInstants(values)
  const startDateTime = start ?? orgDayStartIso(values.startDate)
  const endDateTime: string | undefined = end ?? undefined
  return {
    title: values.title.trim(),
    eventTypeId: values.eventTypeId || undefined,
    startDateTime,
    endDateTime,
    allDay: values.allDay,
    location: values.location.trim() || undefined,
    description: values.description.trim() || undefined,
    status: values.status as 'SCHEDULED',
    reminderBeforeMinutes: values.reminderBeforeMinutes
      ? Number(values.reminderBeforeMinutes)
      : undefined,
    notifyKeyWorker: values.notifyKeyWorker,
    notifyNamedNurse: values.notifyNamedNurse,
    notifyManager: values.notifyManager,
    carerVisibility: values.carerVisibility,
  }
}

export function CalendarEventForm({
  values,
  onChange,
  eventTypes,
  errors,
  readOnly,
  showServiceUserPicker,
  serviceUserId,
  serviceUserOptions,
  loadingServiceUsers,
  onServiceUserChange,
}: {
  values: CalendarEventFormValues
  onChange: (v: CalendarEventFormValues) => void
  eventTypes: CalendarEventTypeRow[]
  errors?: Record<string, string>
  readOnly?: boolean
  showServiceUserPicker?: boolean
  serviceUserId?: string
  serviceUserOptions?: ServiceUserPickerOption[]
  loadingServiceUsers?: boolean
  onServiceUserChange?: (id: string) => void
}) {
  const set = (patch: Partial<CalendarEventFormValues>) => onChange({ ...values, ...patch })
  const selectedType = eventTypes.find(t => t.id === values.eventTypeId)
  const carerEffect = carerVisibilityEffect(values, eventTypes)

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {showServiceUserPicker ? (
        <div className="sm:col-span-2 space-y-2">
          <Label>Service user *</Label>
          <Select
            value={serviceUserId || '_none'}
            disabled={readOnly || loadingServiceUsers}
            onValueChange={v => onServiceUserChange?.(v === '_none' ? '' : v)}
          >
            <SelectTrigger data-testid="calendar-event-service-user">
              <SelectValue placeholder={loadingServiceUsers ? 'Loading…' : 'Select service user'} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_none">—</SelectItem>
              {serviceUserOptions?.map(su => (
                <SelectItem key={su.id} value={su.id}>
                  {su.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors?.serviceUserId ? (
            <p className="text-xs text-destructive">{errors.serviceUserId}</p>
          ) : null}
        </div>
      ) : null}

      <div className="sm:col-span-2 space-y-2">
        <Label htmlFor="cal-title">Title *</Label>
        <Input
          id="cal-title"
          value={values.title}
          disabled={readOnly}
          onChange={e => set({ title: e.target.value })}
        />
        {errors?.title ? <p className="text-xs text-destructive">{errors.title}</p> : null}
      </div>

      <div className="space-y-2">
        <Label>Event type</Label>
        <Select
          value={values.eventTypeId || '_none'}
          disabled={readOnly}
          onValueChange={v => set({ eventTypeId: v === '_none' ? '' : v })}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_none">—</SelectItem>
            {eventTypes.map(t => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Status</Label>
        <Select value={values.status} disabled={readOnly} onValueChange={v => set({ status: v })}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(CALENDAR_EVENT_STATUS_LABELS).map(([s, label]) => (
              <SelectItem key={s} value={s}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="sm:col-span-2 space-y-2">
        <Label htmlFor="cal-carers">Carers</Label>
        <Select
          value={values.carerVisibility}
          disabled={readOnly}
          onValueChange={v => set({ carerVisibility: v as CalendarEventCarerVisibility })}
        >
          <SelectTrigger id="cal-carers" data-testid="calendar-event-carers">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="INHERIT">
              {selectedType
                ? `Use the type’s setting (${selectedType.showToCarers ? 'Shown' : 'Hidden'})`
                : 'Use the type’s setting'}
            </SelectItem>
            <SelectItem value="SHOW">Show to carers</SelectItem>
            <SelectItem value="HIDE">Hide from carers</SelectItem>
          </SelectContent>
        </Select>
        <p
          className={cn('text-xs', carerEffect.visible ? 'text-teal-700 dark:text-teal-400' : 'text-muted-foreground')}
          data-testid="calendar-event-carers-effect"
        >
          {carerEffect.text}
        </p>
      </div>

      <div className="flex items-center gap-2 sm:col-span-2">
        <Checkbox
          id="cal-allday"
          checked={values.allDay}
          disabled={readOnly}
          onCheckedChange={(c: boolean | 'indeterminate') => set({ allDay: c === true })}
        />
        <Label htmlFor="cal-allday">All day</Label>
      </div>

      <div className="space-y-2">
        <Label htmlFor="cal-start-date">Start date *</Label>
        <DateInput
          id="cal-start-date"
         
          value={values.startDate}
          disabled={readOnly}
          onChange={e => set({ startDate: e.target.value })}
        />
        {errors?.startDate ? <p className="text-xs text-destructive">{errors.startDate}</p> : null}
      </div>
      {!values.allDay ? (
        <div className="space-y-2">
          <Label htmlFor="cal-start-time">Start time *</Label>
          <TimeInput
            id="cal-start-time"
           
            value={values.startTime}
            disabled={readOnly}
            onChange={e => set({ startTime: e.target.value })}
          />
          {errors?.startTime ? <p className="text-xs text-destructive">{errors.startTime}</p> : null}
        </div>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="cal-end-date">End date</Label>
        <DateInput
          id="cal-end-date"
         
          value={values.endDate}
          disabled={readOnly}
          onChange={e => set({ endDate: e.target.value })}
        />
        {errors?.endDate ? <p className="text-xs text-destructive">{errors.endDate}</p> : null}
      </div>
      {!values.allDay ? (
        <div className="space-y-2">
          <Label htmlFor="cal-end-time">End time</Label>
          <TimeInput
            id="cal-end-time"
           
            value={values.endTime}
            disabled={readOnly}
            onChange={e => set({ endTime: e.target.value })}
          />
          {errors?.endTime ? <p className="text-xs text-destructive">{errors.endTime}</p> : null}
          {!errors?.endTime && values.endTime && !values.endDate ? (
            <p className="text-xs text-muted-foreground">Ends on the start date.</p>
          ) : null}
        </div>
      ) : null}

      <div className="sm:col-span-2 space-y-2">
        <Label htmlFor="cal-location">Location</Label>
        <Input
          id="cal-location"
          value={values.location}
          disabled={readOnly}
          onChange={e => set({ location: e.target.value })}
        />
      </div>

      <div className="sm:col-span-2 space-y-2">
        <Label htmlFor="cal-desc">Notes</Label>
        <Textarea
          id="cal-desc"
          rows={3}
          value={values.description}
          disabled={readOnly}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => set({ description: e.target.value })}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="cal-reminder">Reminder (minutes before)</Label>
        <Input
          id="cal-reminder"
          type="number"
          min={1}
          value={values.reminderBeforeMinutes}
          disabled={readOnly}
          onChange={e => set({ reminderBeforeMinutes: e.target.value })}
        />
      </div>

      <div className="flex flex-col gap-2 sm:col-span-2">
        <Label>Notify</Label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={values.notifyKeyWorker}
            disabled={readOnly}
            onCheckedChange={(c: boolean | 'indeterminate') => set({ notifyKeyWorker: c === true })}
          />
          Key worker
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={values.notifyNamedNurse}
            disabled={readOnly}
            onCheckedChange={(c: boolean | 'indeterminate') => set({ notifyNamedNurse: c === true })}
          />
          Named nurse
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={values.notifyManager}
            disabled={readOnly}
            onCheckedChange={(c: boolean | 'indeterminate') => set({ notifyManager: c === true })}
          />
          Manager
        </label>
      </div>
    </div>
  )
}

export function CalendarEventFormActions({
  onCancel,
  onSubmit,
  submitLabel,
  loading,
  canSubmit,
  compact,
}: {
  onCancel: () => void
  onSubmit: () => void
  submitLabel: string
  loading?: boolean
  canSubmit?: boolean
  compact?: boolean
}) {
  return (
    <div className={cn('flex justify-end gap-2', !compact && 'mt-6')}>
      <Button type="button" variant="outline" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="button" onClick={onSubmit} disabled={loading || canSubmit === false}>
        {loading ? 'Saving…' : submitLabel}
      </Button>
    </div>
  )
}
