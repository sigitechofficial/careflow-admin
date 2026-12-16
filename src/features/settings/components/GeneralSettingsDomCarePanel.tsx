import * as React from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { ApiError } from '@/shared/api/api-client'
import {
  type DomJobCancellationRule,
  type DomLateVisitZoneAlert,
  type MultiCarerFunderChargeMode,
  type OrganisationGeneralSettings,
  type RotaHorizonMode,
  type MarDoseWindowMode,
  type MarAllergyConflictMode,
} from '@/features/settings/types'
import { type EmployeeListRow } from '@/features/employees/types'
import { useAllEmployees } from '@/features/employees/hooks/useEmployeeTabs'
import {
  useGeneralSettings,
  useUpdateGeneralSettings,
} from '@/features/settings/hooks/useGeneralSettings'
import { useScheduleAreas } from '@/features/scheduling/hooks/useScheduling'
import type { ScheduleAreaRow } from '@/features/scheduling/types/scheduling.types'
import { toastApiError, toastError, toastSuccess } from '@/shared/lib/toast'
import { createClientUuid } from '@/shared/lib/create-client-uuid'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { MultiSelect, type MultiSelectOption } from '@/shared/ui/multi-select'
import { RadioGroup, RadioGroupItem } from '@/shared/ui/toggle-controls'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import {
  DEFAULT_DOM_JOB_CANCELLATION_RULES,
  mergeDomLateVisitZoneAlerts,
} from '@/features/settings/dom-care/dom-care-settings-defaults'
import {
  GeneralSettingsCard,
  SettingsHint,
  SettingsNoYesToggle,
  SettingsRow,
  ComingSoonSection,
} from '@/features/settings/components/GeneralSettingsCard'
import { useAuthStore } from '@/features/auth/store'
import { RotaBoardRolesSetting } from '@/features/settings/components/RotaBoardRolesSetting'
import type { CarerPickerOrder } from '@/features/settings/api/general-settings-api'

const TOOLTIPS = {
  defaultVisitMinutes:
    'How long a new visit on a visit plan is when it is added (it starts at the time band\'s start). Staff can change it on the visit.',
  globalTolerance:
    'Tolerance in minutes applied when determining if a visit is late or outside the allowed window.',
  showAllZones:
    'On: lists of carers for a visit also show carers who work in other branches, marked “Works in another branch”, to everyone who can choose carers. Off: only carers from the person’s own branches.',
  carerPickerOrder:
    'Preferred carers always come first, then the best match for the visit. This sets the order of carers who match equally well. “Most visits to the person” counts the last 90 days; “Nearest home” is the straight-line distance, with carers whose address has no map location last.',
  futureVisits:
    'How many days after today carers can see their visits on the Care app schedule. Set it only if your later rota is often changed.',
  zoneAlerts:
    'The office team for the visit’s branch is always alerted. Turn this on to also alert the people you choose for each branch, by notification or by email (when Email is on above). They need an office login.',
  emailTomorrow:
    'At 18:00 each day, emails every carer who has visits tomorrow the times and the person’s first name and initial. Addresses and notes stay in the Care app.',
  downloadAllSu: 'Allow the mobile app to download all service user records for offline use.',
  showBlockedCarersInSchedule:
    'When enabled, carers blocked by a service user still appear in schedule carer lists (marked as blocked and not assignable). When disabled, blocked carers are hidden from schedule pickers.',
  checkInNfc: 'Shows NFC on the carer clock-in sheet. Tag scanning is not shipped yet.',
  checkInQr: 'Shows QR on the carer clock-in sheet. Camera scanning is not shipped yet.',
  lateVisitRequired: 'Enable alerts when a carer is late checking in to a scheduled visit.',
  lateVisitMinutes: 'Number of minutes after the scheduled start time before a late visit alert is raised.',
  lateVisitNotification: 'Send late visit alerts as in-app notifications to selected staff per zone.',
  autoExtendRota:
    'Each day at the configured hour, generate rota for the day that keeps the rolling horizon full for all ready active visit plans.',
  rotaHorizonDays:
    'How many days ahead rota is maintained. For example, 30 means today plus the next 30 days are always scheduled.',
  rotaHorizonMode:
    'Fixed days uses the horizon below. Calendar month generates through the end of the month when To date is left blank.',
  autoExtendRotaRunHour: 'Hour (UK time) when the daily rolling rota extension runs. Default is 12 (noon).',
  maxBackfillDays:
    'Most days back a manager may create visits for with Backfill past visits (visit plan and Bulk generate rota). 0 turns backfill off. The rolling rota never backfills.',
  rotaReset:
    "Lets people with the rota reset permission use \"Reset this person's rota\" on a person's Visit plan page. It removes only future visits nobody has worked and draft or unstarted plans, needs a reason, and is audited. While this is off, a manager with the rota reset override permission can still reset by giving an override reason (audited as a reset by override). Only people who can edit General settings can change this.",
  rotaResetNoticeHours:
    'A rota reset always keeps visits starting within this many hours from now, so carers on their way are not affected. Past, started, worked, priced and invoiced visits are always kept whatever this is.',
  visitReset:
    'Lets managers with the visit reset permission use "Reset to planned" on one visit, for example when a carer clocked into the wrong visit. Nothing is deleted: the earlier delivery is kept in the visit history, marked superseded, and the visit can be delivered again. Needs a reason and is audited. While this is off, a manager with the visit reset override permission can still reset by giving an override reason. Visits whose pay or charge is in a run, paid or invoiced can never be reset. Only people who can edit General settings can change this.',
  marRequireCheckIn:
    'A carer must clock in to the visit before recording a dose, so the MAR shows doses given at the person’s side. Office staff can still record a dose on a carer’s behalf from the MAR with a reason.',
  marDoseWindow:
    'What happens when a scheduled dose is recorded as given outside its window. Ask for a reason (recommended): the carer must say why and the office is alerted. Block: the carer cannot record it and the office records it with a reason. Off: no check. A time-critical medicine always uses its own tolerance from the medicine record.',
  marPrnLimitsRequired:
    'A PRN (as-needed) medicine cannot be saved without the limits from its prescription: when to give it, the minimum gap between doses, the maximum at one time and the maximum in 24 hours. The carer app uses them to warn before an overdose.',
  marStatusChangeDetailsRequired:
    'Pausing, stopping, cancelling or restarting a medicine asks for the reason, who authorised it (GP, pharmacist, hospital…) and when it took effect. Each change is kept in the medicine’s history. "Entered in error" and "the person declined" need no prescriber.',
  marUncoveredDoseMode:
    'What happens when a regular medicine has a dose time that no visit covers, so no carer would see it. Ask how it will be given (recommended): the medicine is saved only when the user says family or the person gives it, or that a visit will be added, with a note. Warn only: it is saved anyway. Either way the MAR shows those doses as "No visit" rather than due.',
  marAllergyConflictMode:
    'What happens when a medicine is added that matches a recorded allergy, by name or by drug class (for example Amoxicillin for a penicillin allergy). Block (recommended): it cannot be saved unless a manager with the allergy override permission gives a reason, which is audited. Warn: it is saved with a warning on the record and on the carer app.',
  marDoseWindowMinutes:
    'How far either side of the due time a dose that is not time-critical may be given before it counts as early or late. The medication dashboard and the Late doses page use it too, even when the check is off.',
  visitResetWindowHours:
    'A visit that was planned to start more than this many hours ago needs the manager override (with a reason) to be reset. An open SOS or welfare alert on the visit needs the override too.',
  multiCarerFunderCharge:
    'Controls how double-up / multi-carer visits are charged to the service-user funder. Carer pay is always calculated per carer.',
} as const

