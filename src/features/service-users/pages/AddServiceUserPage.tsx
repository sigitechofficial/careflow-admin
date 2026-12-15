import * as React from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronDown, ChevronRight, Info, Loader2, Upload } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { orgDatetimeLocalToIso, operationalTodayIso } from '@/shared/lib/operational-day.util'
import { useAuthStore } from '@/features/auth/store'
import {
  ReferralFormFields,
  emptyReferralForm,
  referralFormHasContent,
  referralPayload,
  validateReferralForm,
  type ReferralFormState,
} from '@/features/service-users/referrals/components/ReferralFormFields'
import { useCreateReferralFor } from '@/features/service-users/referrals/useReferrals'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { type AddressPlacesValue } from '@/shared/ui/address-places-field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip'
import { ApiError } from '@/shared/api/api-client'
import { parseApiFieldErrors } from '@/shared/api/api-error-format'
import { extractApiErrorMessage, toastApiError, toastError, toastSuccess } from '@/shared/lib/toast'
import { CareStartBlockedDialog } from '@/features/service-users/care-start/CareStartBlockedDialog'
import { careStartRefusal, type CareStartRefusal } from '@/features/service-users/care-start/care-start.types'
import { getApiBaseUrl } from '@/shared/lib/api-base'
import { type EmployeeListRow } from '@/features/employees/types'
import {
  type CreateServiceUserPayload,
  type ServiceUserLookupsBundle,
} from '@/features/service-users/types'
import { useEmployeeLookups, useEmployees } from '@/features/employees/hooks/useEmployees'
import { useServiceUserLookups } from '@/features/service-users/hooks/useServiceUserLookups'
import { useCreateServiceUser } from '@/features/service-users/hooks/useServiceUserMutations'
import {
  createServiceUserEnterpriseFunding,
  patchServiceUserDomCare,
  uploadServiceUserPhoto,
} from '@/features/service-users/api/service-users.api'
import { useCreateChargeCard } from '@/features/billing/hooks/useChargeCards'
import { serializeChargeCardRulesForApi } from '@/features/billing/utils/billing-card-payload.util'
import { slugBillingCode } from '@/features/billing/types/billing-cards.types'
import { useEnterpriseFunders } from '@/features/service-users/hooks/useServiceUserTabs'
import {
  AddServiceUserFundingSection,
  defaultChargeCardName,
  emptyFundingRates,
  funderFundingTypeId,
  fundingRatesHasContent,
  validateFundingRates,
  type AddFundingRatesState,
} from '@/features/service-users/components/AddServiceUserFundingSection'
import { upsertServiceUserPortalAccount } from '@/features/service-user-portal/api/portal.api'
import { ServiceUserZoneBranchSelect } from '@/features/service-users/components/ServiceUserZoneBranchSelect'
import {
  emptyCarerPreferences,
  ServiceUserCarerPreferencesSection,
  toDomCareCarerPayload,
  type ServiceUserCarerPreferencesState,
} from '@/features/service-users/components/ServiceUserCarerPreferencesSection'
import {
  profileLookupSelectRows,
} from '@/features/service-users/utils/service-user-profile-lookup-rows'
import {
  buildSuProfileReferences,
  SU_PROFILE_REF,
} from '@/features/service-users/utils/service-user-profile-refs'
import { HomeAccessFields } from '@/features/service-users/components/HomeAccessFields'
import {
  ContactAddressList,
  ContactEmailRows,
  ContactOtherMethodRows,
  ContactPhoneRows,
  contactPhoneRowsError,
  emptyContactAddress,
  firstMobileNumber,
  withContactExtraReferences,
  type ContactAddress,
  type ContactEmailRow,
  type ContactPhoneRow,
} from '@/features/service-users/components/ServiceUserContactRows'

import { DateInput, DateTimeInput } from '@/shared/ui/date-time-input'
import { CarerSuspendedTag } from '@/features/employees/components/CarerSuspendedTag'
import { duplicatePersonRefusal, type DuplicatePersonMatch } from '@/features/service-users/utils/duplicate-person'
import { DuplicateMatchReason } from '@/features/service-users/components/DuplicateMatchReason'
import { formatOrganisationIsoDate } from '@/shared/lib/organisation-display-format.store'
/** Fixed Standard / Complex care-level options. */
const CARE_LEVEL_OPTIONS = [
  { id: 'STANDARD', name: 'Standard care' },
  { id: 'COMPLEX', name: 'Complex care' },
]

type FormState = {
  firstName: string
  middleName: string
  lastName: string
  preferredName: string
  suffix: string
  maidenName: string
  nhsNumber: string
  nhsNumberStatus: string
  nationalInsuranceNumber: string
  /** First row = core phone / email / other method; the rest are saved as extras. */
  phones: ContactPhoneRow[]
  emails: ContactEmailRow[]
  preferredContactMethod: string
  otherMethods: string[]
  extraAddresses: ContactAddress[]
  dateOfBirth: string
  placeOfBirth: string
  religion: string
  ethnicity: string
  sex: string
  sexualOrientation: string
  maternity: string
  disability: string
  language: string
  serviceStartDate: string
  serviceEndDate: string
  /** No end date — service continues until an end date is recorded. */
  serviceOngoing: boolean
  dateOfDeath: string
  serviceUserNumber: string
  notes: string
  statusId: string
  titleId: string
  genderId: string
  maritalStatusId: string
  careTypeId: string
  careLevel: string
  fundingTypeId: string
  riskLevelId: string
  locationId: string
  serviceUserAreaId: string
  keyWorkerId: string
  namedNurseId: string
  changePreference: string
  orderNumber: string
  asNumber: string
  scanType: string
  scanCode: string
  caseNumber: string
  sprocNumber: string
  lasNumber: string
  nhsReferences: string
  residentId: string
  residentGuid: string
  accessServiceUserApp: boolean
  keySafeNumber: string
  accessInstructions: string
  accessMethod: string
  keySafeLocation: string
  postcode: string
  secondaryPostcode: string
} & Omit<AddressPlacesValue, 'postcode'>

