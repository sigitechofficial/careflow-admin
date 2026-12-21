import type { ReactNode } from 'react'
import type { OrganisationSignInSecuritySettings } from '@/features/settings/types'
import { GeneralSettingsCard, SettingsNoYesToggle, SettingsRow } from '@/features/settings/components/GeneralSettingsCard'

const CHOICES = {
  attempts: [3, 5, 10, 15, 20],
  minutes: [5, 15, 30, 60, 240, 1440],
  days: [0, 1, 7, 14, 30],
}
const minutesLabel = (n: number) =>
  n % 60 === 0 ? (n === 60 ? '1 hour' : `${n / 60} hours`) : `${n} minutes`

function ChoiceRow<T extends string | number>({
  field,
  label,
  hint,
  value,
  options,
  onChange,
  disabled,
}: {
  field: string
  label: string
  hint?: string
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (v: T) => void
  disabled: boolean
}) {
  return (
    <SettingsRow field={field} label={<label htmlFor={field}>{label}</label>} hint={hint}>
      <select
        id={field}
        className="h-9 w-full max-w-xs rounded-md border border-input bg-background px-2 text-sm"
        value={value}
        disabled={disabled}
        onChange={e => {
          const picked = options.find(o => String(o.value) === e.target.value)
          if (picked) onChange(picked.value)
        }}
      >
        {options.map(o => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </SettingsRow>
  )
}

/** The usual choices, and the saved value when it is something else. */
const numbers = (usual: number[], saved: number, label: (n: number) => string) =>
  [...new Set([...usual, saved])].sort((a, b) => a - b).map(value => ({ value, label: label(value) }))

/** SEC-1: General settings › Critical Information › Sign-in security. */
export function SignInSecurityCard({
  value,
  onChange,
  disabled,
  children,
}: {
  value: OrganisationSignInSecuritySettings
  onChange: (patch: Partial<OrganisationSignInSecuritySettings>) => void
  disabled: boolean
  children?: ReactNode
}) {
  const on = value.twoStepMode !== 'OFF'
  return (
    <GeneralSettingsCard title="Sign-in security">
      <SettingsRow
        field="signInLockEnabled"
        label="Lock an account after too many failed sign-ins"
        hint={
          'Stops someone guessing a password. Covers office users and temporary inspectors.\nAnother office user can unlock the account in Roles & permissions › Office users, or the person can choose a new password with Forgot password.'
        }
      >
        <SettingsNoYesToggle value={value.lockEnabled} onChange={v => onChange({ lockEnabled: v })} disabled={disabled} />
      </SettingsRow>
      {value.lockEnabled ? (
        <>
          <ChoiceRow
            field="signInLockAfterAttempts"
            label="Failed sign-ins before it locks"
            value={value.lockAfterAttempts}
            options={numbers(CHOICES.attempts, value.lockAfterAttempts, String)}
            onChange={v => onChange({ lockAfterAttempts: v })}
            disabled={disabled}
          />
          <ChoiceRow
            field="signInLockMinutes"
            label="Locked for"
            value={value.lockMinutes}
            options={numbers(CHOICES.minutes, value.lockMinutes, minutesLabel)}
            onChange={v => onChange({ lockMinutes: v })}
            disabled={disabled}
          />
          <SettingsRow
            field="signInLockEmailPerson"
            label="Email the person when their account is locked"
            hint="So they know if someone else is trying to sign in as them. Temporary inspectors have no email, so they aren’t emailed."
          >
            <SettingsNoYesToggle
              value={value.lockEmailPerson}
              onChange={v => onChange({ lockEmailPerson: v })}
              disabled={disabled}
            />
          </SettingsRow>
        </>
      ) : (
        <p className="text-xs text-destructive">
          Nothing stops someone trying passwords again and again. We recommend leaving this on.
        </p>
      )}
      <ChoiceRow
        field="twoStepMode"
        label="Two-step sign-in"
        hint={
          'Office users enter a code as well as their password.\nAdmins and managers: Super Admin, Admin, Branch Admin, Registered Manager and Manager.\nTemporary inspectors are never asked for a code.'
        }
        value={value.twoStepMode}
        options={[
          { value: 'OFF', label: 'Off' },
          { value: 'ADMINS_AND_MANAGERS', label: 'Admins and managers' },
          { value: 'EVERYONE', label: 'Everyone in the office' },
        ]}
        onChange={v => onChange({ twoStepMode: v })}
        disabled={disabled}
      />
      {on ? (
        <>
          <SettingsRow
            field="twoStepEmailCodes"
            label="Allow codes by email"
            hint={
              'Yes: people without an authenticator app get their code by email.\nNo: everyone must use an authenticator app. Anyone without one sets it up the next time they sign in.'
            }
          >
            <SettingsNoYesToggle
              value={value.twoStepEmailCodes}
              onChange={v => onChange({ twoStepEmailCodes: v })}
              disabled={disabled}
            />
          </SettingsRow>
          <ChoiceRow
            field="twoStepTrustedDeviceDays"
            label="Remember a device"
            hint="How long someone can choose not to be asked for a code again on the same device. Their password is still needed. Changing a password forgets their devices."
            value={value.twoStepTrustedDeviceDays}
            options={numbers(CHOICES.days, value.twoStepTrustedDeviceDays, n =>
              n === 0 ? 'Never: always ask' : n === 1 ? '1 day' : `${n} days`,
            )}
            onChange={v => onChange({ twoStepTrustedDeviceDays: v })}
            disabled={disabled}
          />
          <p className="text-xs text-muted-foreground">
            It starts the next time each person signs in. Have at least two Super Admins: if the only one loses their phone and
            recovery codes, someone with access to your server has to let them back in.
          </p>
        </>
      ) : null}
      {children}
    </GeneralSettingsCard>
  )
}
