import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { ApiError } from '@/shared/api/api-client'
import {
  type IncidentTypeSetting,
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
  GeneralSettingsCard,
  SettingsHint,
  SettingsMovedNote,
  SettingsNoYesToggle,
  SettingsRow,
} from '@/features/settings/components/GeneralSettingsCard'
import {
  DEFAULT_INCIDENT_SEVERITY_SETTINGS,
  mergeIncidentSeveritySettings,
} from '@/features/settings/incident/incident-management-defaults'
import { useAuthStore } from '@/features/auth/store'

const TOOLTIPS = {
  editLimit:
    'Yes: after these minutes a carer can no longer change an incident they reported in the Care app, and is told to call the office.\nNo: they can change it until the office starts the review. Once the review starts, it can never be changed from the app.',
  displayLimit:
    'Yes: a closed incident leaves the carer’s own list in the Care app this many hours after it is closed. Open incidents always stay.\nNo: closed incidents stay in the list.\nThe office always sees every incident.',
} as const

type IncidentDraft = {
  incidentEditLimitEnabled: boolean
  incidentDetailsEditableMinutes: number
  incidentDisplayLimitEnabled: boolean
  incidentDisplayHours: number
  incidentSeveritySettings: IncidentTypeSetting[]
}

const DEFAULTS: IncidentDraft = {
  incidentEditLimitEnabled: false,
  incidentDetailsEditableMinutes: 60,
  incidentDisplayLimitEnabled: false,
  incidentDisplayHours: 12,
  incidentSeveritySettings: DEFAULT_INCIDENT_SEVERITY_SETTINGS,
}

function toDraft(s: OrganisationGeneralSettings): IncidentDraft {
  return {
    incidentEditLimitEnabled: s.incidentEditLimitEnabled ?? false,
    incidentDetailsEditableMinutes: s.incidentDetailsEditableMinutes ?? 60,
    incidentDisplayLimitEnabled: s.incidentDisplayLimitEnabled ?? false,
    incidentDisplayHours: s.incidentDisplayHours ?? 12,
    incidentSeveritySettings: mergeIncidentSeveritySettings(s.incidentSeveritySettings ?? []),
  }
}

function clampInt(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Number.isFinite(n) ? Math.round(n) : min))
}

export function GeneralSettingsIncidentManagementPanel() {
  const canUpdate = useAuthStore(s => s.can('lookups.manage'))
  const { data: settingsData, isLoading: loading, error: queryError } = useGeneralSettings()
  const updateMutation = useUpdateGeneralSettings()
  const [draft, setDraft] = React.useState<IncidentDraft>(DEFAULTS)
  const saving = updateMutation.isPending
  const error =
    queryError instanceof ApiError
      ? queryError.message
      : queryError
        ? 'Could not load incident management settings.'
        : null

  React.useEffect(() => {
    if (settingsData) setDraft(toDraft(settingsData))
  }, [settingsData])

  const patch = (p: Partial<IncidentDraft>) => setDraft(d => ({ ...d, ...p }))

  async function onSave() {
    if (!canUpdate) return
    try {
      const updated = await updateMutation.mutateAsync({
        ...draft,
        incidentDetailsEditableMinutes: clampInt(draft.incidentDetailsEditableMinutes, 1, 10080),
        incidentDisplayHours: clampInt(draft.incidentDisplayHours, 1, 8760),
      })
      setDraft(toDraft(updated))
      toastSuccess('Saved', 'Incident management settings updated.')
    } catch (e) {
      toastApiError(e, 'Save failed')
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6" data-testid="general-settings-incident-management-panel">
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <GeneralSettingsCard title="Incidents in the Care app">
          <SettingsRow label="Limit how long carers can change their report" hint={TOOLTIPS.editLimit}>
            <SettingsNoYesToggle
              value={draft.incidentEditLimitEnabled}
              onChange={v => patch({ incidentEditLimitEnabled: v })}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
            <span>Carers can change it for</span>
            <Input
              type="number"
              min={1}
              max={10080}
              className="h-9 w-20 text-center tabular-nums"
              value={draft.incidentDetailsEditableMinutes}
              disabled={!canUpdate || !draft.incidentEditLimitEnabled}
              onChange={e => patch({ incidentDetailsEditableMinutes: Number.parseInt(e.target.value, 10) || 1 })}
              aria-label="Minutes incident details remain editable"
            />
            <span>minutes after reporting it</span>
          </div>

          <SettingsRow label="Limit how long closed incidents stay in the carer’s list" hint={TOOLTIPS.displayLimit}>
            <SettingsNoYesToggle
              value={draft.incidentDisplayLimitEnabled}
              onChange={v => patch({ incidentDisplayLimitEnabled: v })}
              disabled={!canUpdate}
            />
          </SettingsRow>
          <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
            <span>Closed incidents stay for</span>
            <Input
              type="number"
              min={1}
              max={8760}
              className="h-9 w-20 text-center tabular-nums"
              value={draft.incidentDisplayHours}
              disabled={!canUpdate || !draft.incidentDisplayLimitEnabled}
              onChange={e => patch({ incidentDisplayHours: Number.parseInt(e.target.value, 10) || 1 })}
              aria-label="Hours closed incidents remain displayed"
            />
            <span>hours after closing</span>
          </div>
        </GeneralSettingsCard>

        <GeneralSettingsCard title="Severity">
          <p className="text-xs text-muted-foreground">
            The levels are fixed, for filters and audit. No hides a level on the carer’s Report an incident form.{' '}
            <SettingsHint text="Yes shows this level on the carer Report an incident form." />
          </p>
          {draft.incidentSeveritySettings.map(row => (
            <SettingsRow key={row.key} label={row.label}>
              <SettingsNoYesToggle
                value={row.required}
                onChange={v =>
                  patch({
                    incidentSeveritySettings: draft.incidentSeveritySettings.map(t =>
                      t.key === row.key ? { ...t, required: v } : t,
                    ),
                  })
                }
                disabled={!canUpdate}
              />
            </SettingsRow>
          ))}
        </GeneralSettingsCard>

        <GeneralSettingsCard title="Not set here">
          <SettingsMovedNote title="Incident types and who was informed">
            The Care app offers the same categories and “who was informed” list as the office’s Raise incident form.
          </SettingsMovedNote>
          <SettingsMovedNote title="Status of a new incident">
            Every incident starts as Reported and moves on when a manager starts the review.
          </SettingsMovedNote>
        </GeneralSettingsCard>
      </div>

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => setDraft(settingsData ? toDraft(settingsData) : DEFAULTS)}
          disabled={saving}
        >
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
