import * as React from 'react'
import { Info, Loader2 } from 'lucide-react'
import { extractApiErrorMessage, toastApiError, toastError, toastSuccess } from '@/shared/lib/toast'
import type { LookupRow, EmployeeListRow } from '@/features/employees/types'
import { useEmployees } from '@/features/employees/hooks/useEmployees'
import type {
  ServiceUserDetail,
  ServiceUserDetailReference,
  ServiceUserLookupsBundle,
  UpdateServiceUserPayload,
} from '@/features/service-users/types'
import { useUpdateServiceUser, usePatchServiceUserDomCare } from '@/features/service-users/hooks/useServiceUserMutations'
import { useServiceUserDomCare } from '@/features/service-users/hooks/useServiceUserTabs'
import {
  carerPreferencesFromDomCare,
  emptyCarerPreferences,
  ServiceUserCarerPreferencesSection,
  toDomCareCarerPayload,
  type ServiceUserCarerPreferencesState,
} from '@/features/service-users/components/ServiceUserCarerPreferencesSection'
import { useAuthStore } from '@/features/auth/store'
import { ServiceUserStatusChangeDialog } from '@/features/service-users/care-start/ServiceUserStatusChangeDialog'
import { LeftCareVisitsCard } from '@/features/service-users/care-start/LeftCareVisitsCard'
import { leftCareAppliedMessage } from '@/features/service-users/care-start/left-care'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip'
import { cn } from '@/shared/lib/utils'
import { ReferralSummaryCard } from '@/features/service-users/referrals/components/ReferralSummaryCard'
import { isoToOrgDatetimeLocal, orgDatetimeLocalToIso } from '@/shared/lib/operational-day.util'
import {
  ContactAddressList,
  ContactEmailRows,
  ContactOtherMethodRows,
  ContactPhoneRows,
  contactPhoneRowsError,
  firstMobileNumber,
  preferenceText,
  readContactExtras,
  withContactExtraReferences,
  type ContactAddress,
  type ContactEmailRow,
  type ContactPhoneRow,
} from '@/features/service-users/components/ServiceUserContactRows'
import {
  profileLookupSelectRows,
  resolveStoredLookupCode,
} from '@/features/service-users/utils/service-user-profile-lookup-rows'
import {
  buildSuProfileReferences,
  SU_PROFILE_REF,
} from '@/features/service-users/utils/service-user-profile-refs'

import { DateInput } from '@/shared/ui/date-time-input'
import { CarerSuspendedTag } from '@/features/employees/components/CarerSuspendedTag'
import { NhsNumberDuplicateDialog } from '@/features/service-users/components/NhsNumberDuplicateDialog'
import {
  duplicatePersonRefusal,
  type DuplicatePersonRefusal,
} from '@/features/service-users/utils/duplicate-person'
/** @deprecated use SU_PROFILE_REF — kept for local aliases in this file */
const PROFILE_REF = SU_PROFILE_REF

/** Short help shown next to each field (hover or focus the info icon). */
const FIELD_HELP = {
  nhsNumber:
    'The person’s NHS number (10 digits in England and Wales). Used to match hospital and GP records; enter only with consent and in line with your data policy.',
  status: 'Where this person is in your service lifecycle (for example active, on hold, or discharged). Drives reporting and access in many workflows.',
  firstName: 'Legal or primary given name as it should appear on formal records and correspondence.',
  middleName: 'Additional given names if used on ID or NHS records; leave blank if not applicable.',
  lastName: 'Family name or surname as used on formal records.',
  title: 'Courtesy title from your organisation’s list (for example Mr, Ms, Dr).',
  suffix: 'Suffix after the name if used (for example Jr, III, Esq).',
  maidenName: 'Previous family name, if relevant for identity checks or historical records.',
  preferredName: 'The name the person prefers day to day if it differs from their first name.',
  dateOfBirth: 'Used for age-appropriate care, safeguarding, and legal checks. Stored as a calendar date.',
  maritalStatus: 'Marital or civil partnership status from your lookup list, where you collect it.',
  placeOfBirth: 'Town, city, or country of birth if recorded for demographic or identity purposes.',
  gender: 'Gender or sex recorded for this person, from your configured list. Align collection with your privacy and equality policies.',
  religion: 'Religion or belief only if the person chooses to provide it; used sensitively for pastoral or dietary needs where relevant.',
  ethnicity:
    'Choose the option that best matches how the person identifies. Options are managed in Settings → Lookup data → Ethnicities.',
  preferredContactMethod: 'How this person prefers to be contacted first (for example phone, email, post).',
  addressLine1: 'Primary street address or building line for visits and post.',
  addressLine2: 'Second address line (flat, unit, or building detail) if needed.',
  town: 'Town or city for the service address.',
  county: 'County, region, or state if used in your address format.',
  country: 'Country for the service address.',
  postcode: 'Main postcode from the assigned service area (monitoring).',
  secondaryPostcode: 'Postcode from the home / searched street address.',
  latitude: 'Optional latitude in decimal degrees for mapping or integrations; leave blank if unknown.',
  longitude: 'Optional longitude in decimal degrees for mapping or integrations; leave blank if unknown.',
  keySafeNumber:
    'Key safe code only where there is consent and a secure process. Restrict visibility to staff who need it for safe access.',
  keySafeLocation: 'Where the key safe is fitted (for example left of the front door). Do not put the code here.',
  accessMethod: 'How carers usually enter this property for scheduled visits.',
  accessInstructions: 'Practical notes for staff to enter safely (which door, dogs, parking, call on arrival). Avoid unnecessary personal detail.',
  phone: 'Main landline or fixed contact number, if used.',
  mobile: 'Mobile number for calls or SMS where your service uses them.',
  email: 'Email address for notifications and written contact.',
  emailType: 'Classifies the email (for example personal, work, shared) if your organisation tracks it.',
  otherContactMethod: 'Any other agreed channel (for example WhatsApp or a relay service). If information must go through a family member, record that in Privacy → Communication needs (“Contact through”), which surveys and carers use.',
  serviceUserNumber: 'Your organisation’s own reference or case number for this person.',
  location: 'Zone and branch (e.g. Croydon) for rosters, location tree, and bulk scheduling.',
  serviceStartDate: 'Date the person became eligible for or started receiving this service.',
  serviceEndDate: 'Last day and time of service if known; tick Ongoing while the service is still active.',
  dateOfDeath: 'If applicable, date of death for record closure and statutory reporting. Only record when verified. Saving a date also sets their status to Deceased; to set Deceased, enter the date here.',
  keyWorker: 'Search for the employee who coordinates this person’s care. Type at least two characters of their name.',
  namedNurse: 'Search for the named nurse where your care model uses one. Type at least two characters of their name.',
  fundingType: 'Source or route of funding (for example local authority, NHS CHC, self-funder).',
  careType:
    'Category or package of care from your lookups (for example residential, domiciliary). Manage options under Settings → Lookup data → Care types.',
  riskLevel: 'Assessed risk band from your list; used to align reviews and escalation.',
  nationalInsuranceNumber: 'UK National Insurance number if held for payroll, benefits, or statutory purposes.',
  asNumber: 'Adult social care or local-system identifier if your integration uses an “AS” reference.',
  residentId: 'Internal resident or care-home system ID if different from this record’s primary key.',
  residentGuid: 'Globally unique identifier from another system if you synchronise with it.',
  sexualOrientation: 'Optional. Collect only with consent; used for equality monitoring and person-centred care where relevant.',
  disability: 'Disability or long-term condition information used to plan reasonable adjustments under equality law; record accurately and minimally.',
  maternity: 'Pregnancy or maternity-related flag only where your service legitimately needs it for care planning.',
  language:
    'Preferred spoken or written language for communication and accessible information. Options are managed in Settings → Lookup data → Languages.',
} as const

