import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { useNotificationPreferences } from '@/features/notifications/hooks/useNotificationPreferences'
import { Button } from '@/shared/ui/button'
import { Switch } from '@/shared/ui/toggle-controls'
import { DialogFooter } from '@/shared/ui/dialog'
import { cn } from '@/shared/lib/utils'
import type { NotificationPreferenceRow } from '@/features/notifications/types/notification.types'
import {
  useNotificationKindPreferences,
  type NotificationKindPreferenceRow,
} from '@/features/notifications/hooks/useNotificationKindPreferences'

/** Plain names for the remaining notification types (never the raw code). */
const TYPE_LABEL: Record<string, string> = {
  COMPLIANCE_EXPIRING: 'Staff documents expiring',
  COMPLIANCE_EXPIRED: 'Staff documents expired',
  EMPLOYEE_DOCUMENT_UPLOADED: 'Documents uploaded from the Care app',
  EMPLOYEE_STATUS_CHANGED: 'Staff status changes',
  SERVICE_USER_UPDATED: 'Service user changes (flash messages)',
  CARE_PLAN_REVIEW_DUE: 'Care plan reviews due',
  MEDICATION_ALERT: 'Medication alerts',
  INCIDENT_REPORTED: 'Incidents',
  SCHEDULE_UNALLOCATED_VISIT: 'Other rota messages',
  REPORT_READY: 'Reports ready',
  SECURITY_ALERT: 'Security messages',
  SYSTEM_MESSAGE: 'Requests and general messages',
  APPOINTMENT_REMINDER: 'Appointment reminders',
  GP_APPOINTMENT_REMINDER: 'GP appointment reminders',
  HOSPITAL_APPOINTMENT_REMINDER: 'Hospital appointment reminders',
  CARE_REVIEW_REMINDER: 'Care review reminders',
  MEDICATION_REVIEW_REMINDER: 'Medication review reminders',
  ASSESSMENT_DUE_REMINDER: 'Assessment reviews due',
  BIRTHDAY_REMINDER: 'Birthdays',
  HR_APPLICATION_RECEIVED: 'New job applications',
  HR_CANDIDATE_SHORTLISTED: 'Candidates shortlisted',
  HR_INTERVIEW_SCHEDULED: 'Interviews arranged',
  HR_OFFER_ACCEPTED: 'Offers accepted',
  SUPERVISION_DUE: 'Supervisions due',
  POLICY_ACKNOWLEDGEMENT_DUE: 'Policies to read',
  POLICY_ACKNOWLEDGEMENT_SUMMARY: 'Policy reading summaries',
}

function formatTypeLabel(type: string) {
  return (
    TYPE_LABEL[type] ??
    type
      .toLowerCase()
      .split('_')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
  )
}

function Toggle({
  id,
  label,
  checked,
  disabled,
  onChange,
}: {
  id: string
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <Switch
        id={id}
        checked={checked}
        size="sm"
        className="data-[state=checked]:bg-primary data-[state=unchecked]:bg-input"
        onCheckedChange={(v: boolean) => onChange(v)}
        disabled={disabled}
      />
      <label
        htmlFor={id}
        className={cn('select-none text-xs', disabled ? 'cursor-not-allowed text-muted-foreground' : 'cursor-pointer text-foreground')}
      >
        {label}
      </label>
    </div>
  )
}

