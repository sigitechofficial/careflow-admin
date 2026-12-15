import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { ApiError } from '@/shared/api/api-client'
import {
  type ActionsDefaultView,
  type AllocateEmployeeBy,
  type OrganisationGeneralSettings,
} from '@/features/settings/types'
import {
  useGeneralSettings,
  useUpdateGeneralSettings,
} from '@/features/settings/hooks/useGeneralSettings'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import {
  GeneralSettingsCard,
  SettingsHint,
  SettingsNoYesToggle,
  SettingsRow,
  ComingSoonSection,
} from '@/features/settings/components/GeneralSettingsCard'
import { useAuthStore } from '@/features/auth/store'

const SHIFT_ROLES_NOTE = 'For roles: Senior Carer/Nurse, Carer/Domestic, Inspector'

const TOOLTIPS = {
  enhancedRegularActionChecks:
    'If set to yes, the enhanced functionality for the regular action Alert times, activation periods etc. will be enabled.',
  allowFastAction:
    'Setting to allow action complete automatically when long press on action',
  appDefaultToObservationsTab:
    'If it is set to yes, on the app when a Service user is selected - go to the obs tab first as a default. If No then go to the actions list tab first as a default.',
  allocateEmployeeBy: 'How employees are allocated to service users on shifts (care home / supported living).',
  restrictCarerToAllocatedServiceUsers:
    'Yes: logins whose roles are only Carer/Domestic or Senior Carer/Nurse see only the people they are booked to visit today and in the next days set below, plus anyone whose visit they have started. This applies in the Care app and on the website, in lists, records and search. No: the Care app shows their usual round (standing visit plans and upcoming visits) and the website is not limited. Office staff and anyone with another role are not affected.',
  carerPeopleLookaheadDays:
    'How many days ahead count as booked: 0 means today only. Also how far ahead the Care app round looks when the restriction is off. 0 to 28; 14 by default.',
  restrictLoginToShiftTimes:
    'Yes: a carer can sign in to the Care app only from the minutes before their first visit of the day to the minutes after their last (a visit they have started keeps them in). With no visits that day they are refused. The office can let one carer in for a while from their Sign-in access.',
  preventCarerWebLogin:
    'Yes: office logins whose roles are only Carer/Domestic or Senior Carer/Nurse cannot use the website (they are signed out at once and use the Care app). Anyone who also has another role is not affected.',
  carePlanMinFieldsToPublish:
    'A care plan can only be published once it has at least this many answered fields. 0 means no minimum. The next review date must always be after today.',
  assessmentBookingInPast:
    'Warn: an assessment visit can be booked with a time in the past (for example, recording one booked by phone earlier); the office is warned. Block: the time must be from now on. Either way, the assessor is told and it shows on their My tasks.',
  shiftAccess:
    'These settings define the times before and after the defined shift times that carers will be able to view the shift information. Max allowed is 2 hours - 120 minutes',
} as const

type ServiceManagementDraft = {
  enhancedRegularActionChecks: boolean
  showRegularActionsInDailyList: boolean
  allowFastAction: boolean
  actionsDefaultView: ActionsDefaultView
  appDefaultToObservationsTab: boolean
  allocateEmployeeBy: AllocateEmployeeBy
  restrictCarerToAllocatedServiceUsers: boolean
  restrictLoginToShiftTimes: boolean
  preventCarerWebLogin: boolean
  shiftAccessMinutesBefore: number
  shiftAccessMinutesAfter: number
  carerPeopleLookaheadDays: number
  carePlanMinFieldsToPublish: number
  assessmentBookingInPast: 'WARN' | 'BLOCK'
}

const DEFAULTS: ServiceManagementDraft = {
  enhancedRegularActionChecks: true,
  showRegularActionsInDailyList: true,
  allowFastAction: true,
  actionsDefaultView: 'TASK_LIST',
  appDefaultToObservationsTab: true,
  allocateEmployeeBy: 'FLOOR',
  restrictCarerToAllocatedServiceUsers: false,
  restrictLoginToShiftTimes: false,
  preventCarerWebLogin: false,
  shiftAccessMinutesBefore: 60,
  shiftAccessMinutesAfter: 30,
  carerPeopleLookaheadDays: 14,
  carePlanMinFieldsToPublish: 0,
  assessmentBookingInPast: 'WARN',
}

function toDraft(s: OrganisationGeneralSettings): ServiceManagementDraft {
  return {
    enhancedRegularActionChecks: s.enhancedRegularActionChecks,
    showRegularActionsInDailyList: s.showRegularActionsInDailyList,
    allowFastAction: s.allowFastAction,
    actionsDefaultView: s.actionsDefaultView,
    appDefaultToObservationsTab: s.appDefaultToObservationsTab,
    allocateEmployeeBy: s.allocateEmployeeBy,
    restrictCarerToAllocatedServiceUsers: s.restrictCarerToAllocatedServiceUsers,
    restrictLoginToShiftTimes: s.restrictLoginToShiftTimes,
    preventCarerWebLogin: s.preventCarerWebLogin,
    shiftAccessMinutesBefore: s.shiftAccessMinutesBefore,
    shiftAccessMinutesAfter: s.shiftAccessMinutesAfter,
    carerPeopleLookaheadDays: s.carerPeopleLookaheadDays ?? 14,
    carePlanMinFieldsToPublish: s.carePlanMinFieldsToPublish ?? 0,
    assessmentBookingInPast: s.assessmentBookingInPast === 'BLOCK' ? 'BLOCK' : 'WARN',
  }
}