/** Fixed Standard / Complex care-level options (rendered like a lookup). */
const CARE_LEVEL_OPTIONS = [
  { id: 'STANDARD', name: 'Standard Care', code: 'STANDARD' },
  { id: 'COMPLEX', name: 'Complex Care', code: 'COMPLEX' },
]

function extValue(refs: ServiceUserDetailReference[], type: string): string {
  return refs.find((r) => r.referenceType === type)?.referenceValue ?? ''
}

function toInputDate(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function decStr(v: unknown): string {
  if (v == null || v === '') return ''
  return String(v)
}

function employeeLabel(e: { firstName: string | null; lastName: string | null; id: string } | null): string {
  if (!e) return ''
  const n = [e.firstName, e.lastName].filter(Boolean).join(' ').trim()
  return n || e.id
}

type FormState = {
  nhsNumber: string
  nhsNumberStatus: string
  firstName: string
  middleName: string
  lastName: string
  titleId: string
  genderId: string
  maritalStatusId: string
  suffix: string
  maidenName: string
  preferredName: string
  dateOfBirth: string
  placeOfBirth: string
  religion: string
  ethnicity: string
  sex: string
  sexualOrientation: string
  disability: string
  maternity: string
  language: string
  preferredContactMethod: string
  /** First row = core phone / email / other method; the rest are saved as extras. */
  phones: ContactPhoneRow[]
  emails: ContactEmailRow[]
  otherMethods: string[]
  extraAddresses: ContactAddress[]
  addressLine1: string
  addressLine2: string
  town: string
  county: string
  country: string
  postcode: string
  secondaryPostcode: string
  latitude: string
  longitude: string
  accessInstructions: string
  keySafeNumber: string
  accessMethod: string
  keySafeLocation: string
  serviceUserNumber: string
  locationId: string
  serviceUserAreaId: string
  serviceStartDate: string
  serviceEndDate: string
  /** No end date — saving clears serviceEndDate. */
  serviceOngoing: boolean
  dateOfDeath: string
  keyWorkerId: string
  namedNurseId: string
  fundingTypeId: string
  careTypeId: string
  careLevel: string
  riskLevelId: string
  nationalInsuranceNumber: string
  asNumber: string
  changePreference: string
  orderNumber: string
  scanType: string
  scanCode: string
  caseNumber: string
  sprocNumber: string
  lasNumber: string
  nhsReferences: string
  residentId: string
  residentGuid: string
  referralAuthority: string
  referralDate: string
  referralSource: string
  referralNotes: string
  referralRecordedBy: string
  referralRecordedAt: string
  referralReceivedVia: string
  /** datetime-local (organisation wall clock). */
  referralReceivedAt: string
}

/** Rebuild the phone / email / other-method rows and extra addresses from the saved record. */
function contactRowsFromDetail(
  d: ServiceUserDetail,
): Pick<FormState, 'phones' | 'emails' | 'otherMethods' | 'extraAddresses'> {
  const r = d.references
  const extras = readContactExtras(r)
  const phones: ContactPhoneRow[] = []
  const phone = d.phone?.trim() ?? ''
  const mobile = d.mobile?.trim() ?? ''
  if (phone) {
    phones.push({
      number: phone,
      type: extValue(r, PROFILE_REF.phoneType),
      preference: preferenceText(extValue(r, PROFILE_REF.phonePreference)),
    })
  }
  if (mobile && mobile !== phone && !extras.phones.some((p) => p.number.trim() === mobile)) {
    phones.push({ number: mobile, type: 'Mobile', preference: '' })
  }
  phones.push(...extras.phones)

  const emails: ContactEmailRow[] = []
  if (d.email?.trim()) {
    emails.push({
      email: d.email.trim(),
      type: extValue(r, PROFILE_REF.emailType),
      preference: preferenceText(extValue(r, PROFILE_REF.emailPreference)),
    })
  }
  emails.push(...extras.emails)

  const other = extValue(r, PROFILE_REF.otherContactMethod)
  return {
    phones,
    emails,
    otherMethods: [...(other ? [other] : []), ...extras.otherMethods],
    extraAddresses: extras.addresses,
  }
}

function detailToForm(d: ServiceUserDetail, lookups?: ServiceUserLookupsBundle): FormState {
  const r = d.references
  return {
    nhsNumber: d.nhsNumber ?? '',
    nhsNumberStatus: extValue(r, PROFILE_REF.nhsNumberStatus),
    firstName: d.firstName,
    middleName: d.middleName ?? '',
    lastName: d.lastName,
    titleId: d.title?.id ?? '',
    genderId: d.gender?.id ?? '',
    maritalStatusId: d.maritalStatus?.id ?? '',
    suffix: extValue(r, PROFILE_REF.suffix),
    maidenName: extValue(r, PROFILE_REF.maidenName),
    preferredName: d.preferredName ?? '',
    dateOfBirth: toInputDate(d.dateOfBirth),
    placeOfBirth: extValue(r, PROFILE_REF.placeOfBirth),
    religion: extValue(r, PROFILE_REF.religion),
    ethnicity: lookups
      ? resolveStoredLookupCode(extValue(r, PROFILE_REF.ethnicity), lookups.ethnicities)
      : extValue(r, PROFILE_REF.ethnicity),
    sex: lookups
      ? resolveStoredLookupCode(extValue(r, PROFILE_REF.sex), lookups.sexes)
      : extValue(r, PROFILE_REF.sex),
    sexualOrientation: lookups
      ? resolveStoredLookupCode(extValue(r, PROFILE_REF.sexualOrientation), lookups.sexualOrientations)
      : extValue(r, PROFILE_REF.sexualOrientation),
    disability: extValue(r, PROFILE_REF.disability),
    maternity: extValue(r, PROFILE_REF.maternity),
    language: lookups
      ? resolveStoredLookupCode(extValue(r, PROFILE_REF.language), lookups.languages)
      : extValue(r, PROFILE_REF.language),
    preferredContactMethod: extValue(r, PROFILE_REF.preferredContactMethod),
    ...contactRowsFromDetail(d),
    addressLine1: d.address?.addressLine1 ?? '',
    addressLine2: d.address?.addressLine2 ?? '',
    town: d.address?.town ?? '',
    county: d.address?.county ?? '',
    country: d.address?.country ?? '',
    postcode: d.address?.postcode ?? '',
    secondaryPostcode: d.address?.secondaryPostcode ?? '',
    latitude: decStr(d.address?.latitude),
    longitude: decStr(d.address?.longitude),
    accessInstructions: d.address?.accessInstructions ?? '',
    // Never sent to the browser (RP-41); edited in Home & access.
    keySafeNumber: '',
    accessMethod: d.address?.accessMethod ?? '',
    keySafeLocation: d.address?.keySafeLocation ?? '',
    serviceUserNumber: d.serviceUserNumber ?? '',
    locationId: d.location?.id ?? '',
    serviceUserAreaId: d.serviceUserAreaId ?? d.serviceUserArea?.id ?? '',
    serviceStartDate: isoToOrgDatetimeLocal(d.serviceStartDate),
    serviceEndDate: isoToOrgDatetimeLocal(d.serviceEndDate),
    serviceOngoing: !d.serviceEndDate,
    dateOfDeath: extValue(r, PROFILE_REF.dateOfDeath),
    keyWorkerId: d.keyWorker?.id ?? '',
    namedNurseId: d.namedNurse?.id ?? '',
    fundingTypeId: d.fundingType?.id ?? '',
    careTypeId: d.careType?.id ?? '',
    careLevel: d.careLevel ?? '',
    riskLevelId: d.riskLevel?.id ?? '',
    nationalInsuranceNumber: d.nationalInsuranceNumber ?? '',
    asNumber: extValue(r, PROFILE_REF.asNumber),
    changePreference: extValue(r, PROFILE_REF.changePreference),
    orderNumber: extValue(r, PROFILE_REF.orderNumber),
    scanType: extValue(r, PROFILE_REF.scanType) || 'None',
    scanCode: extValue(r, PROFILE_REF.scanCode),
    caseNumber: extValue(r, PROFILE_REF.caseNumber),
    sprocNumber: extValue(r, PROFILE_REF.sprocNumber),
    lasNumber: extValue(r, PROFILE_REF.lasNumber),
    nhsReferences: extValue(r, PROFILE_REF.nhsReferences),
    residentId: d.residentId ?? '',
    residentGuid: d.residentGuid ?? '',
    referralAuthority: extValue(r, PROFILE_REF.referralAuthority),
    referralDate: extValue(r, PROFILE_REF.referralDate),
    referralSource: extValue(r, PROFILE_REF.referralSource),
    referralNotes: extValue(r, PROFILE_REF.referralNotes),
    referralRecordedBy: extValue(r, PROFILE_REF.referralRecordedBy),
    referralRecordedAt: extValue(r, PROFILE_REF.referralRecordedAt),
    referralReceivedVia: extValue(r, PROFILE_REF.referralReceivedVia),
    referralReceivedAt: isoToOrgDatetimeLocal(extValue(r, PROFILE_REF.referralReceivedAt)),
  }
}

function LabelWithTooltip({
  label,
  required,
  tooltip,
}: {
  label: string
  required?: boolean
  tooltip: string
}) {
  return (
    <div className="flex items-center gap-1 text-sm text-muted-foreground">
      <span>
        {label}
        {required && <span className="text-destructive">*</span>}
      </span>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="inline-flex shrink-0 rounded-sm text-sky-600 outline-none ring-offset-background hover:text-sky-500 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label={`Help: ${label}`}
          >
            <Info className="h-3.5 w-3.5" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs text-left">
          {tooltip}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}

function FieldEditable({
  label,
  tooltip,
  value,
  onChange,
  required,
  type = 'text',
  disabled,
}: {
  label: string
  tooltip: string
  value: string
  onChange: (v: string) => void
  required?: boolean
  type?: string
  disabled?: boolean
}) {
  return (
    <div className="space-y-1">
      <LabelWithTooltip label={label} required={required} tooltip={tooltip} />
      <Input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="border-border"
        disabled={disabled}
      />
    </div>
  )
}

function LookupSelect({
  label,
  tooltip,
  value,
  onChange,
  rows,
  required,
  placeholder,
  fieldKey,
  emptyHint,
}: {
  label: string
  tooltip: string
  value: string
  onChange: (v: string) => void
  rows: Array<{ id: string; name: string }>
  required?: boolean
  placeholder: string
  fieldKey?: string
  emptyHint?: string
}) {
  return (
    <div className="space-y-1">
      <LabelWithTooltip label={label} required={required} tooltip={tooltip} />
      <Select
        value={value ? value : '__none__'}
        onValueChange={(v) => onChange(v === '__none__' ? '' : v)}
        disabled={rows.length === 0}
      >
        <SelectTrigger
          className="w-full"
          data-testid={fieldKey ? `service-user-${fieldKey}-select` : undefined}
        >
          <SelectValue placeholder={rows.length === 0 ? 'No options available' : placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">— None —</SelectItem>
          {rows.map((row) => (
            <SelectItem key={row.id} value={row.id}>
              {row.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {rows.length === 0 && emptyHint ? (
        <p className="text-xs text-muted-foreground">{emptyHint}</p>
      ) : null}
    </div>
  )
}

export function ServiceUserPersonalDetailsForm({
  detail,
  lookups,
  locations,
  serviceUserId,
  onSaved,
  onOpenFunding,
}: {
  detail: ServiceUserDetail
  lookups: ServiceUserLookupsBundle
  locations: LookupRow[]
  serviceUserId: string
  onSaved: (d: ServiceUserDetail) => void
  /** Opens the Funding tab, the one place funding is entered. */
  onOpenFunding?: () => void
}) {
  const canUpdate = useAuthStore((s) => s.can('service_users.update'))
  // RP-60: the status is changed by its own action (care-start checks, override, audit), not by this save.
  const canChangeStatus = useAuthStore(
    (s) => s.can('service_users.status.update') || s.can('service_users.care_start.activate'),
  )
  const [statusDialogOpen, setStatusDialogOpen] = React.useState(false)
  const canDomCare =
    useAuthStore((s) => s.can('service_users.dom_care.update')) || canUpdate
  const updateMutation = useUpdateServiceUser(serviceUserId)
  const domCarePatchMutation = usePatchServiceUserDomCare(serviceUserId)
  const domCareQuery = useServiceUserDomCare(serviceUserId, canDomCare)

  const [carerPreferences, setCarerPreferences] =
    React.useState<ServiceUserCarerPreferencesState>(emptyCarerPreferences)
  const [carerPrefsLoaded, setCarerPrefsLoaded] = React.useState(false)

  const [form, setForm] = React.useState<FormState>(() => detailToForm(detail, lookups))
  const [kwSearch, setKwSearch] = React.useState('')
  const [nnSearch, setNnSearch] = React.useState('')
  const [debouncedKwSearch, setDebouncedKwSearch] = React.useState('')
  const [debouncedNnSearch, setDebouncedNnSearch] = React.useState('')
  const [kwLabel, setKwLabel] = React.useState(() => employeeLabel(detail.keyWorker))
  const [nnLabel, setNnLabel] = React.useState(() => employeeLabel(detail.namedNurse))
  const [saveError, setSaveError] = React.useState<string | null>(null)
  /** SU-2: the NHS number typed is on another person's record. */
  const [nhsDuplicate, setNhsDuplicate] = React.useState<DuplicatePersonRefusal | null>(null)
  const [saveOk, setSaveOk] = React.useState(false)
  const saving = updateMutation.isPending

  const kwEmployeesQuery = useEmployees(
    { search: debouncedKwSearch.trim(), limit: 15 },
    debouncedKwSearch.trim().length >= 2,
  )
  const nnEmployeesQuery = useEmployees(
    { search: debouncedNnSearch.trim(), limit: 15 },
    debouncedNnSearch.trim().length >= 2,
  )
  const kwHits = kwEmployeesQuery.data?.rows ?? []
  const nnHits = nnEmployeesQuery.data?.rows ?? []

  React.useEffect(() => {
    setForm(detailToForm(detail, lookups))
    setKwLabel(employeeLabel(detail.keyWorker))
    setNnLabel(employeeLabel(detail.namedNurse))
    setKwSearch('')
    setNnSearch('')
    setDebouncedKwSearch('')
    setDebouncedNnSearch('')
  }, [detail, lookups])

  React.useEffect(() => {
    if (domCareQuery.data && !carerPrefsLoaded) {
      setCarerPreferences(carerPreferencesFromDomCare(domCareQuery.data))
      setCarerPrefsLoaded(true)
    }
  }, [domCareQuery.data, carerPrefsLoaded])

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedKwSearch(kwSearch), 300)
    return () => clearTimeout(t)
  }, [kwSearch])

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedNnSearch(nnSearch), 300)
    return () => clearTimeout(t)
  }, [nnSearch])

  const set =
    (key: keyof FormState) =>
    (v: string): void => {
      setForm((p) => ({ ...p, [key]: v }))
    }

  const age =
    form.dateOfBirth && !Number.isNaN(new Date(form.dateOfBirth + 'T00:00:00Z').getTime())
      ? (() => {
          const d = new Date(form.dateOfBirth + 'T00:00:00Z')
          const today = new Date()
          let a = today.getFullYear() - d.getUTCFullYear()
          const m = today.getMonth() - d.getUTCMonth()
          if (m < 0 || (m === 0 && today.getDate() < d.getUTCDate())) a -= 1
          return a
        })()
      : null

  const ethnicityLookupRows = React.useMemo(
    () => profileLookupSelectRows(lookups.ethnicities, form.ethnicity),
    [lookups.ethnicities, form.ethnicity],
  )
  const sexLookupRows = React.useMemo(
    () => profileLookupSelectRows(lookups.sexes, form.sex),
    [lookups.sexes, form.sex],
  )
  const sexualOrientationLookupRows = React.useMemo(
    () => profileLookupSelectRows(lookups.sexualOrientations, form.sexualOrientation),
    [lookups.sexualOrientations, form.sexualOrientation],
  )
  const languageLookupRows = React.useMemo(
    () => profileLookupSelectRows(lookups.languages, form.language),
    [lookups.languages, form.language],
  )

  async function onSave(e?: React.FormEvent, confirmDuplicateNhs = false) {
    e?.preventDefault()
    if (!canUpdate) return
    setNhsDuplicate(null)
    setSaveError(null)
    setSaveOk(false)
    if (!form.firstName.trim() || !form.lastName.trim()) {
      setSaveError('First name and last name are required.')
      toastError('Cannot save', 'First name and last name are required.')
      return
    }
    const phoneProblem = contactPhoneRowsError(form.phones)
    if (phoneProblem) {
      setSaveError(phoneProblem)
      return
    }
    try {
      // Referrals are recorded on the Referral & Quotes tab. The older referral text here is shown read-only
      // and saved back unchanged (never stamped with whoever saves Personal Details).
      const referralRecordedBy = form.referralRecordedBy
      const referralRecordedAt = form.referralRecordedAt

      const withoutAs = buildSuProfileReferences(
        {
          [PROFILE_REF.suffix]: form.suffix,
          [PROFILE_REF.maidenName]: form.maidenName,
          [PROFILE_REF.placeOfBirth]: form.placeOfBirth,
          [PROFILE_REF.religion]: form.religion,
          [PROFILE_REF.ethnicity]: form.ethnicity,
          [PROFILE_REF.sexualOrientation]: form.sexualOrientation,
          [PROFILE_REF.disability]: form.disability,
          [PROFILE_REF.maternity]: form.maternity,
          [PROFILE_REF.language]: form.language,
          [PROFILE_REF.preferredContactMethod]: form.preferredContactMethod,
          [PROFILE_REF.emailType]: form.emails[0]?.type ?? '',
          [PROFILE_REF.otherContactMethod]: form.otherMethods[0] ?? '',
          [PROFILE_REF.dateOfDeath]: form.dateOfDeath,
          [PROFILE_REF.nhsNumberStatus]: form.nhsNumberStatus,
          [PROFILE_REF.sex]: form.sex,
          [PROFILE_REF.phoneType]: form.phones[0]?.type ?? '',
          [PROFILE_REF.phonePreference]: form.phones[0]?.preference ?? '',
          [PROFILE_REF.emailPreference]: form.emails[0]?.preference ?? '',
          [PROFILE_REF.changePreference]: form.changePreference,
          [PROFILE_REF.orderNumber]: form.orderNumber,
          [PROFILE_REF.scanType]: form.scanType === 'None' ? '' : form.scanType,
          [PROFILE_REF.scanCode]: form.scanCode,
          [PROFILE_REF.caseNumber]: form.caseNumber,
          [PROFILE_REF.sprocNumber]: form.sprocNumber,
          [PROFILE_REF.lasNumber]: form.lasNumber,
          [PROFILE_REF.nhsReferences]: form.nhsReferences,
          [PROFILE_REF.asNumber]: form.asNumber,
          [PROFILE_REF.referralAuthority]: form.referralAuthority,
          [PROFILE_REF.referralDate]: form.referralDate,
          [PROFILE_REF.referralSource]: form.referralSource,
          [PROFILE_REF.referralNotes]: form.referralNotes,
          [PROFILE_REF.referralRecordedBy]: referralRecordedBy,
          [PROFILE_REF.referralRecordedAt]: referralRecordedAt,
          [PROFILE_REF.referralReceivedVia]: form.referralReceivedVia,
          [PROFILE_REF.referralReceivedAt]: orgDatetimeLocalToIso(form.referralReceivedAt),
        },
        detail.references,
      )

      const payload: UpdateServiceUserPayload = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        middleName: form.middleName.trim() || undefined,
        preferredName: form.preferredName.trim() || undefined,
        dateOfBirth: form.dateOfBirth.trim() || undefined,
        email: form.emails[0]?.email.trim() || null,
        phone: form.phones[0]?.number.trim() || null,
        mobile: firstMobileNumber(form.phones) || null,
        nhsNumber: form.nhsNumber.trim() || undefined,
        ...(confirmDuplicateNhs ? { confirmDuplicateNhs: true } : {}),
        nationalInsuranceNumber: form.nationalInsuranceNumber.trim() || undefined,
        serviceStartDate: orgDatetimeLocalToIso(form.serviceStartDate) || undefined,
        serviceEndDate: form.serviceOngoing ? null : orgDatetimeLocalToIso(form.serviceEndDate) || undefined,
        serviceUserNumber: form.serviceUserNumber.trim() || undefined,
        residentId: form.residentId.trim() || undefined,
        residentGuid: form.residentGuid.trim() || undefined,
        titleId: form.titleId || undefined,
        genderId: form.genderId || undefined,
        maritalStatusId: form.maritalStatusId || undefined,
        careTypeId: form.careTypeId || undefined,
        careLevel: (form.careLevel || undefined) as 'STANDARD' | 'COMPLEX' | undefined,
        riskLevelId: form.riskLevelId || undefined,
        keyWorkerId: form.keyWorkerId || undefined,
        namedNurseId: form.namedNurseId || undefined,
        references: withContactExtraReferences(withoutAs, {
          phones: form.phones.slice(1),
          emails: form.emails.slice(1),
          otherMethods: form.otherMethods.slice(1),
          addresses: form.extraAddresses,
        }),
      }

      // Address, service location and home-access are edited on the DOM Care tab
      // (ServiceUserHomeAndAccessSection). Do not send them here to avoid
      // overwriting fresher values with this form's loaded state.
      const saved = await updateMutation.mutateAsync({
        body: payload,
      })

      if (canDomCare) {
        await domCarePatchMutation.mutateAsync(toDomCareCarerPayload(carerPreferences))
      }

      onSaved(detail)
      setSaveOk(true)
      toastSuccess(
        'Personal details saved',
        saved.leftCare?.applied
          ? leftCareAppliedMessage(saved.leftCare.applied)
          : 'Your changes were applied successfully.',
      )
      window.setTimeout(() => setSaveOk(false), 4000)
    } catch (err) {
      // SU-2: the NHS number is already on another person's record.
      const dup = duplicatePersonRefusal(err)
      if (dup) {
        setNhsDuplicate(dup)
        return
      }
      setSaveError(extractApiErrorMessage(err, 'Save failed'))
      toastApiError(err, 'Save failed')
    }
  }

  return (
    <TooltipProvider delayDuration={200}>
    <NhsNumberDuplicateDialog
      refusal={nhsDuplicate}
      saving={updateMutation.isPending}
      onCancel={() => setNhsDuplicate(null)}
      onSaveAnyway={() => void onSave(undefined, true)}
    />
    <ServiceUserStatusChangeDialog
      open={statusDialogOpen}
      onOpenChange={setStatusDialogOpen}
      serviceUserId={serviceUserId}
      name={`${detail.firstName ?? ''} ${detail.lastName ?? ''}`.trim() || 'this person'}
      current={detail.status}
    />
    <form className="space-y-8" onSubmit={onSave}>
      <LeftCareVisitsCard
        serviceUserId={serviceUserId}
        name={`${detail.firstName ?? ''} ${detail.lastName ?? ''}`.trim() || 'This person'}
      />
      {saveError && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {saveError}
        </div>
      )}
      {saveOk && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100">
          Personal details saved successfully.
        </div>
      )}

      <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
        <h2 className="mb-4 text-sm font-semibold text-sky-600 dark:text-sky-400">Picture & identifiers</h2>
        <div className="grid gap-6 md:grid-cols-3">
          <FieldEditable
            label="NHS Number"
            tooltip={FIELD_HELP.nhsNumber}
            value={form.nhsNumber}
            onChange={set('nhsNumber')}
          />
          <FieldEditable
            label="NHS Number Status"
            tooltip="Verification status of the NHS number."
            value={form.nhsNumberStatus}
            onChange={set('nhsNumberStatus')}
          />
          <div className="space-y-1" data-testid="service-user-status-field">
            <LabelWithTooltip label="Status" tooltip={FIELD_HELP.status} />
            <div className="flex items-center gap-2">
              <span
                className="flex h-9 flex-1 items-center rounded-md border border-input bg-muted/40 px-3 text-sm"
                data-testid="service-user-status-value"
              >
                {detail.status?.name ?? 'No status'}
              </span>
              {canChangeStatus ? (
                <Button type="button" variant="outline" size="sm" onClick={() => setStatusDialogOpen(true)} data-testid="service-user-change-status">
                  Change status
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">Changed on its own, not by saving these details.</p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
        <h2 className="mb-4 text-sm font-semibold text-sky-600 dark:text-sky-400">Personal Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldEditable
            label="First Name"
            tooltip={FIELD_HELP.firstName}
            value={form.firstName}
            onChange={set('firstName')}
            required
          />
          <FieldEditable
            label="Middle Name"
            tooltip={FIELD_HELP.middleName}
            value={form.middleName}
            onChange={set('middleName')}
          />
          <FieldEditable
            label="Last Name"
            tooltip={FIELD_HELP.lastName}
            value={form.lastName}
            onChange={set('lastName')}
            required
          />
          <LookupSelect
            label="Title"
            tooltip={FIELD_HELP.title}
            value={form.titleId}
            onChange={set('titleId')}
            rows={lookups.titles}
            required
            placeholder="Select title"
          />
          <FieldEditable label="Suffix" tooltip={FIELD_HELP.suffix} value={form.suffix} onChange={set('suffix')} />
          <FieldEditable
            label="Maiden Name"
            tooltip={FIELD_HELP.maidenName}
            value={form.maidenName}
            onChange={set('maidenName')}
          />
          <FieldEditable
            label="Preferred Name"
            tooltip={FIELD_HELP.preferredName}
            value={form.preferredName}
            onChange={set('preferredName')}
          />
          <div className="space-y-1 sm:col-span-2">
            <LabelWithTooltip label="Date of Birth" required tooltip={FIELD_HELP.dateOfBirth} />
            <div className="flex flex-wrap items-center gap-3">
              <DateInput value={form.dateOfBirth} onChange={(e) => set('dateOfBirth')(e.target.value)} className="max-w-xs" />
              {age != null && <span className="text-sm text-muted-foreground">{age} years</span>}
            </div>
          </div>
          <LookupSelect
            label="Marital Status"
            tooltip={FIELD_HELP.maritalStatus}
            value={form.maritalStatusId}
            onChange={set('maritalStatusId')}
            rows={lookups.maritalStatuses}
            placeholder="Select marital status"
          />
          <FieldEditable
            label="Place of Birth"
            tooltip={FIELD_HELP.placeOfBirth}
            value={form.placeOfBirth}
            onChange={set('placeOfBirth')}
          />
          <LookupSelect
            label="Gender"
            tooltip={FIELD_HELP.gender}
            value={form.genderId}
            onChange={set('genderId')}
            rows={lookups.genders}
            required
            placeholder="Select gender"
          />
          <FieldEditable label="Religion" tooltip={FIELD_HELP.religion} value={form.religion} onChange={set('religion')} />
          <LookupSelect
            label="Ethnicity"
            tooltip={FIELD_HELP.ethnicity}
            value={form.ethnicity}
            onChange={set('ethnicity')}
            rows={ethnicityLookupRows}
            placeholder="Select ethnicity"
            emptyHint="No ethnicities yet. Add them in Settings → Lookup data → Ethnicities."
          />
          <FieldEditable
            label="Pregnant"
            tooltip={FIELD_HELP.maternity}
            value={form.maternity}
            onChange={set('maternity')}
          />
          <LookupSelect
            label="Sex"
            tooltip="Sex recorded separately from gender identity where collected. Options are managed in Settings → Lookup data → Sex."
            value={form.sex}
            onChange={set('sex')}
            rows={sexLookupRows}
            placeholder="Select sex"
            emptyHint="No sex options yet. Add them in Settings → Lookup data → Sex."
          />
          <LookupSelect
            label="Sexual Orientation"
            tooltip={FIELD_HELP.sexualOrientation}
            value={form.sexualOrientation}
            onChange={set('sexualOrientation')}
            rows={sexualOrientationLookupRows}
            placeholder="Select sexual orientation"
            emptyHint="No sexual orientations yet. Add them in Settings → Lookup data → Sexual orientation."
          />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
        <h2 className="mb-4 text-sm font-semibold text-sky-600 dark:text-sky-400">Contact Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldEditable
            label="Preferred Contact Method"
            tooltip={FIELD_HELP.preferredContactMethod}
            value={form.preferredContactMethod}
            onChange={set('preferredContactMethod')}
          />
        </div>
        <div className="mt-4 space-y-4">
          <ContactAddressList
            primary={{
              addressLine1: form.addressLine1,
              addressLine2: form.addressLine2,
              town: form.town,
              county: form.county,
              country: form.country,
              postcode: form.secondaryPostcode,
              latitude: form.latitude,
              longitude: form.longitude,
            }}
            primaryReadOnlyHint="Main address is edited in Domiciliary / Home Care → Home & access."
            extras={form.extraAddresses}
            onExtrasChange={(extraAddresses) => setForm((p) => ({ ...p, extraAddresses }))}
          />
          <ContactPhoneRows rows={form.phones} onChange={(phones) => setForm((p) => ({ ...p, phones }))} />
          <ContactEmailRows rows={form.emails} onChange={(emails) => setForm((p) => ({ ...p, emails }))} />
          <ContactOtherMethodRows
            rows={form.otherMethods}
            onChange={(otherMethods) => setForm((p) => ({ ...p, otherMethods }))}
          />
        </div>
      </section>

      {/* Service location, Address, and "How to enter the home" moved to the
          Domiciliary / Home Care tab (ServiceUserHomeAndAccessSection) so all
          home-care info lives in one place. */}

      <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
        <h2 className="mb-4 text-sm font-semibold text-sky-600 dark:text-sky-400">Reference Information</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldEditable
            label="Service User Number"
            tooltip={FIELD_HELP.serviceUserNumber}
            value={form.serviceUserNumber}
            onChange={set('serviceUserNumber')}
          />
          <FieldEditable
            label="Service Start Date/Time"
            tooltip={FIELD_HELP.serviceStartDate}
            value={form.serviceStartDate}
            onChange={set('serviceStartDate')}
            type="datetime-local"
            required
          />
          <div>
            <FieldEditable
              label="Service End Date/Time"
              tooltip={FIELD_HELP.serviceEndDate}
              value={form.serviceOngoing ? '' : form.serviceEndDate}
              onChange={set('serviceEndDate')}
              type="datetime-local"
              disabled={form.serviceOngoing}
            />
            <label className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={form.serviceOngoing}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    serviceOngoing: e.target.checked,
                    serviceEndDate: e.target.checked ? '' : p.serviceEndDate,
                  }))
                }
                className="h-4 w-4 rounded border-input"
              />
              Ongoing
            </label>
          </div>
          <FieldEditable
            label="Date of Death"
            tooltip={FIELD_HELP.dateOfDeath}
            value={form.dateOfDeath}
            onChange={set('dateOfDeath')}
            type="date"
          />
          <div className="sm:col-span-2 space-y-2">
            <LabelWithTooltip label="Key Worker (search employees)" tooltip={FIELD_HELP.keyWorker} />
            <Input
              placeholder="Type 2+ characters to search…"
              value={kwSearch}
              onChange={(e) => {
                setKwSearch(e.target.value)
                if (!e.target.value.trim()) {
                  setForm((p) => ({ ...p, keyWorkerId: '' }))
                  setKwLabel('')
                }
              }}
            />
            {form.keyWorkerId && (
              <p className="text-xs text-muted-foreground">
                Selected: {kwLabel || form.keyWorkerId}{' '}
                <CarerSuspendedTag employeeId={form.keyWorkerId} className="mr-1.5 align-middle" />
                <button type="button" className="text-primary underline" onClick={() => { setForm((p) => ({ ...p, keyWorkerId: '' })); setKwLabel(''); setKwSearch('') }}>
                  Clear
                </button>
              </p>
            )}
            {kwHits.length > 0 && !form.keyWorkerId && (
              <ul className="max-h-36 overflow-auto rounded border bg-popover text-sm">
                {kwHits.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      className="w-full px-3 py-2 text-left hover:bg-muted"
                      onClick={() => {
                        setForm((p) => ({ ...p, keyWorkerId: r.id }))
                        setKwLabel(r.fullName ?? ([r.firstName, r.lastName].filter(Boolean).join(' ') || r.id))
                        setKwSearch('')
                      }}
                    >
                      {r.fullName ?? ([r.firstName, r.lastName].filter(Boolean).join(' ') || r.id)}
                      <CarerSuspendedTag employeeId={r.id} className="ml-1.5 align-middle" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="sm:col-span-2 space-y-2">
            <LabelWithTooltip label="Named Nurse (search employees)" tooltip={FIELD_HELP.namedNurse} />
            <Input
              placeholder="Type 2+ characters to search…"
              value={nnSearch}
              onChange={(e) => {
                setNnSearch(e.target.value)
                if (!e.target.value.trim()) {
                  setForm((p) => ({ ...p, namedNurseId: '' }))
                  setNnLabel('')
                }
              }}
            />
            {form.namedNurseId && (
              <p className="text-xs text-muted-foreground">
                Selected: {nnLabel || form.namedNurseId}{' '}
                <CarerSuspendedTag employeeId={form.namedNurseId} className="mr-1.5 align-middle" />
                <button type="button" className="text-primary underline" onClick={() => { setForm((p) => ({ ...p, namedNurseId: '' })); setNnLabel(''); setNnSearch('') }}>
                  Clear
                </button>
              </p>
            )}
            {nnHits.length > 0 && !form.namedNurseId && (
              <ul className="max-h-36 overflow-auto rounded border bg-popover text-sm">
                {nnHits.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      className="w-full px-3 py-2 text-left hover:bg-muted"
                      onClick={() => {
                        setForm((p) => ({ ...p, namedNurseId: r.id }))
                        setNnLabel(r.fullName ?? ([r.firstName, r.lastName].filter(Boolean).join(' ') || r.id))
                        setNnSearch('')
                      }}
                    >
                      {r.fullName ?? ([r.firstName, r.lastName].filter(Boolean).join(' ') || r.id)}
                      <CarerSuspendedTag employeeId={r.id} className="ml-1.5 align-middle" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-1" data-testid="personal-details-funding">
            <LabelWithTooltip
              label="Funding"
              tooltip="Who pays for this person's care. Set on the Funding tab, the only place funding is entered."
            />
            <p className="rounded-md border border-input bg-muted/40 px-3 py-2 text-sm">
              {detail.currentFunderName
                ? `${detail.currentFunderName}${detail.fundingRouteFromLine && detail.fundingType?.name ? ` — ${detail.fundingType.name}` : ''}`
                : 'No funding set up'}
            </p>
            {onOpenFunding ? (
              <button
                type="button"
                className="text-xs font-medium text-primary hover:underline"
                onClick={onOpenFunding}
              >
                {detail.currentFunderName ? 'Change on the Funding tab' : 'Add who pays on the Funding tab'}
              </button>
            ) : (
              <p className="text-xs text-muted-foreground">Set on the Funding tab.</p>
            )}
          </div>
          <LookupSelect
            label="Category of Care"
            tooltip={FIELD_HELP.careType}
            value={form.careTypeId}
            onChange={set('careTypeId')}
            rows={lookups.careTypes}
            placeholder="Select care type"
            fieldKey="careTypeId"
            emptyHint="No care types yet. Add them in Settings → Lookup data → Care types."
          />
          <LookupSelect
            label="Care level"
            tooltip="Standard or Complex care. Complex applies the Complex-care charge card (SERVICE_TYPE) when no more specific card is set."
            value={form.careLevel}
            onChange={set('careLevel')}
            rows={CARE_LEVEL_OPTIONS}
            placeholder="Select care level"
          />
          <LookupSelect
            label="Risk level"
            tooltip={FIELD_HELP.riskLevel}
            value={form.riskLevelId}
            onChange={set('riskLevelId')}
            rows={lookups.riskLevels}
            placeholder="Select risk level"
          />
          <FieldEditable
            label="NI Number"
            tooltip={FIELD_HELP.nationalInsuranceNumber}
            value={form.nationalInsuranceNumber}
            onChange={set('nationalInsuranceNumber')}
          />
          <div className="sm:col-span-2 space-y-1">
            <LabelWithTooltip
              label="Change Preference"
              tooltip="Notes about change preferences for this person."
            />
            <textarea
              rows={3}
              className={cn(
                'w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm',
                'placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              )}
              value={form.changePreference}
              onChange={(e) => set('changePreference')(e.target.value)}
            />
          </div>
          <FieldEditable
            label="Order Number"
            tooltip="Purchase or order reference if used."
            value={form.orderNumber}
            onChange={set('orderNumber')}
          />
          <FieldEditable label="AS Number" tooltip={FIELD_HELP.asNumber} value={form.asNumber} onChange={set('asNumber')} />
          <FieldEditable
            label="Scan Type"
            tooltip="Scan method used for this service user."
            value={form.scanType}
            onChange={set('scanType')}
          />
          <FieldEditable
            label="Scan Code"
            tooltip="Scan code value when Scan Type is set."
            value={form.scanCode}
            onChange={set('scanCode')}
            disabled={form.scanType === 'None' || !form.scanType}
          />
          <FieldEditable
            label="Case Number"
            tooltip="External case number."
            value={form.caseNumber}
            onChange={set('caseNumber')}
          />
          <FieldEditable
            label="SPROC Number"
            tooltip="SPROC system reference."
            value={form.sprocNumber}
            onChange={set('sprocNumber')}
          />
          <FieldEditable
            label="LAS number"
            tooltip="LAS system reference."
            value={form.lasNumber}
            onChange={set('lasNumber')}
          />
          <FieldEditable
            label="NHS references"
            tooltip="Additional NHS reference numbers."
            value={form.nhsReferences}
            onChange={set('nhsReferences')}
          />
          <FieldEditable label="Resident ID" tooltip={FIELD_HELP.residentId} value={form.residentId} onChange={set('residentId')} />
          <FieldEditable
            label="Resident GUID"
            tooltip={FIELD_HELP.residentGuid}
            value={form.residentGuid}
            onChange={set('residentGuid')}
          />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
        <h2 className="mb-1 text-sm font-semibold text-sky-600 dark:text-sky-400">Referral</h2>
        <p className="mb-4 text-xs text-muted-foreground">
          Latest referral. Full details, follow-ups, documents and private quotations are on the Referral &amp; Quotes tab.
        </p>
        <ReferralSummaryCard
          serviceUserId={serviceUserId}
          legacy={{
            authority: form.referralAuthority,
            source: form.referralSource,
            date: form.referralDate,
            receivedVia: form.referralReceivedVia,
            receivedAt: form.referralReceivedAt ? orgDatetimeLocalToIso(form.referralReceivedAt) : '',
            notes: form.referralNotes,
            recordedBy: form.referralRecordedBy,
          }}
        />
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
        <h2 className="mb-4 text-sm font-semibold text-sky-600 dark:text-sky-400">Additional demographics</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldEditable label="Disability" tooltip={FIELD_HELP.disability} value={form.disability} onChange={set('disability')} />
          <LookupSelect
            label="Language"
            tooltip={FIELD_HELP.language}
            value={form.language}
            onChange={set('language')}
            rows={languageLookupRows}
            placeholder="Select language"
            emptyHint="No languages yet. Add them in Settings → Lookup data → Languages."
          />
        </div>
      </section>

      {canDomCare ? (
        <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
          <ServiceUserCarerPreferencesSection
            value={carerPreferences}
            onChange={setCarerPreferences}
            disabled={!canUpdate}
          />
        </section>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
        {!canUpdate && (
          <p className="mr-auto text-xs text-muted-foreground">You need service_users.update to save changes.</p>
        )}
        <Button type="submit" disabled={!canUpdate || saving}>
          {saving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : (
            'Save personal details'
          )}
        </Button>
      </div>
    </form>
    </TooltipProvider>
  )
}