type DomCareDraft = {
  multiCarerFunderChargeMode: MultiCarerFunderChargeMode
  domJobCancellationRules: DomJobCancellationRule[]
  domGlobalToleranceMinutes: number
  domDefaultVisitMinutes: number
  domGeofenceDistanceMeters: number
  domWorkPatternCycles: number
  domShowAllEmployeesAcrossZones: boolean
  carerPickerOrder: CarerPickerOrder
  domLateVisitZoneAlertsEnabled: boolean
  domEmailTomorrowsSchedule: boolean
  domAppShowHoursBefore: number
  domRestrictJobOutsideGeofence: boolean
  domCheckInGpsEnabled: boolean
  domCheckInManualEnabled: boolean
  domCheckInNfcEnabled: boolean
  domCheckInQrEnabled: boolean
  domGeofenceToleranceMeters: number
  domDownloadAllServiceUsers: boolean
  domFutureVisitsDays: number
  domAutoExtendRotaEnabled: boolean
  domCancellationHospitalExemption: boolean
  domRotaHorizonDays: number
  domRotaHorizonMode: RotaHorizonMode
  domAutoExtendRotaRunHour: number
  domMaxBackfillDays: number
  domRotaResetEnabled: boolean
  domRotaResetNoticeHours: number
  domVisitResetEnabled: boolean
  domVisitResetWindowHours: number
  marRequireCheckIn: boolean
  marDoseWindowMode: MarDoseWindowMode
  marDoseWindowMinutes: number
  marPrnLimitsRequired: boolean
  marAllergyConflictMode: MarAllergyConflictMode
  marUncoveredDoseMode: 'BLOCK' | 'WARN'
  marStatusChangeDetailsRequired: boolean
  domShowWeeklyHours: boolean
  domShowServiceUserName: boolean
  domShowBlockedCarersInSchedule: boolean
  domLateVisitAlertRequired: boolean
  domLateVisitAlertMinutes: number
  domLateVisitAlertEmail: boolean
  domLateVisitAlertText: boolean
  domLateVisitAlertNotification: boolean
  domLateVisitZoneAlerts: DomLateVisitZoneAlert[]
}

const DEFAULTS: DomCareDraft = {
  multiCarerFunderChargeMode: 'COMBINED',
  domJobCancellationRules: DEFAULT_DOM_JOB_CANCELLATION_RULES,
  domGlobalToleranceMinutes: 30,
  domDefaultVisitMinutes: 60,
  domGeofenceDistanceMeters: 100,
  domWorkPatternCycles: 2,
  domShowAllEmployeesAcrossZones: false,
  carerPickerOrder: 'NAME',
  domLateVisitZoneAlertsEnabled: false,
  domEmailTomorrowsSchedule: false,
  domAppShowHoursBefore: 48,
  domRestrictJobOutsideGeofence: true,
  domCheckInGpsEnabled: true,
  domCheckInManualEnabled: false,
  domCheckInNfcEnabled: false,
  domCheckInQrEnabled: false,
  domGeofenceToleranceMeters: 150,
  domDownloadAllServiceUsers: false,
  domFutureVisitsDays: 0,
  domAutoExtendRotaEnabled: true,
  domCancellationHospitalExemption: true,
  domRotaHorizonDays: 28,
  domRotaHorizonMode: 'FIXED_DAYS',
  domAutoExtendRotaRunHour: 12,
  domMaxBackfillDays: 14,
  domRotaResetEnabled: false,
  domRotaResetNoticeHours: 24,
  domVisitResetEnabled: true,
  domVisitResetWindowHours: 72,
  marRequireCheckIn: true,
  marDoseWindowMode: 'REASON',
  marDoseWindowMinutes: 60,
  marPrnLimitsRequired: true,
  marAllergyConflictMode: 'BLOCK',
  marUncoveredDoseMode: 'BLOCK',
  marStatusChangeDetailsRequired: true,
  domShowWeeklyHours: true,
  domShowServiceUserName: true,
  domShowBlockedCarersInSchedule: false,
  domLateVisitAlertRequired: true,
  domLateVisitAlertMinutes: 20,
  domLateVisitAlertEmail: true,
  domLateVisitAlertText: false,
  domLateVisitAlertNotification: true,
  domLateVisitZoneAlerts: [],
}

