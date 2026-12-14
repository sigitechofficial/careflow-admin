/**
 * Who reported an incident (matches the API's INCIDENT_REPORTER_TYPES). Staff covers anyone employed —
 * carers, seniors, office staff and managers; the rest are people outside the workforce.
 */
export const INCIDENT_REPORTER_TYPES = ['STAFF', 'SERVICE_USER', 'FAMILY', 'PROFESSIONAL', 'PUBLIC', 'ANONYMOUS'] as const
export type IncidentReporterType = (typeof INCIDENT_REPORTER_TYPES)[number]

/** How the report reached us. CARER_APP is set by the app only. */
export const INCIDENT_REPORT_CHANNELS = ['CARER_APP', 'PHONE', 'EMAIL', 'IN_PERSON', 'LETTER', 'OTHER'] as const
export type IncidentReportChannel = (typeof INCIDENT_REPORT_CHANNELS)[number]
export const OFFICE_REPORT_CHANNELS = INCIDENT_REPORT_CHANNELS.filter((c) => c !== 'CARER_APP')

export const REPORTER_TYPE_LABEL: Record<IncidentReporterType, string> = {
  STAFF: 'Staff member',
  SERVICE_USER: 'Service user',
  FAMILY: 'Family or representative',
  PROFESSIONAL: 'Professional',
  PUBLIC: 'Member of the public',
  ANONYMOUS: 'Anonymous',
}

/** Shown under each choice on the Raise form. */
export const REPORTER_TYPE_HINT: Record<IncidentReporterType, string> = {
  STAFF: 'A carer, senior, office staff or manager',
  SERVICE_USER: 'The person we support told us themselves',
  FAMILY: 'Next of kin, attorney, advocate or friend',
  PROFESSIONAL: 'GP, nurse, hospital, social worker, police…',
  PUBLIC: 'A neighbour or anyone else',
  ANONYMOUS: 'They did not give their name (incl. whistleblowing)',
}

export const REPORT_CHANNEL_LABEL: Record<IncidentReportChannel, string> = {
  CARER_APP: 'Carer app',
  PHONE: 'Phone',
  EMAIL: 'Email',
  IN_PERSON: 'In person',
  LETTER: 'Letter',
  OTHER: 'Other',
}

/** Suggestions for the relationship / job box (free text is still allowed). */
export const RELATIONSHIP_SUGGESTIONS: Partial<Record<IncidentReporterType, string[]>> = {
  FAMILY: ['Son', 'Daughter', 'Husband', 'Wife', 'Partner', 'Sister', 'Brother', 'Grandchild', 'Friend', 'Power of attorney', 'Advocate'],
  PROFESSIONAL: ['GP', 'District nurse', 'Hospital staff', 'Social worker', 'Paramedic', 'Police', 'Pharmacist', 'Occupational therapist', 'Local authority'],
}

/** Someone outside the workforce: a family member or the public may also be raising a complaint or safeguarding concern. */
export function isExternalReporter(type: IncidentReporterType) {
  return type !== 'STAFF'
}

/** Reporter fields the office form sends, keeping only what belongs to the chosen type. */
export type ReporterFormState = {
  type: IncidentReporterType
  employeeId: string
  serviceUserId: string
  name: string
  relationship: string
  organisation: string
  contact: string
  channel: string
  wantsUpdate: boolean
}

export const EMPTY_REPORTER: ReporterFormState = {
  type: 'STAFF',
  employeeId: '',
  serviceUserId: '',
  name: '',
  relationship: '',
  organisation: '',
  contact: '',
  channel: '',
  wantsUpdate: false,
}

/** What is missing before the form can be sent; null when the reporter is complete. */
export function reporterError(r: ReporterFormState): string | null {
  if (r.type === 'STAFF' && !r.employeeId) return 'Select the staff member who reported it'
  if (r.type === 'SERVICE_USER' && !r.serviceUserId) return 'Select the service user who reported it'
  if ((r.type === 'FAMILY' || r.type === 'PROFESSIONAL') && !r.name.trim()) return 'Enter the name of the person who reported it'
  return null
}

export function reporterPayload(r: ReporterFormState) {
  const text = (v: string) => v.trim() || undefined
  const base = { reporterType: r.type, reportChannel: (r.channel || undefined) as IncidentReportChannel | undefined }
  switch (r.type) {
    case 'STAFF':
      return { ...base, reporterEmployeeId: r.employeeId }
    case 'SERVICE_USER':
      return { ...base, reporterServiceUserId: r.serviceUserId, reporterWantsUpdate: r.wantsUpdate }
    case 'FAMILY':
      return {
        ...base,
        reporterName: text(r.name),
        reporterRelationship: text(r.relationship),
        reporterContact: text(r.contact),
        reporterWantsUpdate: r.wantsUpdate,
      }
    case 'PROFESSIONAL':
      return {
        ...base,
        reporterName: text(r.name),
        reporterRelationship: text(r.relationship),
        reporterOrganisation: text(r.organisation),
        reporterContact: text(r.contact),
        reporterWantsUpdate: r.wantsUpdate,
      }
    case 'PUBLIC':
      return { ...base, reporterName: text(r.name), reporterContact: text(r.contact), reporterWantsUpdate: r.wantsUpdate && Boolean(text(r.contact)) }
    case 'ANONYMOUS':
      return base
  }
}
