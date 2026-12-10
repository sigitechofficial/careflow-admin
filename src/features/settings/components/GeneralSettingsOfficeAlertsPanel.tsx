import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { GeneralSettingsCard, SettingsNoYesToggle } from '@/features/settings/components/GeneralSettingsCard'
import { useAuthStore } from '@/features/auth/store'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { useOrganisationDisplayFormat } from '@/shared/context/organisation-display-format.context'
import { dayKeyFromInstant } from '@/shared/lib/operational-day.util'

/** One office alert kind (GET /settings/notification-kinds). */
export type NotificationKindSettingRow = {
  kind: string
  label: string
  group: string
  description: string
  safetyCritical: boolean
  enabled: boolean
  isDefault: boolean
  reason: string | null
  updatedAt: string | null
  updatedByName: string | null
  /** Numbers this alert takes (e.g. hours before), with the organisation's values. */
  params?: Array<{ key: string; label: string; min: number; max: number; value: number }>
}

const KEY = ['settings', 'notification-kinds'] as const
const MIN_REASON = 10

async function fetchKinds() {
  const res = await apiJson<ApiEnvelope<NotificationKindSettingRow[]>>('/settings/notification-kinds', { method: 'GET' })
  return res.data
}

async function patchKind(kind: string, enabled: boolean, reason?: string, config?: Record<string, number>) {
  await apiJson(`/settings/notification-kinds/${encodeURIComponent(kind)}`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled, ...(reason ? { reason } : {}), ...(config ? { config } : {}) }),
  })
}

/** One number setting of an alert (e.g. "Hours before the visit"), saved on its own. */
function KindParam({
  row,
  param,
  disabled,
  onSave,
}: {
  row: NotificationKindSettingRow
  param: NonNullable<NotificationKindSettingRow['params']>[number]
  disabled: boolean
  onSave: (value: number) => void
}) {
  const [value, setValue] = React.useState(String(param.value))
  React.useEffect(() => setValue(String(param.value)), [param.value])
  const n = Number(value)
  const valid = Number.isFinite(n) && n >= param.min && n <= param.max
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <label className="text-xs text-muted-foreground" htmlFor={`param-${row.kind}-${param.key}`}>
        {param.label}
      </label>
      <Input
        id={`param-${row.kind}-${param.key}`}
        type="number"
        min={param.min}
        max={param.max}
        className="h-8 w-24"
        value={value}
        disabled={disabled}
        onChange={e => setValue(e.target.value)}
      />
      <Button size="sm" variant="outline" disabled={disabled || !valid || n === param.value} onClick={() => onSave(n)}>
        Save
      </Button>
      {!valid ? <span className="text-xs text-destructive">Between {param.min} and {param.max}</span> : null}
    </div>
  )
}

const GROUP_ORDER = ['Urgent', 'Visits', 'Safeguarding', 'Approvals', 'People', 'Care records']

/**
 * Settings › General › Alerts: which office alerts the organisation receives in the bell.
 * Safety alerts can only be switched off by a Manager or above, with a written reason (the API
 * enforces both and audits every change).
 */
export function GeneralSettingsOfficeAlertsPanel() {
  const canUpdate = useAuthStore(s => s.can('lookups.manage') || s.can('settings.general.update'))
  const { formatDate, formatTime } = useOrganisationDisplayFormat()
  const qc = useQueryClient()
  const { data, isLoading, error } = useQuery({ queryKey: KEY, queryFn: fetchKinds })
  const [pendingOff, setPendingOff] = React.useState<string | null>(null)
  const [reason, setReason] = React.useState('')

  const mutation = useMutation({
    mutationFn: (v: { kind: string; enabled: boolean; reason?: string; config?: Record<string, number> }) =>
      patchKind(v.kind, v.enabled, v.reason, v.config),
    onSuccess: (_d, v) => {
      void qc.invalidateQueries({ queryKey: KEY })
      setPendingOff(null)
      setReason('')
      toastSuccess(v.config ? 'Alert setting saved' : v.enabled ? 'Alert turned on' : 'Alert turned off')
    },
    onError: e => toastApiError(e, 'Could not change the alert'),
  })

  const onToggle = (row: NotificationKindSettingRow, enabled: boolean) => {
    if (!canUpdate) return
    if (!enabled && row.safetyCritical) {
      setPendingOff(row.kind)
      setReason('')
      return
    }
    mutation.mutate({ kind: row.kind, enabled })
  }

  if (isLoading) {
    return (
      <GeneralSettingsCard title="Office alerts">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading…
        </p>
      </GeneralSettingsCard>
    )
  }
  if (error || !data) {
    return (
      <GeneralSettingsCard title="Office alerts">
        <p className="text-sm text-destructive">Could not load the office alerts.</p>
      </GeneralSettingsCard>
    )
  }

  const groups = GROUP_ORDER.map(g => ({ group: g, rows: data.filter(r => r.group === g) })).filter(g => g.rows.length)

  return (
    <GeneralSettingsCard title="Office alerts">
      <p className="text-xs text-muted-foreground">
        Which alerts the office receives in the bell. An alert closes itself when what it reports is no longer true
        (for example, a late visit once someone checks in). Safety alerts can only be turned off by a Manager or
        above, with a reason; every change is recorded in the audit log.
      </p>
      {groups.map(({ group, rows }) => (
        <div key={group} className="space-y-2" data-testid={`office-alerts-group-${group}`}>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group}</h4>
          {rows.map(row => (
            <div key={row.kind} className="rounded-md border border-border px-3 py-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium">
                    {row.label}
                    {row.safetyCritical ? (
                      <span className="ml-2 rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium text-destructive">
                        Safety alert
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted-foreground">{row.description}</p>
                  {!row.isDefault && row.updatedAt ? (
                    <p className="text-[11px] text-muted-foreground">
                      {row.enabled ? 'Turned on' : 'Turned off'}
                      {row.updatedByName ? ` by ${row.updatedByName}` : ''} on {formatDate(dayKeyFromInstant(row.updatedAt))} at {formatTime(row.updatedAt)}
                      {row.reason ? `: ${row.reason}` : ''}
                    </p>
                  ) : null}
                </div>
                <SettingsNoYesToggle
                  value={pendingOff === row.kind ? false : row.enabled}
                  onChange={v => onToggle(row, v)}
                  disabled={!canUpdate || mutation.isPending}
                  labelOff="OFF"
                  labelOn="ON"
                />
              </div>
              {(row.params ?? []).map(param => (
                <KindParam
                  key={param.key}
                  row={row}
                  param={param}
                  disabled={!canUpdate || mutation.isPending}
                  onSave={value => mutation.mutate({ kind: row.kind, enabled: row.enabled, config: { [param.key]: value } })}
                />
              ))}
              {pendingOff === row.kind ? (
                <div className="mt-2 space-y-2 rounded-md bg-muted/40 p-2">
                  <label className="text-xs font-medium" htmlFor={`reason-${row.kind}`}>
                    Why turn off this safety alert? (Manager or above)
                  </label>
                  <Input
                    id={`reason-${row.kind}`}
                    value={reason}
                    maxLength={500}
                    onChange={e => setReason(e.target.value)}
                    placeholder="e.g. Covered by the on-call rota while the branch is closed"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={reason.trim().length < MIN_REASON || mutation.isPending}
                      onClick={() => mutation.mutate({ kind: row.kind, enabled: false, reason: reason.trim() })}
                    >
                      Turn off
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setPendingOff(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ))}
    </GeneralSettingsCard>
  )
}