function clampLookaheadDays(n: number) {
  return Math.min(28, Math.max(0, Number.isFinite(n) ? Math.round(n) : 14))
}

function clampMinutes(n: number) {
  return Math.min(120, Math.max(0, Number.isFinite(n) ? Math.round(n) : 0))
}

export function GeneralSettingsServiceManagementPanel() {
  const canUpdate = useAuthStore(s => s.can('lookups.manage'))
  const { data: settingsData, isLoading: loading, error: queryError } = useGeneralSettings()
  const updateMutation = useUpdateGeneralSettings()
  const [saved, setSaved] = React.useState<ServiceManagementDraft | null>(null)
  const [draft, setDraft] = React.useState<ServiceManagementDraft>(DEFAULTS)
  const saving = updateMutation.isPending
  const error =
    queryError instanceof ApiError
      ? queryError.message
      : queryError
        ? 'Could not load service management settings.'
        : null

  React.useEffect(() => {
    if (settingsData) {
      const d = toDraft(settingsData)
      setSaved(d)
      setDraft(d)
    }
  }, [settingsData])

  async function onSave() {
    if (!canUpdate) return
    try {
      const updated = await updateMutation.mutateAsync({
        ...draft,
        shiftAccessMinutesBefore: clampMinutes(draft.shiftAccessMinutesBefore),
        shiftAccessMinutesAfter: clampMinutes(draft.shiftAccessMinutesAfter),
        carerPeopleLookaheadDays: clampLookaheadDays(draft.carerPeopleLookaheadDays),
        carePlanMinFieldsToPublish: Math.min(100, Math.max(0, Math.round(draft.carePlanMinFieldsToPublish) || 0)),
      })
      const d = toDraft(updated)
      setSaved(d)
      setDraft(d)
      toastSuccess('Saved', 'Service management settings updated.')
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
    <div className="space-y-6" data-testid="general-settings-service-management-panel">
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <GeneralSettingsCard title="Care Home Actions">
          <SettingsRow field="enhancedRegularActionChecks"
            label="Enhanced Regular Action checks"
            hint={TOOLTIPS.enhancedRegularActionChecks}
          >
            <SettingsNoYesToggle
              value={draft.enhancedRegularActionChecks}
              onChange={v => setDraft(d => ({ ...d, enhancedRegularActionChecks: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <SettingsRow field="showRegularActionsInDailyList" label="Show regular actions in daily list">
            <SettingsNoYesToggle
              value={draft.showRegularActionsInDailyList}
              onChange={v => setDraft(d => ({ ...d, showRegularActionsInDailyList: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <SettingsRow field="allowFastAction" label="Allow Fast Action" hint={TOOLTIPS.allowFastAction}>
            <SettingsNoYesToggle
              value={draft.allowFastAction}
              onChange={v => setDraft(d => ({ ...d, allowFastAction: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <SettingsRow field="actionsDefaultView" label="Actions Default View">
            <SettingsNoYesToggle
              value={draft.actionsDefaultView === 'TASK_LIST'}
              onChange={v =>
                setDraft(d => ({ ...d, actionsDefaultView: v ? 'TASK_LIST' : 'ACTIONS_LIST' }))
              }
              labelOff="Actions List"
              labelOn="Task List"
              className="min-w-[5.75rem]"
              disabled={!canUpdate}
            />
          </SettingsRow>
          <SettingsRow field="appDefaultToObservationsTab"
            label="On app default to observations tab"
            hint={TOOLTIPS.appDefaultToObservationsTab}
          >
            <SettingsNoYesToggle
              value={draft.appDefaultToObservationsTab}
              onChange={v => setDraft(d => ({ ...d, appDefaultToObservationsTab: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
        </GeneralSettingsCard>

        <GeneralSettingsCard title="Shift & Allocation Settings">
          <p className="-mt-2 text-xs text-muted-foreground">
            These settings only apply to care home and supported living modules (Not Dom care)
          </p>
          <SettingsRow field="allocateEmployeeBy"
            label={
              <>
                Allocate Employee by <span className="text-destructive">*</span>
              </>
            }
            hint={TOOLTIPS.allocateEmployeeBy}
          >
            <Select
              value={draft.allocateEmployeeBy}
              onValueChange={v => setDraft(d => ({ ...d, allocateEmployeeBy: v as AllocateEmployeeBy }))}
              disabled={!canUpdate}
            >
              <SelectTrigger className="h-9 w-[8.5rem]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="FLOOR">Floor</SelectItem>
                <SelectItem value="WARD">Ward</SelectItem>
                <SelectItem value="ZONE">Zone</SelectItem>
                <SelectItem value="UNIT">Unit</SelectItem>
              </SelectContent>
            </Select>
          </SettingsRow>
          <SettingsRow field="restrictCarerToAllocatedServiceUsers"
            label="Restrict carers to the people they are booked to visit"
            hint={TOOLTIPS.restrictCarerToAllocatedServiceUsers}
          >
            <SettingsNoYesToggle
              value={draft.restrictCarerToAllocatedServiceUsers}
              onChange={v => setDraft(d => ({ ...d, restrictCarerToAllocatedServiceUsers: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <div className="flex flex-wrap items-center gap-2 text-sm text-foreground" data-setting-row data-testid="carer-people-lookahead">
            <label htmlFor="carer-people-lookahead-days">Also show people the carer visits in the next</label>
            <Input
              id="carer-people-lookahead-days"
              type="number"
              min={0}
              max={28}
              className="h-9 w-16 text-center tabular-nums"
              value={draft.carerPeopleLookaheadDays}
              disabled={!canUpdate}
              onChange={e =>
                setDraft(d => ({
                  ...d,
                  carerPeopleLookaheadDays: clampLookaheadDays(Number.parseInt(e.target.value, 10) || 0),
                }))
              }
            />
            <span>days</span>
            <SettingsHint text={TOOLTIPS.carerPeopleLookaheadDays} />
          </div>
          <SettingsRow field="restrictLoginToShiftTimes"
            label="Restrict login to shift times"
            hint={TOOLTIPS.restrictLoginToShiftTimes}
            helperText={SHIFT_ROLES_NOTE}
          >
            <SettingsNoYesToggle
              value={draft.restrictLoginToShiftTimes}
              onChange={v => setDraft(d => ({ ...d, restrictLoginToShiftTimes: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <SettingsRow field="preventCarerWebLogin"
            label="Prevent Carer and Senior Carer RBAC roles from logging on to the web"
            hint={TOOLTIPS.preventCarerWebLogin}
          >
            <SettingsNoYesToggle
              value={draft.preventCarerWebLogin}
              onChange={v => setDraft(d => ({ ...d, preventCarerWebLogin: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <ComingSoonSection fields={['shiftAccessMinutesBefore', 'shiftAccessMinutesAfter']}>
            <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
              <span>Allow carers to access shift information</span>
              <Input
                type="number"
                min={0}
                max={120}
                className="h-9 w-16 text-center tabular-nums"
                value={draft.shiftAccessMinutesBefore}
                disabled={!canUpdate}
                onChange={e =>
                  setDraft(d => ({
                    ...d,
                    shiftAccessMinutesBefore: clampMinutes(Number.parseInt(e.target.value, 10) || 0),
                  }))
                }
              />
              <span>minutes before a shift starts and</span>
              <Input
                type="number"
                min={0}
                max={120}
                className="h-9 w-16 text-center tabular-nums"
                value={draft.shiftAccessMinutesAfter}
                disabled={!canUpdate}
                onChange={e =>
                  setDraft(d => ({
                    ...d,
                    shiftAccessMinutesAfter: clampMinutes(Number.parseInt(e.target.value, 10) || 0),
                  }))
                }
              />
              <span>minutes after the shift end</span>
              <SettingsHint text={TOOLTIPS.shiftAccess} />
            </div>
          </ComingSoonSection>
        </GeneralSettingsCard>

        <GeneralSettingsCard title="Enquiries and care plans">
          <SettingsRow label="Allow booking an assessment in the past" hint={TOOLTIPS.assessmentBookingInPast}>
            <Select
              value={draft.assessmentBookingInPast}
              onValueChange={v => setDraft(d => ({ ...d, assessmentBookingInPast: v === 'BLOCK' ? 'BLOCK' : 'WARN' }))}
              disabled={!canUpdate}
            >
              <SelectTrigger className="h-9 w-[8.5rem]" aria-label="Allow booking an assessment in the past">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="WARN">Warn</SelectItem>
                <SelectItem value="BLOCK">Block</SelectItem>
              </SelectContent>
            </Select>
          </SettingsRow>
          <SettingsRow label="Minimum fields to publish a care plan" hint={TOOLTIPS.carePlanMinFieldsToPublish}>
            <Input
              type="number"
              min={0}
              max={100}
              aria-label="Minimum fields to publish a care plan"
              className="h-9 w-20 text-center tabular-nums"
              value={draft.carePlanMinFieldsToPublish}
              disabled={!canUpdate}
              onChange={e =>
                setDraft(d => ({
                  ...d,
                  carePlanMinFieldsToPublish: Math.min(100, Math.max(0, Number.parseInt(e.target.value, 10) || 0)),
                }))
              }
            />
          </SettingsRow>
        </GeneralSettingsCard>
      </div>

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
