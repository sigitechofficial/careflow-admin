import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import { isCompanyScoped } from '@/features/auth/org-scope'
import { GeneralSettingsCard, SettingsRow } from '@/features/settings/components/GeneralSettingsCard'
import { useCareStartPolicy, useUpdateCareStartPolicy } from '@/features/service-users/care-start/useCareStart'
import type { CareStartPolicyGateCode, CareStartGateMode, CareStartPolicy } from '@/features/service-users/care-start/care-start.types'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { DateInput } from '@/shared/ui/date-time-input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'

const GATE_ORDER: CareStartPolicyGateCode[] = ['ASSESSMENT', 'FUNDING', 'CHARGE_CARD', 'CARE_PLAN', 'AGREEMENT']
const MODE_LABEL: Record<CareStartGateMode, string> = {
  BLOCK: 'Required (blocks care start)',
  WARN: 'Recommended (warning only)',
  OFF: 'Not checked',
}

/**
 * RP-12: Settings › General › Care start readiness. Which checks must pass before a person is made
 * active, a care package is activated or visits are rostered; how long a manager override lasts and
 * how long its reason must be. Company-wide administrators change it (audited).
 */
export function GeneralSettingsCareStartPanel() {
  const policy = useCareStartPolicy()
  const save = useUpdateCareStartPolicy()
  const can = useAuthStore((s) => s.can)
  // Same permissions as the other General settings.
  const editable = (can('settings.general.update') || can('lookups.manage')) && isCompanyScoped()
  const [draft, setDraft] = React.useState<CareStartPolicy | null>(null)
  React.useEffect(() => {
    if (policy.data) setDraft(policy.data)
  }, [policy.data])

  if (!draft) return <p className="text-sm text-muted-foreground">Loading…</p>
  const dirty = JSON.stringify(draft) !== JSON.stringify(policy.data)

  return (
    <div className="space-y-5" data-testid="general-settings-care-start">
      <GeneralSettingsCard title="Care start readiness">
        <p className="text-sm text-muted-foreground">
          Checked whenever care starts: making a person active (from an enquiry or their record), activating a care package, and
          putting visits on the rota. A required check stops it unless a manager with the override permission gives a reason
          (recorded in the audit log). Deceased or discharged people are never made active, and Pre-admission people are never rostered.
        </p>
        {GATE_ORDER.map((code) => (
          <SettingsRow key={code} label={draft.labels[code]}>
            <Select
              value={draft.gates[code]}
              disabled={!editable}
              onValueChange={(v) => setDraft({ ...draft, gates: { ...draft.gates, [code]: v as CareStartGateMode } })}
            >
              <SelectTrigger className="w-64" aria-label={draft.labels[code]} data-testid={`care-start-mode-${code}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(['BLOCK', 'WARN', 'OFF'] as const).map((m) => (
                  <SelectItem key={m} value={m}>
                    {MODE_LABEL[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingsRow>
        ))}
        <p className="text-sm text-muted-foreground">
          More checks can be switched on in Optional (medicine list, Mental Health Act status, restraint) and in Pre-assessment.
        </p>
      </GeneralSettingsCard>

      <GeneralSettingsCard title="Manager override">
        <SettingsRow label="Reason must be at least" helperText="Characters (10 to 500).">
          <Input
            type="number"
            min={10}
            max={500}
            className="h-9 w-24"
            disabled={!editable}
            value={draft.overrideReasonMinLength}
            onChange={(e) => setDraft({ ...draft, overrideReasonMinLength: Number(e.target.value) })}
          />
        </SettingsRow>
        <SettingsRow label="An override lasts" helperText="Days (1 to 90). After that the check applies again.">
          <Input
            type="number"
            min={1}
            max={90}
            className="h-9 w-24"
            disabled={!editable}
            value={draft.overrideValidDays}
            onChange={(e) => setDraft({ ...draft, overrideValidDays: Number(e.target.value) })}
          />
        </SettingsRow>
      </GeneralSettingsCard>

      <GeneralSettingsCard title="People already receiving care">
        <SettingsRow
          label="Checks apply to care that started from"
          helperText="People already active whose care started before this date keep their visits on the rota while their gaps are shown. Leave empty to hold the rota for everyone with a required check not met."
        >
          <DateInput
            className="h-9 w-44"
            disabled={!editable}
            value={draft.enforceFrom ?? ''}
            onChange={(e) => setDraft({ ...draft, enforceFrom: e.target.value || null })}
          />
        </SettingsRow>
      </GeneralSettingsCard>

      {editable ? (
        <div className="flex justify-end">
          <Button
            disabled={!dirty || save.isPending}
            onClick={() =>
              save.mutate(
                {
                  gates: draft.gates,
                  overrideReasonMinLength: draft.overrideReasonMinLength,
                  overrideValidDays: draft.overrideValidDays,
                  enforceFrom: draft.enforceFrom,
                },
                {
                  onSuccess: () => toastSuccess('Care start readiness saved'),
                  onError: (e) => toastApiError(e, 'Could not save'),
                },
              )
            }
          >
            {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
            Save
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Only a company-wide administrator can change these checks.</p>
      )}
    </div>
  )
}
