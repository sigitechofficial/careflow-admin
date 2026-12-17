import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { ApiError } from '@/shared/api/api-client'
import {
  type ComplianceApprovalType,
  type ComplianceAllocationMode,
  type ComplianceRequiredBy,
  type DefaultCarerStatus,
  type HolidayUnit,
  type OrganisationGeneralSettings,
  type SalaryCalculationBasis,
  type WellbeingRegularity,
} from '@/features/settings/types'
import {
  useGeneralSettings,
  useUpdateGeneralSettings,
} from '@/features/settings/hooks/useGeneralSettings'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { RadioGroup, RadioGroupItem } from '@/shared/ui/toggle-controls'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import {
  GeneralSettingsCard,
  SettingsNoYesToggle,
  SettingsRow,
  ComingSoonSection,
} from '@/features/settings/components/GeneralSettingsCard'
import { useAuthStore } from '@/features/auth/store'
import { formatDate } from '@/shared/lib/utils'

const WELLBEING_MOOD_COLORS = ['#22c55e', '#14b8a6', '#eab308', '#ec4899', '#ef4444'] as const

type EmployeeDraft = {
  defaultCarerStatus: DefaultCarerStatus
  sendEmailWhenEmployeeActive: boolean
  allowMultipleRoles: boolean
  allowWeekendDaysInHoliday: boolean
  mandateComplianceForNewEmployees: boolean
  defaultHolidaysUnit: HolidayUnit
  salaryCalculationBasis: SalaryCalculationBasis
  recruitmentFunctionalityRequired: boolean
  complianceRequiredBy: ComplianceRequiredBy
  complianceApprovalForNewEmployee: ComplianceApprovalType
  complianceAllocationMode: ComplianceAllocationMode
  includeLearningInAllocationBlock: boolean
  calculateSicknessBradfordScale: boolean
  recordServiceUserWellbeing: boolean
  recordEmployeeWellbeing: boolean
  wellbeingRegularity: WellbeingRegularity
  wellbeingLabels: string[]
}

const EMPLOYEE_DEFAULTS: EmployeeDraft = {
  defaultCarerStatus: 'ACTIVE',
  sendEmailWhenEmployeeActive: false,
  allowMultipleRoles: true,
  allowWeekendDaysInHoliday: true,
  mandateComplianceForNewEmployees: false,
  defaultHolidaysUnit: 'DAYS',
  salaryCalculationBasis: 'MONTHLY',
  recruitmentFunctionalityRequired: true,
  complianceRequiredBy: 'ROLE_WORK_AREA',
  complianceApprovalForNewEmployee: 'MANAGER_APPROVAL',
  complianceAllocationMode: 'WARN',
  includeLearningInAllocationBlock: false,
  calculateSicknessBradfordScale: false,
  recordServiceUserWellbeing: false,
  recordEmployeeWellbeing: true,
  wellbeingRegularity: 'DAILY',
  wellbeingLabels: ['Very Happy', 'Somewhat Happy', 'Somewhat sad', 'sad', 'Very Sad'],
}

function toEmployeeDraft(s: OrganisationGeneralSettings): EmployeeDraft {
  return {
    defaultCarerStatus: s.defaultCarerStatus,
    sendEmailWhenEmployeeActive: s.sendEmailWhenEmployeeActive,
    allowMultipleRoles: s.allowMultipleRoles,
    allowWeekendDaysInHoliday: s.allowWeekendDaysInHoliday,
    mandateComplianceForNewEmployees: s.mandateComplianceForNewEmployees,
    defaultHolidaysUnit: s.defaultHolidaysUnit,
    salaryCalculationBasis: s.salaryCalculationBasis ?? 'MONTHLY',
    recruitmentFunctionalityRequired: s.recruitmentFunctionalityRequired,
    complianceRequiredBy: s.complianceRequiredBy,
    complianceApprovalForNewEmployee: s.complianceApprovalForNewEmployee,
    complianceAllocationMode: s.complianceAllocationMode ?? 'WARN',
    includeLearningInAllocationBlock: s.includeLearningInAllocationBlock ?? false,
    calculateSicknessBradfordScale: s.calculateSicknessBradfordScale,
    recordServiceUserWellbeing: s.recordServiceUserWellbeing,
    recordEmployeeWellbeing: s.recordEmployeeWellbeing,
    wellbeingRegularity: s.wellbeingRegularity,
    wellbeingLabels: [...s.wellbeingLabels],
  }
}

