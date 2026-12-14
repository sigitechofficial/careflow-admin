import type { BadgeProps } from '@/shared/ui/badge'
import { formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'
import type { CqcNotificationStatus, CqcSubmissionMethod } from './types'
import { isoToOrgDatetimeLocal, orgDatetimeLocalToIso } from '@/shared/lib/operational-day.util'

export const STATUS_LABEL: Record<CqcNotificationStatus, string> = {
  DRAFT: 'Draft',
  READY: 'Ready to submit',
  SUBMITTED: 'Submitted',
  ACKNOWLEDGED: 'Acknowledged',
  NOT_REQUIRED: 'Not required',
  CANCELLED: 'Cancelled',
}

export const STATUS_ORDER: CqcNotificationStatus[] = [
  'DRAFT',
  'READY',
  'SUBMITTED',
  'ACKNOWLEDGED',
  'NOT_REQUIRED',
  'CANCELLED',
]

export function statusVariant(status: CqcNotificationStatus): BadgeProps['variant'] {
  switch (status) {
    case 'DRAFT':
      return 'outline'
    case 'READY':
      return 'info'
    case 'SUBMITTED':
      return 'success'
    case 'ACKNOWLEDGED':
      return 'solid-success'
    default:
      return 'muted'
  }
}

export const METHOD_LABEL: Record<CqcSubmissionMethod, string> = {
  PROVIDER_PORTAL: 'CQC provider portal',
  EMAIL_FORM: 'CQC form by email',
}

/** A5: "2026-11-19T10:30" for a date-and-time box, in organisation time (Settings › General). */
export function toLocalInput(iso: string | null | undefined): string {
  return isoToOrgDatetimeLocal(iso)
}

/** A5: organisation wall time → ISO; null when empty or invalid. */
export function fromLocalInput(value: string): string | null {
  return orgDatetimeLocalToIso(value) || null
}

/** Date and time in the organisation's format and time zone (Settings › General). */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return formatOrganisationDateTime(iso)
}