/** Office alerts, one row per alert: bell, sound, and (for visit alerts) email and text. */
function KindRows({
  rows,
  onPatch,
}: {
  rows: NotificationKindPreferenceRow[]
  onPatch: (kind: string, patch: Partial<NotificationKindPreferenceRow>) => void
}) {
  const groups = ['Urgent', 'Visits', 'Safeguarding', 'Approvals', 'People', 'Care records']
    .map(g => ({ g, items: rows.filter(r => r.group === g) }))
    .filter(x => x.items.length)
  return (
    <div className="space-y-3">
      {groups.map(({ g, items }) => (
        <div key={g} className="space-y-1.5" data-testid={`kind-prefs-${g}`}>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{g}</p>
          {items.map(r => (
            <div key={r.kind} className="rounded-lg border border-border bg-background px-3 py-2.5">
              <p className="text-sm font-medium">
                {r.label}
                {r.safetyCritical ? (
                  <span className="ml-2 rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium text-destructive">Safety alert</span>
                ) : null}
                {!r.organisationEnabled ? (
                  <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">Off for everyone</span>
                ) : null}
              </p>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                <Toggle
                  id={`k-bell-${r.kind}`}
                  label={r.safetyCritical ? 'Bell (always on)' : 'Bell'}
                  checked={r.inAppEnabled}
                  disabled={r.safetyCritical}
                  onChange={v => onPatch(r.kind, v ? { inAppEnabled: true } : { inAppEnabled: false, soundEnabled: false })}
                />
                <Toggle
                  id={`k-snd-${r.kind}`}
                  label="Sound"
                  checked={r.soundEnabled}
                  disabled={!r.inAppEnabled}
                  onChange={v => onPatch(r.kind, { soundEnabled: v })}
                />
                {r.channels.includes('EMAIL') ? (
                  <Toggle id={`k-mail-${r.kind}`} label="Email" checked={r.emailEnabled} onChange={v => onPatch(r.kind, { emailEnabled: v })} />
                ) : null}
                {r.channels.includes('TEXT') ? (
                  <Toggle id={`k-sms-${r.kind}`} label="Text" checked={r.smsEnabled} onChange={v => onPatch(r.kind, { smsEnabled: v })} />
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

type Props = {
  enabled?: boolean
  onDone?: () => void
  className?: string
}

export function NotificationPreferencesPanel({ enabled = true, onDone, className }: Props) {
  const { data, isLoading, error, updatePreferences, updating } = useNotificationPreferences({ enabled })
  const kinds = useNotificationKindPreferences({ enabled })
  const [local, setLocal] = React.useState<NotificationPreferenceRow[] | null>(null)
  const [localKinds, setLocalKinds] = React.useState<NotificationKindPreferenceRow[] | null>(null)

  React.useEffect(() => {
    if (data) setLocal(data.map(r => ({ ...r })))
  }, [data])
  React.useEffect(() => {
    if (kinds.data) setLocalKinds(kinds.data.map(r => ({ ...r })))
  }, [kinds.data])

  const kindRows = localKinds ?? kinds.data ?? []
  const patchKind = (kind: string, patch: Partial<NotificationKindPreferenceRow>) =>
    setLocalKinds(prev => (prev ?? kinds.data ?? []).map(r => (r.kind === kind ? { ...r, ...patch } : r)))

  const rows = local ?? data ?? []

  const patchRow = (type: string, patch: Partial<NotificationPreferenceRow>) => {
    setLocal(prev => {
      const base = prev ?? data ?? []
      return base.map(r => (r.type === type ? { ...r, ...patch } : r))
    })
  }

  const onSave = async () => {
    if (local) await updatePreferences(local)
    if (localKinds) await kinds.updateKindPreferences(localKinds)
    onDone?.()
  }

  if (isLoading && !rows.length) {
    return (
      <div className={cn('flex flex-1 flex-col items-center justify-center gap-2 py-16', className)}>
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground">Loading preferences…</p>
      </div>
    )
  }
  if (error) {
    return (
      <div className={cn('flex flex-1 flex-col items-center justify-center px-6 py-12', className)}>
        <p className="text-center text-sm text-destructive">Could not load preferences.</p>
      </div>
    )
  }

  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', className)}>
      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-3"
        role="list"
        aria-label="Notification types"
      >
        {kindRows.length ? (
          <div className="mb-4 space-y-2">
            <p className="text-sm font-semibold">Alerts</p>
            <p className="text-xs text-muted-foreground">
              Safety alerts always show in the bell; you can turn their sound, email or text off. Texts go to the mobile
              number on your staff record. An alert switched off for everyone is managed in Settings › Alerts.
            </p>
            <KindRows rows={kindRows} onPatch={patchKind} />
          </div>
        ) : null}
        <p className="mb-2 text-sm font-semibold">Other notifications</p>
        <div className="space-y-2.5 pb-1">
          {rows.map(row => (
            <div
              key={row.type}
              role="listitem"
              className="flex flex-col gap-3 rounded-lg border border-border bg-background px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-semibold leading-snug text-foreground">{formatTypeLabel(row.type)}</p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2 sm:justify-end">
                <div className="flex items-center gap-2.5">
                  <Switch
                    id={`inapp-${row.type}`}
                    checked={row.inAppEnabled}
                    size="sm"
                    className="data-[state=checked]:bg-primary data-[state=unchecked]:bg-input"
                    onCheckedChange={(v: boolean) =>
                      patchRow(row.type, v ? { inAppEnabled: true } : { inAppEnabled: false, soundEnabled: false })
                    }
                  />
                  <label
                    htmlFor={`inapp-${row.type}`}
                    className="cursor-pointer select-none text-sm text-foreground"
                  >
                    In-app
                  </label>
                </div>
                <div className="flex items-center gap-2.5">
                  <Switch
                    id={`snd-${row.type}`}
                    checked={row.soundEnabled}
                    size="sm"
                    className="data-[state=checked]:bg-primary data-[state=unchecked]:bg-input"
                    onCheckedChange={(v: boolean) => patchRow(row.type, { soundEnabled: v })}
                    disabled={!row.inAppEnabled}
                  />
                  <label
                    htmlFor={`snd-${row.type}`}
                    className={cn(
                      'select-none text-sm',
                      row.inAppEnabled ? 'cursor-pointer text-foreground' : 'cursor-not-allowed text-muted-foreground',
                    )}
                  >
                    Sound
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <DialogFooter className="shrink-0 gap-2 border-t border-border bg-muted/20 px-6 py-4 sm:gap-3">
        <Button type="button" variant="outline" size="default" className="min-w-[5.5rem]" onClick={() => onDone?.()}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="default"
          size="default"
          className="min-w-[5.5rem]"
          disabled={updating || kinds.updatingKinds || (!local && !localKinds)}
          onClick={() => void onSave()}
        >
          {updating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Saving…
            </>
          ) : (
            'Save'
          )}
        </Button>
      </DialogFooter>
    </div>
  )
}