const emptyForm: FormState = {
  firstName: '',
  middleName: '',
  lastName: '',
  preferredName: '',
  suffix: '',
  maidenName: '',
  nhsNumber: '',
  nhsNumberStatus: '',
  nationalInsuranceNumber: '',
  phones: [],
  emails: [],
  preferredContactMethod: '',
  otherMethods: [],
  extraAddresses: [],
  dateOfBirth: '',
  placeOfBirth: '',
  religion: '',
  ethnicity: '',
  sex: '',
  sexualOrientation: '',
  maternity: 'No',
  disability: '',
  language: '',
  serviceStartDate: '',
  serviceEndDate: '',
  serviceOngoing: true,
  dateOfDeath: '',
  serviceUserNumber: '',
  notes: '',
  statusId: '',
  titleId: '',
  genderId: '',
  maritalStatusId: '',
  careTypeId: '',
  careLevel: '',
  fundingTypeId: '',
  riskLevelId: '',
  locationId: '',
  serviceUserAreaId: '',
  keyWorkerId: '',
  namedNurseId: '',
  changePreference: '',
  orderNumber: '',
  asNumber: '',
  scanType: 'None',
  scanCode: '',
  caseNumber: '',
  sprocNumber: '',
  lasNumber: '',
  nhsReferences: '',
  residentId: '',
  residentGuid: '',
  accessServiceUserApp: false,
  keySafeNumber: '',
  accessInstructions: '',
  accessMethod: '',
  keySafeLocation: '',
  postcode: '',
  secondaryPostcode: '',
  addressLine1: '',
  addressLine2: '',
  town: '',
  county: '',
  country: '',
  latitude: '',
  longitude: '',
}

const NHS_STATUS_OPTIONS = ['Verified', 'Not verified', 'Tracing', 'Unknown']
const PREF_CONTACT_OPTIONS = ['Mobile', 'Phone', 'Email', 'Post', 'Other']
const SCAN_TYPE_OPTIONS = ['None', 'QR', 'Barcode', 'NFC', 'Other']
const YES_NO_OPTIONS = ['No', 'Yes', 'Not applicable', 'Prefer not to say']

function Section({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-border dark:bg-card">
      {children}
    </div>
  )
}

function SHead({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-4 text-sm font-semibold text-primary">{children}</h2>
}

function LabelWithTip({
  children,
  required,
  tip,
}: {
  children: React.ReactNode
  required?: boolean
  tip?: string
}) {
  return (
    <div className="mb-1.5 flex items-center gap-1 text-sm font-medium text-slate-700 dark:text-muted-foreground">
      <span>
        {children}
        {required ? <span className="ml-0.5 text-red-500">*</span> : null}
      </span>
      {tip ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" className="text-primary" aria-label="Help">
              <Info className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs text-left">{tip}</TooltipContent>
        </Tooltip>
      ) : null}
    </div>
  )
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p className="mt-1 text-sm text-destructive" role="alert">
      {message}
    </p>
  )
}

function employeeDisplayName(r: EmployeeListRow): string {
  return (r.fullName ?? `${r.firstName ?? ''} ${r.lastName ?? ''}`.trim()) || r.id
}