function employeeLabel(row: EmployeeListRow): string {
  const name =
    row.fullName?.trim() ||
    [row.firstName, row.lastName].filter(Boolean).join(' ').trim()
  return name || 'Unnamed employee'
}

function toDraft(s: OrganisationGeneralSettings, scheduleAreas: ScheduleAreaRow[]): DomCareDraft {
  return {
    multiCarerFunderChargeMode: s.multiCarerFunderChargeMode ?? 'COMBINED',
    domJobCancellationRules:
      s.domJobCancellationRules.length > 0 ? s.domJobCancellationRules : DEFAULT_DOM_JOB_CANCELLATION_RULES,
    domGlobalToleranceMinutes: s.domGlobalToleranceMinutes,
    domDefaultVisitMinutes: s.domDefaultVisitMinutes ?? 60,
    domGeofenceDistanceMeters: s.domGeofenceDistanceMeters,
    domWorkPatternCycles: s.domWorkPatternCycles,
    domShowAllEmployeesAcrossZones: s.domShowAllEmployeesAcrossZones,
    carerPickerOrder: s.carerPickerOrder ?? 'NAME',
    domLateVisitZoneAlertsEnabled: s.domLateVisitZoneAlertsEnabled ?? false,
    domEmailTomorrowsSchedule: s.domEmailTomorrowsSchedule,
    domAppShowHoursBefore: s.domAppShowHoursBefore,
    domRestrictJobOutsideGeofence: s.domRestrictJobOutsideGeofence,
    domCheckInGpsEnabled: s.domCheckInGpsEnabled ?? true,
    domCheckInManualEnabled: s.domCheckInManualEnabled ?? false,
    domCheckInNfcEnabled: s.domCheckInNfcEnabled ?? false,
    domCheckInQrEnabled: s.domCheckInQrEnabled ?? false,
    domGeofenceToleranceMeters: s.domGeofenceToleranceMeters,
    domDownloadAllServiceUsers: s.domDownloadAllServiceUsers,
    domFutureVisitsDays: s.domFutureVisitsDays,
    domAutoExtendRotaEnabled: s.domAutoExtendRotaEnabled ?? true,
    domCancellationHospitalExemption: s.domCancellationHospitalExemption ?? true,
    domRotaHorizonDays: s.domRotaHorizonDays ?? 28,
    domRotaHorizonMode: s.domRotaHorizonMode ?? 'FIXED_DAYS',
    domAutoExtendRotaRunHour: s.domAutoExtendRotaRunHour ?? 12,
    domMaxBackfillDays: s.domMaxBackfillDays ?? 14,
    domRotaResetEnabled: s.domRotaResetEnabled ?? false,
    domRotaResetNoticeHours: s.domRotaResetNoticeHours ?? 24,
    domVisitResetEnabled: s.domVisitResetEnabled ?? true,
    domVisitResetWindowHours: s.domVisitResetWindowHours ?? 72,
    marRequireCheckIn: s.marRequireCheckIn ?? true,
    marDoseWindowMode: s.marDoseWindowMode ?? 'REASON',
    marDoseWindowMinutes: s.marDoseWindowMinutes ?? 60,
    marPrnLimitsRequired: s.marPrnLimitsRequired ?? true,
    marAllergyConflictMode: s.marAllergyConflictMode ?? 'BLOCK',
    marUncoveredDoseMode: s.marUncoveredDoseMode ?? 'BLOCK',
    marStatusChangeDetailsRequired: s.marStatusChangeDetailsRequired ?? true,
    domShowWeeklyHours: s.domShowWeeklyHours,
    domShowServiceUserName: s.domShowServiceUserName,
    domShowBlockedCarersInSchedule: s.domShowBlockedCarersInSchedule ?? false,
    domLateVisitAlertRequired: s.domLateVisitAlertRequired,
    domLateVisitAlertMinutes: s.domLateVisitAlertMinutes,
    domLateVisitAlertEmail: s.domLateVisitAlertEmail,
    domLateVisitAlertText: s.domLateVisitAlertText,
    domLateVisitAlertNotification: s.domLateVisitAlertNotification,
    domLateVisitZoneAlerts: mergeDomLateVisitZoneAlerts(s.domLateVisitZoneAlerts, scheduleAreas),
  }
}

function clampPercent(n: number) {
  return Math.min(100, Math.max(0, Number.isFinite(n) ? Math.round(n) : 0))
}

function clampInt(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Number.isFinite(n) ? Math.round(n) : min))
}

function newCancellationRule(): DomJobCancellationRule {
  return {
    id: createClientUuid(),
    hoursFrom: 0,
    hoursTo: 0,
    chargeServiceUserPercent: 0,
    payEmployeePercent: 0,
  }
}

function ZoneAlertBlock({
  zone,
  employeeOptions,
  disabled,
  onChange,
}: {
  zone: DomLateVisitZoneAlert
  employeeOptions: MultiSelectOption[]
  disabled: boolean
  onChange: (patch: Partial<DomLateVisitZoneAlert>) => void
}) {
  return (
    <div className="space-y-3 rounded-lg border border-border/80 bg-muted/10 p-4">
      <p className="text-sm font-semibold text-foreground">{zone.label} :</p>
      <div className="space-y-1.5">
        <p className="text-sm text-muted-foreground">Alert By Email</p>
        <MultiSelect
          options={employeeOptions}
          value={zone.emailEmployeeIds}
          onChange={ids => onChange({ emailEmployeeIds: ids })}
          placeholder="Select Employee"
          disabled={disabled}
        />
      </div>
      <div className="space-y-1.5">
        <p className="text-sm text-muted-foreground">Alert By Notification</p>
        <MultiSelect
          options={employeeOptions}
          value={zone.notificationEmployeeIds}
          onChange={ids => onChange({ notificationEmployeeIds: ids })}
          placeholder="Select Employee"
          disabled={disabled}
        />
      </div>
    </div>
  )
}