export function GeneralSettingsEmployeePanel() {
  const canUpdate = useAuthStore(s => s.can('lookups.manage'))
  const { data: settingsData, isLoading: loading, error: queryError } = useGeneralSettings()
  const updateMutation = useUpdateGeneralSettings()
  const [saved, setSaved] = React.useState<EmployeeDraft | null>(null)
  const [draft, setDraft] = React.useState<EmployeeDraft>(EMPLOYEE_DEFAULTS)
  const saving = updateMutation.isPending
  const error =
    queryError instanceof ApiError
      ? queryError.message
      : queryError
        ? 'Could not load employee settings.'
        : null

  React.useEffect(() => {
    if (settingsData) {
      const d = toEmployeeDraft(settingsData)
      setSaved(d)
      setDraft(d)
    }
  }, [settingsData])

  async function onSave() {
    if (!canUpdate) return
    try {
      const updated = await updateMutation.mutateAsync(draft)
      const d = toEmployeeDraft(updated)
      setSaved(d)
      setDraft(d)
      toastSuccess('Saved', 'Employee settings updated.')
    } catch (e) {
      toastApiError(e, 'Save failed')
    }
  }

  function onReset() {
    if (saved) setDraft({ ...saved, wellbeingLabels: [...saved.wellbeingLabels] })
    else setDraft(EMPLOYEE_DEFAULTS)
  }

  function setLabel(index: number, value: string) {
    setDraft(d => {
      const wellbeingLabels = [...d.wellbeingLabels]
      wellbeingLabels[index] = value
      return { ...d, wellbeingLabels }
    })
  }

  const ruleFrom = settingsData?.mandateComplianceForNewEmployeesFrom
  const newEmployeeRuleNote =
    draft.mandateComplianceForNewEmployees && saved?.mandateComplianceForNewEmployees && ruleFrom
      ? `Applies to employees added since ${formatDate(ruleFrom)}.`
      : undefined

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6" data-testid="general-settings-employee-panel">
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <GeneralSettingsCard title="Employee Settings">
            <SettingsRow field="defaultCarerStatus" label="Status of a new employee" hint="The status a new employee starts with when nobody chooses one. It is filled in on the Add employee page and used when a candidate is hired. An inactive employee can’t be given visits.">
              <Select
                value={draft.defaultCarerStatus}
                onValueChange={v => setDraft(d => ({ ...d, defaultCarerStatus: v as DefaultCarerStatus }))}
                disabled={!canUpdate}
              >
                <SelectTrigger className="h-9 w-[8.5rem]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </SettingsRow>
            <SettingsRow field="sendEmailWhenEmployeeActive" label="Email an employee when they become active" hint="Sent when their status changes from Inactive to Active. Message delivery must also allow the “Staff record active” email.">
              <SettingsNoYesToggle
                value={draft.sendEmailWhenEmployeeActive}
                onChange={v => setDraft(d => ({ ...d, sendEmailWhenEmployeeActive: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <SettingsRow field="allowMultipleRoles" label="Allow more than one role" hint="Off: each person who signs in to CareFlow has one role. People who already have several keep them until someone changes their roles.">
              <SettingsNoYesToggle
                value={draft.allowMultipleRoles}
                onChange={v => setDraft(d => ({ ...d, allowMultipleRoles: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <SettingsRow label="Allow weekend days to be included in holiday">
              <SettingsNoYesToggle
                value={draft.allowWeekendDaysInHoliday}
                onChange={v => setDraft(d => ({ ...d, allowWeekendDaysInHoliday: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <SettingsRow field="mandateComplianceForNewEmployees" label="New employees must complete their compliance first" hint={'On: an employee added from now on can’t be given visits until each required compliance item is in date and approved.\nEmployees added before you switch it on are not affected.'} helperText={newEmployeeRuleNote}>
              <SettingsNoYesToggle
                value={draft.mandateComplianceForNewEmployees}
                onChange={v => setDraft(d => ({ ...d, mandateComplianceForNewEmployees: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <SettingsRow label="Default holidays to Hours/Days">
              <SettingsNoYesToggle
                value={draft.defaultHolidaysUnit === 'DAYS'}
                onChange={v => setDraft(d => ({ ...d, defaultHolidaysUnit: v ? 'DAYS' : 'HOURS' }))}
                labelOff="Hours"
                labelOn="Days"
                disabled={!canUpdate}
              />
            </SettingsRow>
            <div className="space-y-2">
              <p className="text-sm text-foreground">Salary calculation basis</p>
              <p className="text-xs text-muted-foreground">
                Controls how employee salary periods are shown (visit pay, fines, and penalties).
                Default is monthly.
              </p>
              <RadioGroup
                value={draft.salaryCalculationBasis}
                onValueChange={v =>
                  setDraft(d => ({
                    ...d,
                    salaryCalculationBasis: v as SalaryCalculationBasis,
                  }))
                }
                disabled={!canUpdate}
                className="space-y-2"
              >
                <label className="flex cursor-pointer items-center gap-2">
                  <RadioGroupItem value="MONTHLY" />
                  <span className="text-sm">Monthly</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <RadioGroupItem value="WEEKLY" />
                  <span className="text-sm">Weekly</span>
                </label>
              </RadioGroup>
            </div>
          </GeneralSettingsCard>

          <GeneralSettingsCard title="Recruitment and Compliance Settings">
            <SettingsRow field="recruitmentFunctionalityRequired" label="Recruitment functionality required?">
              <SettingsNoYesToggle
                value={draft.recruitmentFunctionalityRequired}
                onChange={v => setDraft(d => ({ ...d, recruitmentFunctionalityRequired: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
            <ComingSoonSection fields="complianceRequiredBy">
              <div className="space-y-2">
                <p className="text-sm text-foreground">What a new employee must complete</p>
                <RadioGroup
                  value={draft.complianceRequiredBy}
                  onValueChange={v =>
                    setDraft(d => ({ ...d, complianceRequiredBy: v as ComplianceRequiredBy }))
                  }
                  disabled={!canUpdate}
                  className="space-y-2"
                >
                  <label className="flex cursor-pointer items-center gap-2">
                    <RadioGroupItem value="ROLE_WORK_AREA" />
                    <span className="text-sm">Every required item for their role and work area</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <RadioGroupItem value="CITIZENSHIP" />
                    <span className="text-sm">Right-to-work items only, by immigration status</span>
                  </label>
                </RadioGroup>
              </div>
            </ComingSoonSection>
            <ComingSoonSection fields="complianceApprovalForNewEmployee">
              <div className="space-y-2">
                <p className="text-sm text-foreground">Who approves a new employee’s compliance</p>
                <p className="text-xs text-muted-foreground">
                  They also need “Verify compliance” in Roles &amp; permissions. Admins and Super Admins can always approve.
                </p>
                <RadioGroup
                  value={draft.complianceApprovalForNewEmployee}
                  onValueChange={v =>
                    setDraft(d => ({
                      ...d,
                      complianceApprovalForNewEmployee: v as ComplianceApprovalType,
                    }))
                  }
                  disabled={!canUpdate}
                  className="space-y-2"
                >
                  <label className="flex cursor-pointer items-center gap-2">
                    <RadioGroupItem value="MANAGER_APPROVAL" />
                    <span className="text-sm">A manager</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <RadioGroupItem value="HR_APPROVAL" />
                    <span className="text-sm">HR</span>
                  </label>
                </RadioGroup>
              </div>
            </ComingSoonSection>
            <div className="space-y-2">
              <p className="text-sm text-foreground">Compliance on allocation</p>
              <p className="text-xs text-muted-foreground">
                Warn keeps today&apos;s behaviour: carers with missing, expired, or rejected checks can
                still be assigned. Block prevents allocation. Expiring soon is always a warning.
                Existing organisations stay on Warn until you opt in.
              </p>
              <RadioGroup
                value={draft.complianceAllocationMode}
                onValueChange={v =>
                  setDraft(d => ({
                    ...d,
                    complianceAllocationMode: v as ComplianceAllocationMode,
                  }))
                }
                disabled={!canUpdate}
                className="space-y-2"
              >
                <label className="flex cursor-pointer items-center gap-2">
                  <RadioGroupItem value="WARN" />
                  <span className="text-sm">Warn only</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <RadioGroupItem value="BLOCK" />
                  <span className="text-sm">Block allocation</span>
                </label>
              </RadioGroup>
            </div>
            <SettingsRow
              label="Include learning in allocation checks"
              helperText="When on, overdue or expired mandatory learning is treated like a compliance check."
            >
              <SettingsNoYesToggle
                value={draft.includeLearningInAllocationBlock}
                onChange={v => setDraft(d => ({ ...d, includeLearningInAllocationBlock: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
          </GeneralSettingsCard>

          <GeneralSettingsCard title="Absence Management">
            <SettingsRow field="calculateSicknessBradfordScale" label="Show the Bradford factor for sickness" hint={'Spells × spells × days of sickness in the last 52 weeks. Shown on sickness records and in the Holiday report.\nDays are calendar days; sickness that follows on the next day is one spell.'}>
              <SettingsNoYesToggle
                value={draft.calculateSicknessBradfordScale}
                onChange={v => setDraft(d => ({ ...d, calculateSicknessBradfordScale: v }))}
                disabled={!canUpdate}
              />
            </SettingsRow>
          </GeneralSettingsCard>
        </div>

        <GeneralSettingsCard title="Daily Journal Setting" field={['recordServiceUserWellbeing', 'recordEmployeeWellbeing', 'wellbeingRegularity', 'wellbeingLabel1', 'wellbeingLabel2', 'wellbeingLabel3', 'wellbeingLabel4', 'wellbeingLabel5']}>
          <SettingsRow label="Record Service User Wellbeing">
            <SettingsNoYesToggle
              value={draft.recordServiceUserWellbeing}
              onChange={v => setDraft(d => ({ ...d, recordServiceUserWellbeing: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <SettingsRow label="Record Employee Wellbeing">
            <SettingsNoYesToggle
              value={draft.recordEmployeeWellbeing}
              onChange={v => setDraft(d => ({ ...d, recordEmployeeWellbeing: v }))}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <SettingsRow label="Regularity">
            <Select
              value={draft.wellbeingRegularity}
              onValueChange={v =>
                setDraft(d => ({ ...d, wellbeingRegularity: v as WellbeingRegularity }))
              }
              disabled={!canUpdate}
            >
              <SelectTrigger className="h-9 w-[8.5rem]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DAILY">Daily</SelectItem>
                <SelectItem value="WEEKLY">Weekly</SelectItem>
                <SelectItem value="MONTHLY">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </SettingsRow>
          <div className="space-y-2 pt-1">
            <p className="text-sm font-medium text-foreground">Wellbeing Labels</p>
            {draft.wellbeingLabels.map((label, index) => (
              <div key={index} className="flex items-center gap-3">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg"
                  style={{ backgroundColor: `${WELLBEING_MOOD_COLORS[index]}22` }}
                  aria-hidden
                >
                  <span
                    className="h-5 w-5 rounded-full"
                    style={{ backgroundColor: WELLBEING_MOOD_COLORS[index] }}
                  />
                </span>
                <Input
                  value={label}
                  disabled={!canUpdate}
                  onChange={e => setLabel(index, e.target.value)}
                  className="h-9 flex-1"
                />
              </div>
            ))}
          </div>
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
