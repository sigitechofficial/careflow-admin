import {
  isoToOrgDatetimeLocal,
  orgDatetimeLocalToIso,
} from '@/shared/lib/operational-day.util'
import { formatOrganisationDate, formatOrganisationTime } from '@/shared/lib/organisation-display-format.store'

// Dates and times are shown and entered in the organisation timezone, not the device's.

export function formatCommunicationNoteDate(iso: string): string {
  return formatOrganisationDate(iso)
}

export function formatCommunicationNoteTime(iso: string): string {
  return formatOrganisationTime(iso)
}

export function toDatetimeLocalValue(d: Date): string {
  if (Number.isNaN(d.getTime())) return ''
  return isoToOrgDatetimeLocal(d.toISOString())
}

export function datetimeLocalToIso(value: string): string {
  const iso = orgDatetimeLocalToIso(value)
  if (!iso) throw new Error('Invalid date')
  return iso
}
