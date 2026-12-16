import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { ApiError } from '@/shared/api/api-client'
import {
  type OrganisationCriticalInformationSettings,
  type OrganisationGeneralSettings,
  type OrganisationSignInSecuritySettings,
} from '@/features/settings/types'
import {
  useGeneralSettings,
  useUpdateGeneralSettings,
} from '@/features/settings/hooks/useGeneralSettings'
import { toastApiError, toastError, toastSuccess } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/button'
import { MultiSelect } from '@/shared/ui/multi-select'
import {
  GeneralSettingsCard,
  SettingsHint,
  SettingsNoYesToggle,
  SettingsRow,
} from '@/features/settings/components/GeneralSettingsCard'
import {
  CRITICAL_INFORMATION_TOOLTIPS,
  criticalInformationSettingsToPayload,
  DEFAULT_CRITICAL_INFORMATION_SETTINGS,
  EMERGENCY_LOCKDOWN_DESCRIPTION,
  LOCKDOWN_ROLE_OPTIONS,
  lockdownRoleNames,
} from '@/features/settings/critical-information/critical-information-settings-defaults'
import { signInSecuritySettingsToPayload } from '@/features/settings/critical-information/sign-in-security-settings'
import { SignInSecurityCard } from '@/features/settings/components/SignInSecurityCard'
import { useAuthStore } from '@/features/auth/store'

function toDraft(s: OrganisationGeneralSettings): OrganisationCriticalInformationSettings {
  return s.criticalInformationSettings ?? DEFAULT_CRITICAL_INFORMATION_SETTINGS
}

export function GeneralSettingsCriticalInformationPanel() {
  const canUpdate = useAuthStore(s => s.can('lookups.manage'))
  const canChangeSignIn = useAuthStore(s => s.can('settings.general.update'))
  const [signIn, setSignIn] = React.useState<OrganisationSignInSecuritySettings | null>(null)
  const { data: settingsData, isLoading: loading, error: queryError } = useGeneralSettings()
  const updateMutation = useUpdateGeneralSettings()
  const [saved, setSaved] = React.useState<OrganisationCriticalInformationSettings | null>(null)
  const [draft, setDraft] = React.useState<OrganisationCriticalInformationSettings>(
    DEFAULT_CRITICAL_INFORMATION_SETTINGS,
  )
  const saving = updateMutation.isPending
  const error =
    queryError instanceof ApiError
      ? queryError.message
      : queryError
        ? 'Could not load critical information settings.'
        : null

  React.useEffect(() => {
    if (settingsData) {
      const d = toDraft(settingsData)
      setSignIn(settingsData.signInSecuritySettings ?? null)
      setSaved(structuredClone(d))
      setDraft(structuredClone(d))
    }
  }, [settingsData])

  function patch(p: Partial<OrganisationCriticalInformationSettings>) {
    setDraft(d => ({ ...d, ...p }))
  }

  async function onSave() {
    if (!canUpdate) return
    if (draft.lockdownWebRoles && draft.lockdownWebRoles.length === 0) {
      toastError('Not saved', 'Choose at least one role, or nobody could sign in to the website during a lockdown.')
      return
    }
    try {
      const updated = await updateMutation.mutateAsync({
        ...criticalInformationSettingsToPayload(draft),
        ...(signIn && canChangeSignIn ? signInSecuritySettingsToPayload(signIn) : {}),
      })
      const d = toDraft(updated)
      setSignIn(updated.signInSecuritySettings ?? null)
      setSaved(structuredClone(d))
      setDraft(structuredClone(d))
      toastSuccess('Saved', 'Critical information settings updated.')
    } catch (e) {
      toastApiError(e, 'Save failed')
    }
  }

  function onReset() {
    setSignIn(settingsData?.signInSecuritySettings ?? null)
    if (saved) setDraft(structuredClone(saved))
    else setDraft(structuredClone(DEFAULT_CRITICAL_INFORMATION_SETTINGS))
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const memorableAnswer = (
    <SettingsRow
      field="criticalMemorableAnswerRequired"
      label="Memorable answer required"
      hint={CRITICAL_INFORMATION_TOOLTIPS.memorableAnswerRequired}
    >
      <SettingsNoYesToggle
        value={draft.memorableAnswerRequired}
        onChange={v => patch({ memorableAnswerRequired: v })}
        disabled={!canUpdate}
      />
    </SettingsRow>
  )

  return (
    <div className="space-y-6" data-testid="general-settings-critical-information-panel">
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <GeneralSettingsCard title="Core Operation">
            <SettingsRow field="criticalGenerateActions" label="Generate actions" hint={CRITICAL_INFORMATION_TOOLTIPS.generateActions}>
              <SettingsNoYesToggle
                value={draft.generateActions}
                onChange={v => patch({ generateActions: v })}
                disabled={!canUpdate}
              />
            </SettingsRow>
          </GeneralSettingsCard>

          {signIn ? (
            <SignInSecurityCard
              value={signIn}
              onChange={p => setSignIn(v => (v ? { ...v, ...p } : v))}
              disabled={!canUpdate || !canChangeSignIn}
            >
              {memorableAnswer}
            </SignInSecurityCard>
          ) : (
            <GeneralSettingsCard title="Sign-in security">{memorableAnswer}</GeneralSettingsCard>
          )}
        </div>

        <GeneralSettingsCard title="Emergency lockdown">
          <p className="text-sm leading-relaxed text-muted-foreground">{EMERGENCY_LOCKDOWN_DESCRIPTION}</p>
          <SettingsRow field="criticalLockdownWebAccess"
            label={`Lock down the website (${lockdownRoleNames(draft.lockdownWebRoles)} can still sign in)`}
            hint={CRITICAL_INFORMATION_TOOLTIPS.lockdownWebAccess}
          >
            <SettingsNoYesToggle
              value={draft.lockdownWebAccess}
              onChange={v => patch({ lockdownWebAccess: v })}
              disabled={!canUpdate}
            />
          </SettingsRow>
          {draft.lockdownWebRoles ? (
            <div className="space-y-2" data-testid="lockdown-web-roles">
              <p className="flex items-center gap-2 text-sm text-foreground">
                Roles that can sign in during a lockdown
                <SettingsHint text={CRITICAL_INFORMATION_TOOLTIPS.lockdownWebRoles} />
              </p>
              <MultiSelect
                options={[...LOCKDOWN_ROLE_OPTIONS]}
                value={draft.lockdownWebRoles}
                onChange={ids => patch({ lockdownWebRoles: ids })}
                placeholder="Search roles…"
                disabled={!canUpdate}
              />
              {draft.lockdownWebRoles.length === 0 ? (
                <p className="text-xs text-destructive" role="alert">
                  Choose at least one role, or nobody could sign in to the website during a lockdown.
                </p>
              ) : null}
            </div>
          ) : null}
          <SettingsRow field="criticalLockdownCareAppAccess"
            label="Lock down the Care app"
            hint={CRITICAL_INFORMATION_TOOLTIPS.lockdownCareAppAccess}
          >
            <SettingsNoYesToggle
              value={draft.lockdownCareAppAccess}
              onChange={v => patch({ lockdownCareAppAccess: v })}
              disabled={!canUpdate}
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
