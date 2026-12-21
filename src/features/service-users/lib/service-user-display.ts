import type { ServiceUserDetail } from '@/features/service-users/types'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'

/** Date of birth (a calendar day stored at UTC midnight) in the organisation's date format. */
export function formatServiceUserDob(iso: string | null | undefined): string {
  if (!iso) return '—'
  return formatOrganisationDate(iso, { utc: true })
}

export function serviceUserDisplayName(d: ServiceUserDetail | null | undefined): string {
  if (!d) return 'Service user'
  return serviceUserLegalDisplayName(d)
}

export function serviceUserLegalDisplayName(d: {
  firstName?: string | null
  lastName?: string | null
  preferredName?: string | null
}): string {
  const legal = [d.firstName, d.lastName].filter(Boolean).join(' ').trim()
  if (d.preferredName?.trim()) {
    return legal ? `${legal} (${d.preferredName.trim()})` : d.preferredName.trim()
  }
  return legal || 'Service user'
}

export function serviceUserGivenName(d: ServiceUserDetail | null | undefined): string {
  if (!d) return 'this service user'
  return d.preferredName?.trim() || d.firstName?.trim() || 'this service user'
}