export function GeneralSettingsDomCarePanel() {
  const canUpdate = useAuthStore(s => s.can('lookups.manage'))
  // RP-90: the rota reset gate is a safety control; only General settings editors may change it (the API enforces this too).
  const canEditRotaReset = useAuthStore(s => s.can('settings.general.update'))
  const settingsQuery = useGeneralSettings()
  const areasQuery = useScheduleAreas()
  const employeesQuery = useAllEmployees()
  const updateMutation = useUpdateGeneralSettings()
  const [saved, setSaved] = React.useState<DomCareDraft | null>(null)
  const [draft, setDraft] = React.useState<DomCareDraft>(DEFAULTS)
  const [employeeOptions, setEmployeeOptions] = React.useState<MultiSelectOption[]>([])
  const loading = settingsQuery.isLoading || areasQuery.isLoading || employeesQuery.isLoading
  const saving = updateMutation.isPending
  const error =
    settingsQuery.error instanceof ApiError
      ? settingsQuery.error.message
      : settingsQuery.error
        ? 'Could not load dom care settings.'
        : null

  const apply = React.useCallback(
    (s: OrganisationGeneralSettings, scheduleAreas: ScheduleAreaRow[]) => {
      const d = toDraft(s, scheduleAreas)
      setSaved(d)
      setDraft(d)
    },
    [],
  )

  React.useEffect(() => {
    if (settingsQuery.data) {
      apply(settingsQuery.data, areasQuery.data ?? [])
    }
  }, [settingsQuery.data, apply])

  React.useEffect(() => {
    if (!settingsQuery.data || areasQuery.data === undefined) return
    setDraft((d) => ({
      ...d,
      domLateVisitZoneAlerts: mergeDomLateVisitZoneAlerts(settingsQuery.data!.domLateVisitZoneAlerts, areasQuery.data),
    }))
    setSaved((s) =>
      s
        ? {
            ...s,
            domLateVisitZoneAlerts: mergeDomLateVisitZoneAlerts(
              settingsQuery.data!.domLateVisitZoneAlerts,
              areasQuery.data,
            ),
          }
        : s,
    )
  }, [areasQuery.data, settingsQuery.data])

  React.useEffect(() => {
    if (employeesQuery.data) {
      setEmployeeOptions(
        employeesQuery.data.map(e => ({ value: e.id, label: employeeLabel(e) })),
      )
    }
  }, [employeesQuery.data])

  function updateZone(zoneKey: string, patch: Partial<DomLateVisitZoneAlert>) {
    setDraft(d => ({
      ...d,
      domLateVisitZoneAlerts: d.domLateVisitZoneAlerts.map(z =>
        z.zoneKey === zoneKey ? { ...z, ...patch } : z,
      ),
    }))
  }

  function updateRule(id: string, patch: Partial<DomJobCancellationRule>) {
    setDraft(d => ({
      ...d,
      domJobCancellationRules: d.domJobCancellationRules.map(r =>
        r.id === id ? { ...r, ...patch } : r,
      ),
    }))
  }

  function removeRule(id: string) {
    setDraft(d => ({
      ...d,
      domJobCancellationRules: d.domJobCancellationRules.filter(r => r.id !== id),
    }))
  }

  function addRule() {
    setDraft(d => ({
      ...d,
      domJobCancellationRules: [...d.domJobCancellationRules, newCancellationRule()],
    }))
  }

  async function onSave() {
    if (!canUpdate) return
    if (
      !draft.domCheckInGpsEnabled &&
      !draft.domCheckInManualEnabled &&
      !draft.domCheckInNfcEnabled &&
      !draft.domCheckInQrEnabled
    ) {
      toastError('Leave at least one check-in method on')
      return
    }
    try {
      const updated = await updateMutation.mutateAsync({
        ...draft,
        domShowBlockedCarersInSchedule: draft.domShowBlockedCarersInSchedule,
        domGlobalToleranceMinutes: clampInt(draft.domGlobalToleranceMinutes, 0, 1440),
        domDefaultVisitMinutes: clampInt(draft.domDefaultVisitMinutes, 5, 720),
        domGeofenceDistanceMeters: clampInt(draft.domGeofenceDistanceMeters, 0, 50000),
        domWorkPatternCycles: clampInt(draft.domWorkPatternCycles, 1, 52),
        domAppShowHoursBefore: clampInt(draft.domAppShowHoursBefore, 0, 168),
        domGeofenceToleranceMeters: clampInt(draft.domGeofenceToleranceMeters, 0, 50000),
        domFutureVisitsDays: clampInt(draft.domFutureVisitsDays, 0, 365),
        domRotaHorizonDays: clampInt(draft.domRotaHorizonDays, 1, 90),
        domAutoExtendRotaRunHour: clampInt(draft.domAutoExtendRotaRunHour, 0, 23),
        domMaxBackfillDays: clampInt(draft.domMaxBackfillDays, 0, 31),
        domRotaResetNoticeHours: clampInt(draft.domRotaResetNoticeHours, 0, 168),
        domVisitResetWindowHours: clampInt(draft.domVisitResetWindowHours, 1, 720),
        marDoseWindowMinutes: clampInt(draft.marDoseWindowMinutes, 5, 720),
        domLateVisitAlertMinutes: clampInt(draft.domLateVisitAlertMinutes, 1, 240),
        domJobCancellationRules: draft.domJobCancellationRules.map(r => ({
          ...r,
          chargeServiceUserPercent: clampPercent(r.chargeServiceUserPercent),
          payEmployeePercent: clampPercent(r.payEmployeePercent),
        })),
      })
      const scheduleAreas = areasQuery.data ?? []
      apply(updated, scheduleAreas)
      toastSuccess('Saved', 'Dom care settings updated.')
    } catch (e) {
      toastApiError(e, 'Save failed')
    }
  }

  function onReset() {
    if (saved) setDraft({ ...saved })
    else setDraft(DEFAULTS)
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6" data-testid="general-settings-dom-care-panel">
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <GeneralSettingsCard title="Multi-carer funder charging">
        <div className="space-y-3">
          <SettingsHint text={TOOLTIPS.multiCarerFunderCharge} />
          <RadioGroup
            value={draft.multiCarerFunderChargeMode}
            onValueChange={v =>
              setDraft(d => ({
                ...d,
                multiCarerFunderChargeMode: v as MultiCarerFunderChargeMode,
              }))
            }
            disabled={!canUpdate}
            className="space-y-3"
            data-testid="multi-carer-funder-charge-mode"
          >
            <label className="flex cursor-pointer items-start gap-2">
              <RadioGroupItem value="COMBINED" className="mt-0.5" />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium text-foreground">
                  Combined visit pay
                </span>
                <span className="block text-xs text-muted-foreground">
                  Charge the funder for each carer’s hours (e.g. 2h + 2h = 4h). Default.
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2">
              <RadioGroupItem value="FIXED" className="mt-0.5" />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium text-foreground">Fixed visit pay</span>
                <span className="block text-xs text-muted-foreground">
                  Charge the funder once for the visit window (e.g. 07:00–10:00 = 3h), even when
                  carers overlap.
                </span>
              </span>
            </label>
          </RadioGroup>
        </div>
      </GeneralSettingsCard>

      <GeneralSettingsCard title="Job Cancellation">
        <div className="space-y-4">
          {draft.domJobCancellationRules.map((rule, index) => (
            <div
              key={rule.id}
              className="flex flex-wrap items-center gap-2 text-sm text-foreground"
            >
              <span>If cancelled between</span>
              <Input
                type="number"
                min={0}
                className="h-9 w-16 text-center tabular-nums"
                value={rule.hoursFrom}
                disabled={!canUpdate}
                onChange={e =>
                  updateRule(rule.id, {
                    hoursFrom: Number.parseInt(e.target.value, 10) || 0,
                  })
                }
              />
              <span>and</span>
              <Input
                type="number"
                min={0}
                className="h-9 w-16 text-center tabular-nums"
                value={rule.hoursTo}
                disabled={!canUpdate}
                onChange={e =>
                  updateRule(rule.id, { hoursTo: Number.parseInt(e.target.value, 10) || 0 })
                }
              />
              <span>Hours</span>
              <span className="hidden sm:inline text-muted-foreground">|</span>
              <span>Charge Service User</span>
              <Input
                type="number"
                min={0}
                max={100}
                className="h-9 w-16 text-center tabular-nums"
                value={rule.chargeServiceUserPercent}
                disabled={!canUpdate}
                onChange={e =>
                  updateRule(rule.id, {
                    chargeServiceUserPercent: Number.parseInt(e.target.value, 10) || 0,
                  })
                }
              />
              <span>% percent of fee*</span>
              <span>Pay Employee</span>
              <Input
                type="number"
                min={0}
                max={100}
                className="h-9 w-16 text-center tabular-nums"
                value={rule.payEmployeePercent}
                disabled={!canUpdate}
                onChange={e =>
                  updateRule(rule.id, {
                    payEmployeePercent: Number.parseInt(e.target.value, 10) || 0,
                  })
                }
              />
              <span>% percent</span>
              {index > 0 && canUpdate ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 text-destructive"
                  aria-label="Remove cancellation rule"
                  onClick={() => removeRule(rule.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              ) : null}
            </div>
          ))}
          {canUpdate ? (
            <Button type="button" variant="outline" size="sm" className="gap-1" onClick={addRule}>
              <Plus className="h-4 w-4" />
              Add rule
            </Button>
          ) : null}
          <p className="text-xs text-muted-foreground">
            Used when a visit is cancelled from the rota or from the visit plan. Visits cancelled with a Charge
            decision are not added to the service user's timebank.
          </p>
        </div>
        <SettingsRow
          label="No charge for hospital admission"
          hint="When a visit is cancelled because the service user was admitted to hospital, the cancellation policy suggests no charge, whatever the notice."
        >
          <SettingsNoYesToggle
            value={draft.domCancellationHospitalExemption}
            onChange={v => setDraft(d => ({ ...d, domCancellationHospitalExemption: v }))}
            disabled={!canUpdate}
          />
        </SettingsRow>
      </GeneralSettingsCard>

      <GeneralSettingsCard title="Automatic rota extension">
        <SettingsRow label="Extend rota automatically" hint={TOOLTIPS.autoExtendRota}>
          <SettingsNoYesToggle
            value={draft.domAutoExtendRotaEnabled}
            onChange={v => setDraft(d => ({ ...d, domAutoExtendRotaEnabled: v }))}
            disabled={!canUpdate}
          />
        </SettingsRow>
        <SettingsRow label="Default horizon mode" hint={TOOLTIPS.rotaHorizonMode}>
          <Select
            value={draft.domRotaHorizonMode}
            onValueChange={v =>
              setDraft(d => ({ ...d, domRotaHorizonMode: v as RotaHorizonMode }))
            }
            disabled={!canUpdate}
          >
            <SelectTrigger className="w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="FIXED_DAYS">Fixed days ahead</SelectItem>
              <SelectItem value="CALENDAR_MONTH">Through calendar month</SelectItem>
            </SelectContent>
          </Select>
        </SettingsRow>
        {draft.domRotaHorizonMode === 'CALENDAR_MONTH' ? (
          <p className="text-sm text-muted-foreground">
            When To date is left blank on generate rota, visits are created through the end of the
            selected month.
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
          <span>Maintain rolling rota</span>
          <Input
            type="number"
            min={1}
            max={90}
            className="h-9 w-16 text-center tabular-nums"
            value={draft.domRotaHorizonDays}
            disabled={!canUpdate}
            onChange={e =>
              setDraft(d => ({
                ...d,
                domRotaHorizonDays: Number.parseInt(e.target.value, 10) || 1,
              }))
            }
          />
          <span>days ahead</span>
          <SettingsHint text={TOOLTIPS.rotaHorizonDays} />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
          <span>Run daily extension at</span>
          <Input
            type="number"
            min={0}
            max={23}
            className="h-9 w-16 text-center tabular-nums"
            value={draft.domAutoExtendRotaRunHour}
            disabled={!canUpdate || !draft.domAutoExtendRotaEnabled}
            onChange={e =>
              setDraft(d => ({
                ...d,
                domAutoExtendRotaRunHour: Number.parseInt(e.target.value, 10) || 0,
              }))
            }
          />
          <span>:00 UK time</span>
          <SettingsHint text={TOOLTIPS.autoExtendRotaRunHour} />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
          <span>Allow backfill of past visits up to</span>
          <Input
            type="number"
            min={0}
            max={31}
            className="h-9 w-16 text-center tabular-nums"
            value={draft.domMaxBackfillDays}
            disabled={!canUpdate}
            onChange={e =>
              setDraft(d => ({
                ...d,
                domMaxBackfillDays: Number.parseInt(e.target.value, 10) || 0,
              }))
            }
          />
          <span>days back</span>
          <SettingsHint text={TOOLTIPS.maxBackfillDays} />
        </div>
        <div className="space-y-2 border-t border-border pt-3" data-testid="dom-care-rota-reset-settings">
          <SettingsRow label="Allow rota reset" hint={TOOLTIPS.rotaReset}>
            <SettingsNoYesToggle
              value={draft.domRotaResetEnabled}
              onChange={v => setDraft(d => ({ ...d, domRotaResetEnabled: v }))}
              disabled={!canUpdate || !canEditRotaReset}
            />
          </SettingsRow>
          <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
            <span>A reset always keeps visits starting within</span>
            <Input
              type="number"
              min={0}
              max={168}
              aria-label="Rota reset notice hours"
              className="h-9 w-16 text-center tabular-nums"
              value={draft.domRotaResetNoticeHours}
              disabled={!canUpdate || !canEditRotaReset}
              onChange={e =>
                setDraft(d => ({
                  ...d,
                  domRotaResetNoticeHours: Number.parseInt(e.target.value, 10) || 0,
                }))
              }
            />
            <span>hours from now</span>
            <SettingsHint text={TOOLTIPS.rotaResetNoticeHours} />
          </div>
          {canUpdate && !canEditRotaReset ? (
            <p className="text-xs text-muted-foreground">Only people who can edit General settings can change rota reset.</p>
          ) : null}
        </div>
        <div className="space-y-2 border-t border-border pt-3" data-testid="dom-care-visit-reset-settings">
          <SettingsRow label="Allow visit reset (Reset to planned)" hint={TOOLTIPS.visitReset}>
            <SettingsNoYesToggle
              value={draft.domVisitResetEnabled}
              onChange={v => setDraft(d => ({ ...d, domVisitResetEnabled: v }))}
              disabled={!canUpdate || !canEditRotaReset}
            />
          </SettingsRow>
          <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
            <span>Visits planned to start more than</span>
            <Input
              type="number"
              min={1}
              max={720}
              aria-label="Visit reset window hours"
              className="h-9 w-16 text-center tabular-nums"
              value={draft.domVisitResetWindowHours}
              disabled={!canUpdate || !canEditRotaReset}
              onChange={e =>
                setDraft(d => ({
                  ...d,
                  domVisitResetWindowHours: Number.parseInt(e.target.value, 10) || 0,
                }))
              }
            />
            <span>hours ago need the manager override</span>
            <SettingsHint text={TOOLTIPS.visitResetWindowHours} />
          </div>
          {canUpdate && !canEditRotaReset ? (
            <p className="text-xs text-muted-foreground">Only people who can edit General settings can change visit reset.</p>
          ) : null}
        </div>
        <div className="space-y-2 border-t border-border pt-3" data-testid="dom-care-mar-recording-settings">
          <p className="text-sm font-medium text-foreground">Medication recording (eMAR)</p>
          <SettingsRow label="Carer must be clocked in to record a dose" hint={TOOLTIPS.marRequireCheckIn}>
            <SettingsNoYesToggle
              value={draft.marRequireCheckIn}
              onChange={v => setDraft(d => ({ ...d, marRequireCheckIn: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <SettingsRow label="Dose given outside its window" hint={TOOLTIPS.marDoseWindow}>
            <Select
              value={draft.marDoseWindowMode}
              onValueChange={v => setDraft(d => ({ ...d, marDoseWindowMode: v as MarDoseWindowMode }))}
              disabled={!canUpdate}
            >
              <SelectTrigger className="w-[260px]" aria-label="Dose given outside its window">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="REASON">Ask for a reason and alert the office</SelectItem>
                <SelectItem value="BLOCK">Block; the office records it</SelectItem>
                <SelectItem value="OFF">No check</SelectItem>
              </SelectContent>
            </Select>
          </SettingsRow>
          <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
            <span>A dose that is not time-critical may be given within</span>
            <Input
              type="number"
              min={5}
              max={720}
              aria-label="Dose window minutes"
              className="h-9 w-16 text-center tabular-nums"
              value={draft.marDoseWindowMinutes}
              disabled={!canUpdate}
              onChange={e =>
                setDraft(d => ({ ...d, marDoseWindowMinutes: Number.parseInt(e.target.value, 10) || 0 }))
              }
            />
            <span>minutes of its due time</span>
            <SettingsHint text={TOOLTIPS.marDoseWindowMinutes} />
          </div>
          <SettingsRow label="PRN medicines need their prescription limits" hint={TOOLTIPS.marPrnLimitsRequired}>
            <SettingsNoYesToggle
              value={draft.marPrnLimitsRequired}
              onChange={v => setDraft(d => ({ ...d, marPrnLimitsRequired: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <SettingsRow label="Medicine matches a recorded allergy" hint={TOOLTIPS.marAllergyConflictMode}>
            <Select
              value={draft.marAllergyConflictMode}
              onValueChange={v => setDraft(d => ({ ...d, marAllergyConflictMode: v as MarAllergyConflictMode }))}
              disabled={!canUpdate}
            >
              <SelectTrigger className="w-[260px]" aria-label="Medicine matches a recorded allergy">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BLOCK">Block; a manager can override with a reason</SelectItem>
                <SelectItem value="WARN">Warn only</SelectItem>
              </SelectContent>
            </Select>
          </SettingsRow>
          <SettingsRow label="Stopping a medicine needs a reason and authoriser" hint={TOOLTIPS.marStatusChangeDetailsRequired}>
            <SettingsNoYesToggle
              value={draft.marStatusChangeDetailsRequired}
              onChange={v => setDraft(d => ({ ...d, marStatusChangeDetailsRequired: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <SettingsRow label="Dose time with no visit" hint={TOOLTIPS.marUncoveredDoseMode}>
            <Select
              value={draft.marUncoveredDoseMode}
              onValueChange={v => setDraft(d => ({ ...d, marUncoveredDoseMode: v as 'BLOCK' | 'WARN' }))}
              disabled={!canUpdate}
            >
              <SelectTrigger className="w-[260px]" aria-label="Dose time with no visit">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BLOCK">Ask how it will be given</SelectItem>
                <SelectItem value="WARN">Warn only</SelectItem>
              </SelectContent>
            </Select>
          </SettingsRow>
        </div>
      </GeneralSettingsCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <GeneralSettingsCard title="Global Settings">
          <SettingsRow label="Global Tolerance Setting (minutes)" hint={TOOLTIPS.globalTolerance}>
            <Input
              type="number"
              min={0}
              max={1440}
              className="h-9 w-20 text-center tabular-nums"
              value={draft.domGlobalToleranceMinutes}
              disabled={!canUpdate}
              onChange={e =>
                setDraft(d => ({
                  ...d,
                  domGlobalToleranceMinutes: Number.parseInt(e.target.value, 10) || 0,
                }))
              }
            />
          </SettingsRow>
          <SettingsRow label="Default visit length (minutes)" hint={TOOLTIPS.defaultVisitMinutes}>
            <Input
              type="number"
              min={5}
              max={720}
              aria-label="Default visit length (minutes)"
              className="h-9 w-20 text-center tabular-nums"
              value={draft.domDefaultVisitMinutes}
              disabled={!canUpdate}
              onChange={e =>
                setDraft(d => ({
                  ...d,
                  domDefaultVisitMinutes: Number.parseInt(e.target.value, 10) || 0,
                }))
              }
            />
          </SettingsRow>
          <SettingsRow label="Geofence Distance Setting (meters)">
            <Input
              type="number"
              min={0}
              className="h-9 w-24 text-center tabular-nums"
              value={draft.domGeofenceDistanceMeters}
              disabled={!canUpdate}
              onChange={e =>
                setDraft(d => ({
                  ...d,
                  domGeofenceDistanceMeters: Number.parseInt(e.target.value, 10) || 0,
                }))
              }
            />
          </SettingsRow>
          <SettingsRow field="domWorkPatternCycles" label="Work pattern cycles">
            <Select
              value={String(draft.domWorkPatternCycles)}
              onValueChange={v =>
                setDraft(d => ({ ...d, domWorkPatternCycles: Number.parseInt(v, 10) || 1 }))
              }
              disabled={!canUpdate}
            >
              <SelectTrigger className="h-9 w-20">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 12 }, (_, i) => i + 1).map(n => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingsRow>
          <SettingsRow field="domShowAllEmployeesAcrossZones"
            label="Show carers from all branches when choosing a carer"
            hint={TOOLTIPS.showAllZones}
          >
            <SettingsNoYesToggle
              value={draft.domShowAllEmployeesAcrossZones}
              onChange={v => setDraft(d => ({ ...d, domShowAllEmployeesAcrossZones: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <SettingsRow field="carerPickerOrder" label="Order of the carer list" hint={TOOLTIPS.carerPickerOrder}>
            <Select
              value={draft.carerPickerOrder}
              onValueChange={v => setDraft(d => ({ ...d, carerPickerOrder: v as CarerPickerOrder }))}
              disabled={!canUpdate}
            >
              <SelectTrigger className="h-9 w-[15rem]" aria-label="Order of the carer list">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NAME">Name</SelectItem>
                <SelectItem value="FREE_HOURS">Most contracted hours free</SelectItem>
                <SelectItem value="CONTINUITY">Most visits to the person</SelectItem>
                <SelectItem value="DISTANCE">Nearest home</SelectItem>
              </SelectContent>
            </Select>
          </SettingsRow>
        </GeneralSettingsCard>

        <div className="space-y-6">
          <GeneralSettingsCard title="Tomorrow’s visits by email">
            <SettingsRow field="domEmailTomorrowsSchedule" label="Email carers tomorrow’s visits" hint={TOOLTIPS.emailTomorrow}>
              <SettingsNoYesToggle
                value={draft.domEmailTomorrowsSchedule}
                onChange={v => setDraft(d => ({ ...d, domEmailTomorrowsSchedule: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
          </GeneralSettingsCard>

          <GeneralSettingsCard title="App Settings">
            <ComingSoonSection fields="domAppShowHoursBefore">
              <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
                <span>Show</span>
                <Input
                  type="number"
                  min={0}
                  max={168}
                  className="h-9 w-16 text-center tabular-nums"
                  value={draft.domAppShowHoursBefore}
                  disabled={!canUpdate}
                  onChange={e =>
                    setDraft(d => ({
                      ...d,
                      domAppShowHoursBefore: Number.parseInt(e.target.value, 10) || 0,
                    }))
                  }
                />
                <span>hours before current time</span>
              </div>
            </ComingSoonSection>
            <SettingsRow label="Restrict Job Starting Outside Geofence">
              <SettingsNoYesToggle
                value={draft.domRestrictJobOutsideGeofence}
                onChange={v => setDraft(d => ({ ...d, domRestrictJobOutsideGeofence: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <p className="text-sm font-medium text-primary">Carer app check-in methods</p>
            <SettingsRow label="GPS check-in">
              <SettingsNoYesToggle
                value={draft.domCheckInGpsEnabled}
                onChange={v => setDraft(d => ({ ...d, domCheckInGpsEnabled: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <SettingsRow label="Manual check-in">
              <SettingsNoYesToggle
                value={draft.domCheckInManualEnabled}
                onChange={v => setDraft(d => ({ ...d, domCheckInManualEnabled: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <SettingsRow label="NFC tag check-in" hint={TOOLTIPS.checkInNfc}>
              <SettingsNoYesToggle
                value={draft.domCheckInNfcEnabled}
                onChange={v => setDraft(d => ({ ...d, domCheckInNfcEnabled: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <SettingsRow label="QR scan check-in" hint={TOOLTIPS.checkInQr}>
              <SettingsNoYesToggle
                value={draft.domCheckInQrEnabled}
                onChange={v => setDraft(d => ({ ...d, domCheckInQrEnabled: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
              <span>Geofence tolerance Distance*</span>
              <Input
                type="number"
                min={0}
                className="h-9 w-20 text-center tabular-nums"
                value={draft.domGeofenceToleranceMeters}
                disabled={!canUpdate}
                onChange={e =>
                  setDraft(d => ({
                    ...d,
                    domGeofenceToleranceMeters: Number.parseInt(e.target.value, 10) || 0,
                  }))
                }
              />
              <span className="text-muted-foreground">Meters</span>
            </div>
            <SettingsRow field="domDownloadAllServiceUsers" label="Download all Service User" hint={TOOLTIPS.downloadAllSu}>
              <SettingsNoYesToggle
                value={draft.domDownloadAllServiceUsers}
                onChange={v => setDraft(d => ({ ...d, domDownloadAllServiceUsers: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <div className="space-y-2">
              <p className="text-sm font-medium text-primary">Future visits in the Care app</p>
              <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
                <span>Show</span>
                <Input
                  type="number"
                  min={0}
                  max={365}
                  className="h-9 w-16 text-center tabular-nums"
                  value={draft.domFutureVisitsDays}
                  disabled={!canUpdate}
                  onChange={e =>
                    setDraft(d => ({
                      ...d,
                      domFutureVisitsDays: Number.parseInt(e.target.value, 10) || 0,
                    }))
                  }
                />
                <span>days ahead (0 = no limit)</span>
                <SettingsHint text={TOOLTIPS.futureVisits} />
              </div>
            </div>
            <SettingsRow field="domShowWeeklyHours" label="Show weekly hours">
              <SettingsNoYesToggle
                value={draft.domShowWeeklyHours}
                onChange={v => setDraft(d => ({ ...d, domShowWeeklyHours: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <SettingsRow field="domShowServiceUserName" label="Show Service User name">
              <SettingsNoYesToggle
                value={draft.domShowServiceUserName}
                onChange={v => setDraft(d => ({ ...d, domShowServiceUserName: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <SettingsRow
              label="Show blocked carers in schedule"
              hint={TOOLTIPS.showBlockedCarersInSchedule}
            >
              <SettingsNoYesToggle
                value={draft.domShowBlockedCarersInSchedule}
                onChange={v => setDraft(d => ({ ...d, domShowBlockedCarersInSchedule: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <RotaBoardRolesSetting />
          </GeneralSettingsCard>
        </div>
      </div>

      <GeneralSettingsCard title="Late Visit Alert Settings">
        <SettingsRow label="Is late visit alerting required?" hint={TOOLTIPS.lateVisitRequired}>
          <SettingsNoYesToggle
            value={draft.domLateVisitAlertRequired}
            onChange={v => setDraft(d => ({ ...d, domLateVisitAlertRequired: v }))}
            disabled={!canUpdate}
          />
        </SettingsRow>
        <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
          <span>Alert for late visit attendance by</span>
          <Input
            type="number"
            min={1}
            max={240}
            className="h-9 w-16 text-center tabular-nums"
            value={draft.domLateVisitAlertMinutes}
            disabled={!canUpdate}
            onChange={e =>
              setDraft(d => ({
                ...d,
                domLateVisitAlertMinutes: Number.parseInt(e.target.value, 10) || 1,
              }))
            }
          />
          <span>Minutes</span>
          <SettingsHint text={TOOLTIPS.lateVisitMinutes} />
        </div>
        <p className="text-sm font-medium text-foreground">How do you want the alerts?</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <SettingsRow label="Email">
            <SettingsNoYesToggle
              value={draft.domLateVisitAlertEmail}
              onChange={v => setDraft(d => ({ ...d, domLateVisitAlertEmail: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <SettingsRow label="Text">
            <SettingsNoYesToggle
              value={draft.domLateVisitAlertText}
              onChange={v => setDraft(d => ({ ...d, domLateVisitAlertText: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <SettingsRow label="Notification" hint={TOOLTIPS.lateVisitNotification}>
            <SettingsNoYesToggle
              value={draft.domLateVisitAlertNotification}
              onChange={v => setDraft(d => ({ ...d, domLateVisitAlertNotification: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
        </div>
        <SettingsRow
          field="domLateVisitZoneAlertsEnabled"
          label="Also alert the people chosen for each branch"
          hint={TOOLTIPS.zoneAlerts}
        >
          <SettingsNoYesToggle
            value={draft.domLateVisitZoneAlertsEnabled}
            onChange={v => setDraft(d => ({ ...d, domLateVisitZoneAlertsEnabled: v }))}
            disabled={!canUpdate}
          />
        </SettingsRow>
        {draft.domLateVisitZoneAlertsEnabled ? (
          <div className="grid gap-4 md:grid-cols-2">
            {draft.domLateVisitZoneAlerts.map(zone => (
              <ZoneAlertBlock
                key={zone.zoneKey}
                zone={zone}
                employeeOptions={employeeOptions}
                disabled={!canUpdate}
                onChange={patch => updateZone(zone.zoneKey, patch)}
              />
            ))}
          </div>
        ) : null}
      </GeneralSettingsCard>

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onReset} disabled={saving}>
          Reset
        </Button>
        <Button type="button" onClick={() => void onSave()} disabled={!canUpdate || saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Save
        </Button>
      </div>
    </div>
  )
}
