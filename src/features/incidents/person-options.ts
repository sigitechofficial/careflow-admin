import type { ComboboxOption } from '@/shared/ui/combobox'
import { formatOrganisationIsoDate } from '@/shared/lib/organisation-display-format.store'

/**
 * Picker entries for people, with enough under the name to tell two people with the same name apart
 * (I-5). Every incident picker uses these, so nobody is offered two identical entries.
 */
type ServiceUserRow = {
  id: string
  firstName?: string | null
  lastName?: string | null
  preferredName?: string | null
  serviceUserNumber?: string | null
  dateOfBirth?: string | null
  location?: { name: string; displayLabel?: string } | null
}

type EmployeeRow = {
  id: string
  fullName?: string | null
  firstName?: string | null
  lastName?: string | null
  username?: string | null
  employeeNumber?: string | null
  jobTitle?: { name: string } | null
  location?: { name: string } | null
}

const joined = (parts: Array<string | null | undefined | false>) =>
  parts.map((p) => (p ? p.trim() : '')).filter(Boolean).join(' · ') || undefined

const fullName = (r: { firstName?: string | null; lastName?: string | null }) =>
  [r.firstName, r.lastName].filter(Boolean).join(' ')

/** "SU-0012 · Born 4 Mar 1941 · Known as Abi · Leeds" */
export function serviceUserOption(r: ServiceUserRow): ComboboxOption {
  const knownAs = r.preferredName?.trim()
  const born = r.dateOfBirth ? formatOrganisationIsoDate(r.dateOfBirth.slice(0, 10)) : ''
  return {
    value: r.id,
    label: fullName(r) || 'Unnamed',
    description: joined([
      r.serviceUserNumber,
      born && `Born ${born}`,
      knownAs && knownAs.toLowerCase() !== r.firstName?.trim().toLowerCase() && `Known as ${knownAs}`,
      r.location?.displayLabel || r.location?.name,
    ]),
  }
}

/** "Care Assistant · #1042 · Leeds", or the login name when there is no staff number. */
export function employeeOption(r: EmployeeRow): ComboboxOption {
  return {
    value: r.id,
    label: r.fullName?.trim() || fullName(r) || 'Unnamed',
    description: joined([r.jobTitle?.name, staffRef(r), r.location?.name]),
  }
}

/** Staff number, or the login name when there is none. */
export function staffRef(r: { employeeNumber?: string | null; username?: string | null }): string | null {
  if (r.employeeNumber?.trim()) return `#${r.employeeNumber.trim()}`
  return r.username?.trim() ? `@${r.username.trim()}` : null
}
