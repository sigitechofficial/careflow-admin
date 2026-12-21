import * as React from 'react'
import { useAuthStore } from '@/features/auth/store'
import { useEmployeeLookups } from '@/features/employees/hooks/useEmployees'
import { SettingsHint } from '@/features/settings/components/GeneralSettingsCard'
import { useSetRotaBoardHiddenRoles } from '@/features/settings/hooks/useRotaBoardRoles'
import { Button } from '@/shared/ui/button'
import { MultiSelect } from '@/shared/ui/multi-select'

/** S-3: which staff roles are rows on the rota board. Saved on its own, with its own button. */
export function RotaBoardRolesSetting() {
  const canManage = useAuthStore(s => s.can('lookups.manage'))
  const lookups = useEmployeeLookups()
  const roles = React.useMemo(() => lookups.data?.roles ?? [], [lookups.data?.roles])
  const saved = React.useMemo(() => roles.filter(r => r.showOnRotaBoard !== false).map(r => r.id), [roles])
  const [draft, setDraft] = React.useState<string[] | null>(null)
  const shown = draft ?? saved
  const changed = draft !== null && [...draft].sort().join() !== [...saved].sort().join()

  const save = useSetRotaBoardHiddenRoles()
  const saveRoles = () =>
    save.mutate(roles.filter(r => !shown.includes(r.id)).map(r => r.id), { onSuccess: () => setDraft(null) })

  return (
    <div className="space-y-2" data-setting-row data-testid="rota-board-roles">
      <div className="flex items-center gap-2 text-sm text-foreground">
        <span>Roles shown on the rota board</span>
        <SettingsHint text="Staff with other roles, such as office staff, are not listed as rows to drop visits on. Anyone with a visit that day is always shown, and they can still be chosen in the visit’s carer list." />
      </div>
      <MultiSelect
        options={roles.map(r => ({ value: r.id, label: r.name }))}
        value={shown}
        onChange={setDraft}
        placeholder={lookups.isLoading ? 'Loading roles…' : 'Choose roles'}
        searchPlaceholder="Search roles…"
        disabled={!canManage || lookups.isLoading || save.isPending}
      />
      {changed ? (
        <div className="flex gap-2">
          <Button type="button" size="sm" disabled={save.isPending} onClick={saveRoles}>
            {save.isPending ? 'Saving…' : 'Save roles'}
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={save.isPending} onClick={() => setDraft(null)}>
            Cancel
          </Button>
        </div>
      ) : null}
    </div>
  )
}