// Must stay at module scope: defined inside the page it remounts on every render and the input loses focus after each keystroke.
function EmployeeSearch({
  label,
  search,
  setSearch,
  selectedId,
  selectedLabel,
  hits,
  onPick,
  onClear,
}: {
  label: string
  search: string
  setSearch: (v: string) => void
  selectedId: string
  selectedLabel: string
  hits: EmployeeListRow[]
  onPick: (r: EmployeeListRow) => void
  /** Drops the selected employee; the search text is left to the caller. */
  onClear: () => void
}) {
  return (
    <div className="space-y-2">
      <LabelWithTip tip={`Search employees for ${label}`}>{label}</LabelWithTip>
      <Input
        placeholder="Employee name…"
        value={search}
        onChange={(e) => {
          const next = e.target.value
          setSearch(next)
          // Editing the picked name means the user is searching again.
          if (selectedId && next !== selectedLabel) onClear()
        }}
      />
      {selectedId ? (
        <p className="text-xs text-muted-foreground">
          Selected: {selectedLabel || selectedId}{' '}
          <CarerSuspendedTag employeeId={selectedId} className="mr-1.5 align-middle" />
          <button
            type="button"
            className="text-primary underline"
            onClick={() => {
              onClear()
              setSearch('')
            }}
          >
            Clear
          </button>
        </p>
      ) : null}
      {hits.length > 0 && !selectedId ? (
        <ul className="max-h-40 overflow-auto rounded border bg-popover text-sm">
          {hits.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left hover:bg-muted"
                onClick={() => onPick(r)}
              >
                {employeeDisplayName(r)}
                <CarerSuspendedTag employeeId={r.id} className="ml-1.5 align-middle" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

type FieldErrors = Partial<Record<keyof FormState, string>>

/** Fields marked * on the form, in on-screen order (drives inline errors and the summary). */
const REQUIRED_FIELD_LABELS = {
  statusId: 'Status',
  firstName: 'Legal first name',
  lastName: 'Legal last name',
  titleId: 'Title',
  dateOfBirth: 'Date of birth',
  genderId: 'Gender',
  locationId: 'Branch',
} as const satisfies Partial<Record<keyof FormState, string>>

function requiredFieldErrors(form: FormState): FieldErrors {
  const errors: FieldErrors = {}
  for (const [key, label] of Object.entries(REQUIRED_FIELD_LABELS)) {
    if (!String(form[key as keyof FormState] ?? '').trim()) {
      errors[key as keyof FormState] = `${label} is required`
    }
  }
  return errors
}

function pickFormFieldErrors(parsed: Record<string, string>): FieldErrors {
  const next: FieldErrors = {}
  for (const [key, message] of Object.entries(parsed)) {
    if (key in emptyForm) next[key as keyof FormState] = message
  }
  return next
}

function ageFromDob(dob: string): number | null {
  if (!dob) return null
  const d = new Date(dob)
  if (Number.isNaN(d.getTime())) return null
  const today = new Date()
  let age = today.getFullYear() - d.getFullYear()
  const m = today.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age -= 1
  return age >= 0 ? age : null
}

function buildPayload(f: FormState): CreateServiceUserPayload {
  const p: CreateServiceUserPayload = {
    firstName: f.firstName.trim(),
    lastName: f.lastName.trim(),
  }
  const opt = (s: string) => {
    const t = s.trim()
    return t === '' ? undefined : t
  }
  const optId = (s: string) => (s.trim() === '' ? undefined : s.trim())
  p.middleName = opt(f.middleName)
  p.preferredName = opt(f.preferredName)
  p.nhsNumber = opt(f.nhsNumber)
  p.nationalInsuranceNumber = opt(f.nationalInsuranceNumber)
  const firstPhone = f.phones[0]
  const firstEmail = f.emails[0]
  p.email = opt(firstEmail?.email ?? '')
  p.phone = opt(firstPhone?.number ?? '')
  p.mobile = opt(firstMobileNumber(f.phones))
  // Date inputs are YYYY-MM-DD; omit blanks — empty string fails Nest @IsDateString.
  const dateOfBirth = opt(f.dateOfBirth)
  if (dateOfBirth) p.dateOfBirth = dateOfBirth
  // datetime-local values are organisation wall-clock time.
  const serviceStartDate = orgDatetimeLocalToIso(f.serviceStartDate)
  if (serviceStartDate) p.serviceStartDate = serviceStartDate
  const serviceEndDate = f.serviceOngoing ? '' : orgDatetimeLocalToIso(f.serviceEndDate)
  if (serviceEndDate) p.serviceEndDate = serviceEndDate
  p.serviceUserNumber = opt(f.serviceUserNumber)
  p.notes = opt(f.notes)
  p.titleId = optId(f.titleId)
  p.genderId = optId(f.genderId)
  p.maritalStatusId = optId(f.maritalStatusId)
  p.statusId = optId(f.statusId)
  p.careTypeId = optId(f.careTypeId)
  p.careLevel = (f.careLevel || undefined) as 'STANDARD' | 'COMPLEX' | undefined
  p.fundingTypeId = optId(f.fundingTypeId)
  p.riskLevelId = optId(f.riskLevelId)
  p.locationId = optId(f.locationId)
  p.serviceUserAreaId = optId(f.serviceUserAreaId)
  p.keyWorkerId = optId(f.keyWorkerId)
  p.namedNurseId = optId(f.namedNurseId)
  p.residentId = opt(f.residentId)
  p.residentGuid = opt(f.residentGuid)

  const references = buildSuProfileReferences({
    [SU_PROFILE_REF.suffix]: f.suffix,
    [SU_PROFILE_REF.maidenName]: f.maidenName,
    [SU_PROFILE_REF.placeOfBirth]: f.placeOfBirth,
    [SU_PROFILE_REF.religion]: f.religion,
    [SU_PROFILE_REF.ethnicity]: f.ethnicity,
    [SU_PROFILE_REF.sexualOrientation]: f.sexualOrientation,
    [SU_PROFILE_REF.disability]: f.disability,
    [SU_PROFILE_REF.maternity]: f.maternity,
    [SU_PROFILE_REF.language]: f.language,
    [SU_PROFILE_REF.preferredContactMethod]: f.preferredContactMethod,
    [SU_PROFILE_REF.emailType]: firstEmail?.type ?? '',
    [SU_PROFILE_REF.otherContactMethod]: f.otherMethods[0] ?? '',
    [SU_PROFILE_REF.dateOfDeath]: f.dateOfDeath,
    [SU_PROFILE_REF.nhsNumberStatus]: f.nhsNumberStatus,
    [SU_PROFILE_REF.sex]: f.sex,
    [SU_PROFILE_REF.phoneType]: firstPhone?.type ?? '',
    [SU_PROFILE_REF.phonePreference]: firstPhone?.preference ?? '',
    [SU_PROFILE_REF.emailPreference]: firstEmail?.preference ?? '',
    [SU_PROFILE_REF.changePreference]: f.changePreference,
    [SU_PROFILE_REF.orderNumber]: f.orderNumber,
    [SU_PROFILE_REF.scanType]: f.scanType === 'None' ? '' : f.scanType,
    [SU_PROFILE_REF.scanCode]: f.scanCode,
    [SU_PROFILE_REF.caseNumber]: f.caseNumber,
    [SU_PROFILE_REF.sprocNumber]: f.sprocNumber,
    [SU_PROFILE_REF.lasNumber]: f.lasNumber,
    [SU_PROFILE_REF.nhsReferences]: f.nhsReferences,
    [SU_PROFILE_REF.asNumber]: f.asNumber,
  })
  const allReferences = withContactExtraReferences(references, {
    phones: f.phones.slice(1),
    emails: f.emails.slice(1),
    otherMethods: f.otherMethods.slice(1),
    addresses: f.extraAddresses,
  })
  if (allReferences.length) p.references = allReferences
  return p
}

function hasAddressData(f: FormState): boolean {
  return [
    f.addressLine1,
    f.addressLine2,
    f.town,
    f.county,
    f.country,
    f.postcode,
    f.secondaryPostcode,
    f.latitude,
    f.longitude,
    f.keySafeNumber,
    f.accessInstructions,
    f.accessMethod,
    f.keySafeLocation,
  ].some((s) => s.trim() !== '')
}

function buildAddressPayload(f: FormState) {
  const lat = f.latitude.trim() ? Number(f.latitude) : undefined
  const lng = f.longitude.trim() ? Number(f.longitude) : undefined
  return {
    addressLine1: f.addressLine1.trim() || undefined,
    addressLine2: f.addressLine2.trim() || undefined,
    town: f.town.trim() || undefined,
    county: f.county.trim() || undefined,
    country: f.country.trim() || undefined,
    postcode: f.postcode.trim() || undefined,
    secondaryPostcode: f.secondaryPostcode.trim() || undefined,
    latitude: lat != null && Number.isFinite(lat) ? lat : undefined,
    longitude: lng != null && Number.isFinite(lng) ? lng : undefined,
    keySafeNumber: f.keySafeNumber.trim() || undefined,
    accessInstructions: f.accessInstructions.trim() || undefined,
    accessMethod: f.accessMethod.trim() || null,
    keySafeLocation: f.keySafeLocation.trim() || null,
  }
}

function StringSelect({
  value,
  onChange,
  options,
  placeholder,
  disabled,
}: {
  value: string
  onChange: (v: string) => void
  options: string[]
  placeholder: string
  disabled?: boolean
}) {
  return (
    <Select
      value={value ? value : '__none__'}
      onValueChange={(v) => onChange(v === '__none__' ? '' : v)}
      disabled={disabled}
    >
      <SelectTrigger className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__none__">— None —</SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** RP-12: a likely duplicate the server found (in the user's branches; others are only counted). */
type DuplicateMatch = DuplicatePersonMatch
const duplicateRefusal = duplicatePersonRefusal

export default function AddServiceUserPage() {
  const navigate = useNavigate()
  const apiConfigured = Boolean(getApiBaseUrl())
  const createMutation = useCreateServiceUser()
  // RP-10: a person from an enquiry is created by converting the enquiry (one flow, same fields every time),
  // never from this form. An old ?enquiryId= link goes back to the enquiry.
  const prefill = useSearch({ strict: false }) as { enquiryId?: string }
  React.useEffect(() => {
    if (!prefill.enquiryId) return
    toastError('Convert the enquiry instead', 'A service user from an enquiry is created with "Convert to service user" on the enquiry.')
    void navigate({ to: '/crm/$enquiryId', params: { enquiryId: prefill.enquiryId }, replace: true })
  }, [prefill.enquiryId, navigate])
  const [form, setForm] = React.useState<FormState>(() => ({ ...emptyForm }))
  // RP-12: a likely duplicate (same name + date of birth / postcode) needs confirming; starting care
  // before the readiness checks are met needs a manager's override reason.
  const [duplicates, setDuplicates] = React.useState<{
    matches: DuplicateMatch[]
    otherBranchMatches: number
    canConfirm: boolean
  } | null>(null)
  const [careRefusal, setCareRefusal] = React.useState<CareStartRefusal | null>(null)
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})
  const [photoFile, setPhotoFile] = React.useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = React.useState<string | null>(null)
  const submitting = createMutation.isPending

  const suLookupsQuery = useServiceUserLookups()
  const empLookupsQuery = useEmployeeLookups()
  const lookups: ServiceUserLookupsBundle | null = suLookupsQuery.data ?? null
  // RP-12: a new person starts as Pre-admission; they are made Active once care-start readiness is met.
  React.useEffect(() => {
    const pre = lookups?.statuses.find(s => s.code === 'PRE_ADMISSION')?.id
    if (pre) setForm(f => (f.statusId ? f : { ...f, statusId: pre }))
  }, [lookups])
  const loadError = suLookupsQuery.error
    ? extractApiErrorMessage(suLookupsQuery.error, 'Failed to load lookups')
    : empLookupsQuery.error
      ? extractApiErrorMessage(empLookupsQuery.error, 'Failed to load lookups')
      : null

  const [kwSearch, setKwSearch] = React.useState('')
  const [nnSearch, setNnSearch] = React.useState('')
  const [kwDebounced, setKwDebounced] = React.useState('')
  const [nnDebounced, setNnDebounced] = React.useState('')
  const [keyWorkerLabel, setKeyWorkerLabel] = React.useState('')
  const [namedNurseLabel, setNamedNurseLabel] = React.useState('')
  const currentUserName = useAuthStore((st) => st.user?.displayName ?? '')
  const [referralForm, setReferralForm] = React.useState<ReferralFormState>(emptyReferralForm)
  const createReferralMutation = useCreateReferralFor()
  const [carerPreferences, setCarerPreferences] =
    React.useState<ServiceUserCarerPreferencesState>(emptyCarerPreferences)

  const can = useAuthStore((st) => st.can)
  const canAddFundingRates =
    can('billing.charge_cards.manage' as never) &&
    (can('service_users.funding.create') || can('service_users.update'))
  const fundersQuery = useEnterpriseFunders(apiConfigured && canAddFundingRates)
  const funders = fundersQuery.data ?? []
  const createChargeCardMutation = useCreateChargeCard()
  const [fundingRates, setFundingRates] = React.useState<AddFundingRatesState>(emptyFundingRates)
  const [showFundingRates, setShowFundingRates] = React.useState(false)

  // Prefill the funder / hours from the referral section so they aren't entered twice.
  React.useEffect(() => {
    const refFunder = referralForm.funderId
    const refHours = referralForm.requestedHoursPerWeek
    if (!refFunder && !refHours) return
    setFundingRates((prev) => {
      if (prev.funderId || prev.authorisedWeeklyHours) return prev
      const funderId = refFunder || prev.funderId
      return {
        ...prev,
        funderId,
        ratesMode: funders.find((f) => f.id === funderId)?.defaultChargeCardId ? 'FUNDER' : prev.ratesMode,
        authorisedWeeklyHours: refHours || prev.authorisedWeeklyHours,
      }
    })
  }, [referralForm.funderId, referralForm.requestedHoursPerWeek, funders])

  React.useEffect(() => {
    const t = window.setTimeout(() => setKwDebounced(kwSearch), 300)
    return () => clearTimeout(t)
  }, [kwSearch])

  React.useEffect(() => {
    const t = window.setTimeout(() => setNnDebounced(nnSearch), 300)
    return () => clearTimeout(t)
  }, [nnSearch])

  React.useEffect(() => {
    if (!photoFile) {
      setPhotoPreview(null)
      return
    }
    const url = URL.createObjectURL(photoFile)
    setPhotoPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photoFile])

  const kwQuery = useEmployees(
    { search: kwDebounced.trim(), limit: 15 },
    apiConfigured && kwDebounced.trim().length >= 2,
  )
  const nnQuery = useEmployees(
    { search: nnDebounced.trim(), limit: 15 },
    apiConfigured && nnDebounced.trim().length >= 2,
  )
  const kwHits: EmployeeListRow[] = kwQuery.data?.rows ?? []
  const nnHits: EmployeeListRow[] = nnQuery.data?.rows ?? []

  const set =
    (key: keyof FormState) =>
    (v: string): void => {
      setForm((prev) => ({ ...prev, [key]: v }))
      setFieldErrors((prev) => {
        if (!prev[key]) return prev
        const next = { ...prev }
        delete next[key]
        return next
      })
    }

  const age = ageFromDob(form.dateOfBirth)
  const ethnicityRows = profileLookupSelectRows(lookups?.ethnicities ?? [], form.ethnicity)
  const languageRows = profileLookupSelectRows(lookups?.languages ?? [], form.language)
  const sexRows = profileLookupSelectRows(lookups?.sexes ?? [], form.sex)
  const sexualOrientationRows = profileLookupSelectRows(lookups?.sexualOrientations ?? [], form.sexualOrientation)

  const mapSelect = (
    field: keyof FormState,
    placeholder: string,
    rows: Array<{ id: string; name: string }>,
    required?: boolean,
  ) => (
    <>
      <Select
        value={form[field] ? String(form[field]) : '__none__'}
        onValueChange={(v) => set(field)(v === '__none__' ? '' : v)}
        disabled={!rows.length && !required}
      >
        <SelectTrigger
          className="w-full"
          data-testid={`service-user-${field}-select`}
          error={Boolean(fieldErrors[field])}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">— None —</SelectItem>
          {rows.map((r) => (
            <SelectItem key={r.id} value={r.id}>
              {r.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldError message={fieldErrors[field]} />
    </>
  )

  async function onSubmit(e: React.FormEvent | null, extra: { confirmDuplicate?: boolean; overrideReason?: string } = {}) {
    e?.preventDefault()
    setSubmitError(null)
    setFieldErrors({})
    if (!apiConfigured) {
      setSubmitError('Set VITE_API_BASE_URL in .env and restart Vite.')
      toastError('Cannot create service user', 'Set VITE_API_BASE_URL in .env and restart Vite.')
      return
    }
    const required = requiredFieldErrors(form)
    const missing = Object.entries(REQUIRED_FIELD_LABELS)
      .filter(([key]) => required[key as keyof FormState])
      .map(([, label]) => label)
    if (missing.length) {
      setFieldErrors(required)
      const summary = `Please complete the required fields: ${missing.join(', ')}.`
      setSubmitError(summary)
      toastError('Cannot create service user', summary)
      return
    }
    const phoneProblem = contactPhoneRowsError(form.phones)
    if (phoneProblem) {
      setSubmitError(phoneProblem)
      return
    }
    try {
      // Referral is saved as its own record (Referral & Quotes tab) right after the service user.
      const withReferral = referralFormHasContent(referralForm)
      if (withReferral) {
        const referralProblem = validateReferralForm(referralForm)
        if (referralProblem) {
          setSubmitError(`Referral information: ${referralProblem}`)
          toastError('Cannot create service user', `Referral information: ${referralProblem}`)
          return
        }
      }
      const withFundingRates =
        canAddFundingRates && showFundingRates && fundingRatesHasContent(fundingRates)
      if (withFundingRates) {
        const fundingProblem = validateFundingRates(fundingRates, funders)
        if (fundingProblem) {
          setSubmitError(`Funding & charge rates: ${fundingProblem}`)
          toastError('Cannot create service user', `Funding & charge rates: ${fundingProblem}`)
          return
        }
      }
      const payload = {
        ...buildPayload(form),
        ...(form.postcode.trim() ? { postcode: form.postcode.trim() } : {}),
        ...(extra.confirmDuplicate ? { confirmDuplicate: true } : {}),
        ...(extra.overrideReason ? { overrideReason: extra.overrideReason } : {}),
      }
      const created = await createMutation.mutateAsync({
        payload,
        address: hasAddressData(form) ? buildAddressPayload(form) : undefined,
      })
      const hasCarerPrefs =
        carerPreferences.preferredCarers.length > 0 || carerPreferences.blockedCarers.length > 0
      if (hasCarerPrefs) {
        await patchServiceUserDomCare(created.id, toDomCareCarerPayload(carerPreferences))
      }
      if (photoFile) {
        try {
          await uploadServiceUserPhoto(created.id, photoFile)
        } catch (photoErr) {
          toastApiError(photoErr, 'Service user created, but photo upload failed')
        }
      }
      const portalEmail = form.emails[0]?.email.trim() ?? ''
      if (form.accessServiceUserApp && portalEmail) {
        try {
          await upsertServiceUserPortalAccount(created.id, {
            email: portalEmail,
            isEnabled: true,
          })
        } catch (portalErr) {
          toastApiError(portalErr, 'Service user created, but portal access could not be enabled')
        }
      }
      if (withReferral) {
        try {
          await createReferralMutation.mutateAsync({
            serviceUserId: created.id,
            body: referralPayload(referralForm),
          })
        } catch (refErr) {
          toastApiError(refErr, 'Service user created, but the referral could not be saved — add it on the Referral & Quotes tab')
        }
      }
      if (withFundingRates) {
        try {
          const funder = funders.find((f) => f.id === fundingRates.funderId)
          const fundingTypeId = funderFundingTypeId(fundingRates.funderId, funders)
          if (!funder || !fundingTypeId) throw new Error('Funder funding type missing')
          const cardName =
            fundingRates.cardName.trim() ||
            defaultChargeCardName(funder.name, `${form.firstName} ${form.lastName}`)
          const effectiveFrom =
            fundingRates.effectiveFrom ||
            (payload.serviceStartDate
              ? payload.serviceStartDate.slice(0, 10)
              : operationalTodayIso())
          // Rates: only "just for this person" creates a new charge card. The funder's standard rates need no
          // card on the line (billing falls back to the funder's); an existing card is attached; "later" leaves it empty.
          const card =
            fundingRates.ratesMode !== 'OWN'
              ? null
              : await createChargeCardMutation.mutateAsync({
            name: cardName,
            code: slugBillingCode(cardName),
            assignmentLevel: 'FUNDING_CONTRACT',
            currency: 'GBP',
            billingFrequency: 'WEEKLY',
            defaultChargeMethod: 'HOURLY_PRO_RATA',
            status: 'ACTIVE',
            effectiveFrom,
            rules: serializeChargeCardRulesForApi(fundingRates.rules),
          })
          await createServiceUserEnterpriseFunding(created.id, {
            fundingTypeId,
            funderId: fundingRates.funderId,
            fundingRouteId: fundingRates.fundingRouteId || null,
            // RP-20: a new funding line starts Pending; it is approved on the Funding tab (maker / checker).
            isPrimary: true,
            startDate: effectiveFrom,
            authorisedWeeklyHours: fundingRates.authorisedWeeklyHours
              ? Number(fundingRates.authorisedWeeklyHours)
              : null,
            defaultChargeCardId:
              fundingRates.ratesMode === 'OWN'
                ? (card?.id ?? null)
                : fundingRates.ratesMode === 'EXISTING'
                  ? fundingRates.existingChargeCardId || null
                  : null,
          })
        } catch (fundErr) {
          toastApiError(
            fundErr,
            'Service user created, but the charge rates could not be saved — add them on the Funding tab',
          )
        }
      }
      setDuplicates(null)
      setCareRefusal(null)
      toastSuccess('Service user created', 'Opening their record.')
      await navigate({ to: '/service-users/$serviceUserId/view', params: { serviceUserId: created.id } })
    } catch (err) {
      const dup = duplicateRefusal(err)
      if (dup) {
        setDuplicates(dup)
        setSubmitError(extractApiErrorMessage(err, 'A person like this already exists'))
        return
      }
      const refused = careStartRefusal(err)
      if (refused) {
        setCareRefusal(refused)
        setSubmitError(refused.message)
        return
      }
      const parsed = pickFormFieldErrors(parseApiFieldErrors(err instanceof ApiError ? err.body : err))
      setFieldErrors(parsed)
      setSubmitError(extractApiErrorMessage(err, 'Could not create service user'))
      toastApiError(err, 'Could not create service user')
    }
  }

  return (
    <TooltipProvider delayDuration={200}>
      <form className="space-y-4 pb-16" data-testid="service-user-add-form" onSubmit={onSubmit}>
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <div className="space-y-1.5 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Info className="h-4 w-4 text-muted-foreground" />
              Add service user
            </div>
            <p className="text-sm text-muted-foreground">
              Add a new service user. Fields marked * are required.
            </p>
          </div>
        </div>

        {!apiConfigured && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
            Add <code className="rounded bg-muted px-1">VITE_API_BASE_URL</code> to{' '}
            <code className="rounded bg-muted px-1">.env</code>, restart Vite, and sign in with an account that has{' '}
            <code className="rounded bg-muted px-1">service_users.create</code>.
          </div>
        )}
        {loadError && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {loadError}
          </div>
        )}
        {submitError && (
          <div
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            data-testid="service-user-add-error"
            role="alert"
          >
            {submitError}
          </div>
        )}
        {duplicates && (
          <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm dark:border-amber-900 dark:bg-amber-950/30" data-testid="service-user-add-duplicates">
            <p className="font-medium">Is this one of these people?</p>
            <ul className="space-y-1">
              {duplicates.matches.map(m => (
                <li key={m.id}>
                  <a className="font-medium text-teal-700 hover:underline" href={`/service-users/${m.id}/view`} target="_blank" rel="noreferrer">
                    {m.name}
                  </a>
                  <span className="text-muted-foreground">
                    {[m.dateOfBirth && `born ${formatOrganisationIsoDate(m.dateOfBirth)}`, m.postcode, m.status].filter(Boolean).map(v => ` · ${v}`).join('')}
                  </span>
                  <DuplicateMatchReason m={m} />
                </li>
              ))}
              {duplicates.otherBranchMatches > 0 && (
                <li className="text-muted-foreground">
                  {duplicates.otherBranchMatches} matching record{duplicates.otherBranchMatches === 1 ? '' : 's'} in another branch (ask a company-wide colleague).
                </li>
              )}
            </ul>
            {duplicates.canConfirm ? (
              <Button type="button" size="sm" variant="outline" disabled={submitting} onClick={() => void onSubmit(null, { confirmDuplicate: true })}>
                This is a different person — create anyway
              </Button>
            ) : null}
          </div>
        )}
        <CareStartBlockedDialog
          refusal={careRefusal}
          action="create this person as active"
          pending={submitting}
          onOverride={reason => void onSubmit(null, { confirmDuplicate: Boolean(duplicates), overrideReason: reason })}
          onClose={() => setCareRefusal(null)}
        />

        {/* Header: Picture + identifiers + Status */}
        <Section>
          <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-3 xl:grid-cols-6">
            <div>
              <LabelWithTip tip="Optional profile picture — uploaded after the record is created.">
                Picture
              </LabelWithTip>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border bg-muted/30 px-3 py-4 text-center text-xs text-muted-foreground hover:bg-muted/50">
                {photoPreview ? (
                  <img src={photoPreview} alt="" className="h-16 w-16 rounded object-cover" />
                ) : (
                  <>
                    <Upload className="h-5 w-5" />
                    <span>NO IMAGE AVAILABLE</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
            <div>
              <LabelWithTip tip="Organisation service user / case number.">Service user ID</LabelWithTip>
              <Input
                value={form.serviceUserNumber}
                onChange={(e) => set('serviceUserNumber')(e.target.value)}
              />
            </div>
            <div>
              <LabelWithTip tip="UK National Insurance number.">NI number</LabelWithTip>
              <Input
                value={form.nationalInsuranceNumber}
                onChange={(e) => set('nationalInsuranceNumber')(e.target.value)}
              />
            </div>
            <div>
              <LabelWithTip tip="NHS number (10 digits in England and Wales).">NHS number</LabelWithTip>
              <Input value={form.nhsNumber} onChange={(e) => set('nhsNumber')(e.target.value)} />
            </div>
            <div>
              <LabelWithTip tip="Verification status of the NHS number.">NHS number status</LabelWithTip>
              <StringSelect
                value={form.nhsNumberStatus}
                onChange={set('nhsNumberStatus')}
                options={NHS_STATUS_OPTIONS}
                placeholder="Select status"
              />
            </div>
            <div>
              <LabelWithTip required tip="Service lifecycle status.">
                Status
              </LabelWithTip>
              {lookups ? (
                mapSelect('statusId', 'Select Status', lookups.statuses, true)
              ) : (
                <Input disabled placeholder="Loading…" />
              )}
            </div>
          </div>
        </Section>

        <Section>
          <SHead>Personal details</SHead>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <LabelWithTip required tip="Legal or primary given name.">
                Legal first name
              </LabelWithTip>
              <Input
                data-testid="service-user-first-name"
                value={form.firstName}
                onChange={(e) => set('firstName')(e.target.value)}
                error={Boolean(fieldErrors.firstName)}
              />
              <FieldError message={fieldErrors.firstName} />
            </div>
            <div>
              <LabelWithTip tip="Additional given names if used.">Middle name(s)</LabelWithTip>
              <Input value={form.middleName} onChange={(e) => set('middleName')(e.target.value)} />
            </div>
            <div>
              <LabelWithTip required tip="Family name or surname.">
                Legal last name
              </LabelWithTip>
              <Input
                data-testid="service-user-last-name"
                value={form.lastName}
                onChange={(e) => set('lastName')(e.target.value)}
                error={Boolean(fieldErrors.lastName)}
              />
              <FieldError message={fieldErrors.lastName} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <LabelWithTip required tip="Courtesy title.">
                  Title
                </LabelWithTip>
                {lookups ? mapSelect('titleId', 'Select', lookups.titles) : <Input disabled />}
              </div>
              <div>
                <LabelWithTip tip="Name suffix if used.">Suffix</LabelWithTip>
                <Input value={form.suffix} onChange={(e) => set('suffix')(e.target.value)} />
              </div>
            </div>
            <div>
              <LabelWithTip tip="Previous family name if relevant.">Maiden name</LabelWithTip>
              <Input value={form.maidenName} onChange={(e) => set('maidenName')(e.target.value)} />
            </div>
            <div>
              <LabelWithTip tip="What they like to be called.">Preferred name</LabelWithTip>
              <Input value={form.preferredName} onChange={(e) => set('preferredName')(e.target.value)} />
            </div>

            <div>
              <LabelWithTip required tip="Date of birth for age and safeguarding.">
                Date of birth
              </LabelWithTip>
              <div className="flex flex-wrap items-center gap-2">
                <DateInput
                  data-testid="service-user-date-of-birth"
                 
                  value={form.dateOfBirth}
                  onChange={(e) => set('dateOfBirth')(e.target.value)}
                  className="max-w-[11rem]"
                  error={Boolean(fieldErrors.dateOfBirth)}
                />
                {age != null ? <span className="text-sm text-muted-foreground">{age} years</span> : null}
              </div>
              <FieldError message={fieldErrors.dateOfBirth} />
            </div>
            <div>
              <LabelWithTip tip="Marital or civil partnership status.">Marital status</LabelWithTip>
              {lookups ? mapSelect('maritalStatusId', 'Select', lookups.maritalStatuses) : <Input disabled />}
            </div>
            <div>
              <LabelWithTip tip="Town, city, or country of birth.">Place of birth</LabelWithTip>
              <Input
                value={form.placeOfBirth}
                onChange={(e) => set('placeOfBirth')(e.target.value)}
                placeholder="e.g. Manchester"
              />
            </div>

            <div>
              <LabelWithTip required tip="Gender from your configured list.">
                Gender
              </LabelWithTip>
              {lookups ? mapSelect('genderId', 'Select gender', lookups.genders) : <Input disabled />}
            </div>
            <div>
              <LabelWithTip tip="Religion or belief if provided.">Religion</LabelWithTip>
              <Input
                value={form.religion}
                onChange={(e) => set('religion')(e.target.value)}
                placeholder="e.g. Christian, Muslim, None"
              />
            </div>
            <div>
              <LabelWithTip tip="Ethnicity from Settings → Lookup data.">Ethnicity</LabelWithTip>
              <Select
                value={form.ethnicity || '__none__'}
                onValueChange={(v) => set('ethnicity')(v === '__none__' ? '' : v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Please select an ethnicity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— None —</SelectItem>
                  {ethnicityRows.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <LabelWithTip tip="Pregnancy / maternity flag where needed for care.">Pregnant</LabelWithTip>
              <StringSelect
                value={form.maternity}
                onChange={set('maternity')}
                options={YES_NO_OPTIONS}
                placeholder="Select"
              />
            </div>
            <div>
              <LabelWithTip tip="Sex recorded separately from gender identity where collected. Options are managed in Settings → Lookup data → Sex.">
                Sex
              </LabelWithTip>
              <Select
                value={form.sex || '__none__'}
                onValueChange={(v) => set('sex')(v === '__none__' ? '' : v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select sex" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— None —</SelectItem>
                  {sexRows.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <LabelWithTip tip="Optional — collect only with consent. Options are managed in Settings → Lookup data → Sexual orientation.">
                Sexual orientation
              </LabelWithTip>
              <Select
                value={form.sexualOrientation || '__none__'}
                onValueChange={(v) => set('sexualOrientation')(v === '__none__' ? '' : v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select sexual orientation" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— None —</SelectItem>
                  {sexualOrientationRows.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </Section>

        <Section>
          <SHead>Contact details</SHead>
          <div className="space-y-4">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-3">
              <div className="w-36 shrink-0">
                <LabelWithTip tip="How this person prefers to be contacted first.">
                  Preferred contact method
                </LabelWithTip>
              </div>
              <div className="lg:w-96">
                <StringSelect
                  value={form.preferredContactMethod}
                  onChange={set('preferredContactMethod')}
                  options={PREF_CONTACT_OPTIONS}
                  placeholder="Please select contact method"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:gap-3">
              <div className="w-36 shrink-0 lg:pt-7">
                <LabelWithTip required tip="Branch and area for scheduling. The zone is set from the branch.">
                  Branch and area
                </LabelWithTip>
              </div>
              <div className="min-w-0 flex-1">
                <ServiceUserZoneBranchSelect
                  value={form.locationId}
                  areaId={form.serviceUserAreaId}
                  onChange={({ locationId, serviceUserAreaId }) => {
                    set('locationId')(locationId)
                    setForm((prev) => ({ ...prev, serviceUserAreaId }))
                  }}
                />
                <FieldError message={fieldErrors.locationId} />
              </div>
            </div>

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
              onPrimaryChange={(patch) =>
                setForm((prev) => {
                  const { postcode, ...rest } = patch
                  return {
                    ...prev,
                    ...rest,
                    ...(postcode !== undefined ? { secondaryPostcode: postcode } : {}),
                  }
                })
              }
              onPrimaryClear={() =>
                setForm((prev) => {
                  const { postcode, ...rest } = emptyContactAddress()
                  return { ...prev, ...rest, secondaryPostcode: postcode }
                })
              }
              extras={form.extraAddresses}
              onExtrasChange={(extraAddresses) => setForm((prev) => ({ ...prev, extraAddresses }))}
            />

            <ContactPhoneRows rows={form.phones} onChange={(phones) => setForm((prev) => ({ ...prev, phones }))} />
            <ContactEmailRows rows={form.emails} onChange={(emails) => setForm((prev) => ({ ...prev, emails }))} />
            <ContactOtherMethodRows
              rows={form.otherMethods}
              onChange={(otherMethods) => setForm((prev) => ({ ...prev, otherMethods }))}
            />

            <div>
              <div className="rounded-xl border border-border bg-card p-4">
                <HomeAccessFields
                  value={{
                    accessMethod: form.accessMethod,
                    keySafeLocation: form.keySafeLocation,
                    keySafeNumber: form.keySafeNumber,
                    accessInstructions: form.accessInstructions,
                  }}
                  onChange={patch => setForm(prev => ({ ...prev, ...patch }))}
                />
              </div>
            </div>

          </div>
        </Section>

        <Section>
          <SHead>Service user login app settings</SHead>
          <div className="flex flex-wrap items-center gap-3">
            <LabelWithTip tip="Allow this person to sign in at /portal/login (requires email).">
              Access service user application
            </LabelWithTip>
            <button
              type="button"
              role="switch"
              aria-checked={form.accessServiceUserApp}
              onClick={() =>
                setForm((p) => ({ ...p, accessServiceUserApp: !p.accessServiceUserApp }))
              }
              className={cn(
                'relative h-7 w-12 rounded-full transition-colors',
                form.accessServiceUserApp ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-600',
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform',
                  form.accessServiceUserApp ? 'left-5' : 'left-0.5',
                )}
              />
            </button>
            <span className="text-xs text-muted-foreground">
              {form.accessServiceUserApp ? 'YES' : 'NO'}
            </span>
          </div>
        </Section>

        <Section>
          <SHead>Reference information</SHead>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <LabelWithTip tip="Date and time service started.">Service start date/time</LabelWithTip>
              <DateTimeInput
                data-testid="service-user-service-start"
               
                value={form.serviceStartDate}
                onChange={(e) => set('serviceStartDate')(e.target.value)}
              />
            </div>
            <div>
              <LabelWithTip tip="Last day and time of service, or Ongoing if there is no end date yet.">
                Service end date/time
              </LabelWithTip>
              <DateTimeInput
               
                value={form.serviceOngoing ? '' : form.serviceEndDate}
                disabled={form.serviceOngoing}
                onChange={(e) => set('serviceEndDate')(e.target.value)}
              />
              <label className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={form.serviceOngoing}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      serviceOngoing: e.target.checked,
                      serviceEndDate: e.target.checked ? '' : prev.serviceEndDate,
                    }))
                  }
                  className="h-4 w-4 rounded border-input"
                />
                Ongoing
              </label>
            </div>
            <div>
              <LabelWithTip tip="Only when verified.">Date of death</LabelWithTip>
              <DateInput
               
                value={form.dateOfDeath}
                onChange={(e) => set('dateOfDeath')(e.target.value)}
              />
            </div>

            <EmployeeSearch
              label="Key worker"
              search={kwSearch}
              setSearch={setKwSearch}
              selectedId={form.keyWorkerId}
              selectedLabel={keyWorkerLabel}
              hits={kwHits}
              onPick={(r) => {
                const name = employeeDisplayName(r)
                setForm((p) => ({ ...p, keyWorkerId: r.id }))
                setKeyWorkerLabel(name)
                setKwSearch(name)
              }}
              onClear={() => {
                setForm((p) => ({ ...p, keyWorkerId: '' }))
                setKeyWorkerLabel('')
              }}
            />
            <EmployeeSearch
              label="Named nurse"
              search={nnSearch}
              setSearch={setNnSearch}
              selectedId={form.namedNurseId}
              selectedLabel={namedNurseLabel}
              hits={nnHits}
              onPick={(r) => {
                const name = employeeDisplayName(r)
                setForm((p) => ({ ...p, namedNurseId: r.id }))
                setNamedNurseLabel(name)
                setNnSearch(name)
              }}
              onClear={() => {
                setForm((p) => ({ ...p, namedNurseId: '' }))
                setNamedNurseLabel('')
              }}
            />
            <div />

            <div>
              <LabelWithTip tip="Category or package of care.">Category of care</LabelWithTip>
              {lookups ? mapSelect('careTypeId', 'Please select a Category of Care', lookups.careTypes) : <Input disabled />}
            </div>
            <div>
              <LabelWithTip tip="Standard or Complex care. Complex applies the Complex-care charge card (SERVICE_TYPE) when no more specific card is set.">
                Care level
              </LabelWithTip>
              {mapSelect('careLevel', 'Select care level', CARE_LEVEL_OPTIONS)}
            </div>

            <div className="md:col-span-3">
              <LabelWithTip tip="Notes about change preferences for this person.">
                Change preference
              </LabelWithTip>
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

            <div>
              <LabelWithTip>Order number</LabelWithTip>
              <Input value={form.orderNumber} onChange={(e) => set('orderNumber')(e.target.value)} />
            </div>
            <div>
              <LabelWithTip tip="Adult social care / local-system AS reference.">AS number</LabelWithTip>
              <Input value={form.asNumber} onChange={(e) => set('asNumber')(e.target.value)} />
            </div>
            <div>
              <LabelWithTip tip="Risk band from your list.">Risk level</LabelWithTip>
              {lookups ? mapSelect('riskLevelId', 'Select risk level', lookups.riskLevels) : <Input disabled />}
            </div>

            <div>
              <LabelWithTip>Scan type</LabelWithTip>
              <StringSelect
                value={form.scanType}
                onChange={set('scanType')}
                options={SCAN_TYPE_OPTIONS}
                placeholder="None"
              />
            </div>
            <div>
              <LabelWithTip tip="Scan code value when Scan type is set.">Scan code</LabelWithTip>
              <Input
                value={form.scanCode}
                onChange={(e) => set('scanCode')(e.target.value)}
                disabled={form.scanType === 'None' || !form.scanType}
                className={cn(
                  (form.scanType === 'None' || !form.scanType) && 'bg-muted',
                )}
              />
            </div>
            <div />

            <div>
              <LabelWithTip>Case number</LabelWithTip>
              <Input value={form.caseNumber} onChange={(e) => set('caseNumber')(e.target.value)} />
            </div>
            <div>
              <LabelWithTip>SPROC number</LabelWithTip>
              <Input value={form.sprocNumber} onChange={(e) => set('sprocNumber')(e.target.value)} />
            </div>
            <div>
              <LabelWithTip>LAS number</LabelWithTip>
              <Input value={form.lasNumber} onChange={(e) => set('lasNumber')(e.target.value)} />
            </div>

            <div>
              <LabelWithTip>NHS references</LabelWithTip>
              <Input
                value={form.nhsReferences}
                onChange={(e) => set('nhsReferences')(e.target.value)}
              />
            </div>
            <div>
              <LabelWithTip tip="Disability / long-term condition for adjustments.">Disability</LabelWithTip>
              <Input value={form.disability} onChange={(e) => set('disability')(e.target.value)} />
            </div>
            <div>
              <LabelWithTip tip="Preferred language.">Language</LabelWithTip>
              <Select
                value={form.language || '__none__'}
                onValueChange={(v) => set('language')(v === '__none__' ? '' : v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select language" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— None —</SelectItem>
                  {languageRows.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-3">
              <LabelWithTip tip="Internal notes.">Notes</LabelWithTip>
              <textarea
                rows={3}
                className={cn(
                  'w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm',
                  'placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                )}
                value={form.notes}
                onChange={(e) => set('notes')(e.target.value)}
              />
            </div>
          </div>
        </Section>

        <Section>
          <SHead>Referral information</SHead>
          <p className="-mt-2 mb-4 text-xs text-muted-foreground">
            Who referred this person, when and how it reached you. Optional — more detail, follow-ups and private
            quotations are on the service user&apos;s Referral &amp; Quotes tab after saving.
          </p>
          <ReferralFormFields value={referralForm} onChange={setReferralForm} compact currentUserName={currentUserName} />
        </Section>

        {canAddFundingRates ? (
          <Section>
            <SHead>Funding &amp; charge rates</SHead>
            <p className="-mt-2 mb-4 text-xs text-muted-foreground">
              Optional. Record the funder and the per-hour / visit rates they pay for this person. Saved as a
              charge card linked to a new funding line — manage or extend it later on the Funding tab.
            </p>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              onClick={() => setShowFundingRates((o) => !o)}
              data-testid="add-funding-rates-toggle"
            >
              {showFundingRates ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              {showFundingRates ? 'Hide funder charge rates' : 'Add funder charge rates'}
            </button>
            {showFundingRates ? (
              <div className="mt-4">
                <AddServiceUserFundingSection
                  value={fundingRates}
                  onChange={setFundingRates}
                  funders={funders}
                  loading={fundersQuery.isLoading}
                  suName={`${form.firstName} ${form.lastName}`}
                />
              </div>
            ) : null}
          </Section>
        ) : null}

        <Section>
          <ServiceUserCarerPreferencesSection
            value={carerPreferences}
            onChange={setCarerPreferences}
          />
        </Section>

        <div className="flex justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            className="px-8"
            onClick={() => void navigate({ to: '/service-users/all' })}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="px-8"
            data-testid="service-user-save"
            disabled={submitting || !apiConfigured}
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              'Create service user'
            )}
          </Button>
        </div>
      </form>
    </TooltipProvider>
  )
}
