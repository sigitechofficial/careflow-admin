import * as React from 'react'
import { cn } from '@/shared/lib/utils'
import { FormField } from '@/shared/ui/form-field'
import { Input } from '@/shared/ui/input'
import { Combobox, type ComboboxOption } from '@/shared/ui/combobox'
import { useEmployees } from '@/features/employees/hooks/useEmployees'
import { useServiceUsers } from '@/features/service-users/hooks/useServiceUsers'
import {
  INCIDENT_REPORTER_TYPES,
  OFFICE_REPORT_CHANNELS,
  RELATIONSHIP_SUGGESTIONS,
  REPORT_CHANNEL_LABEL,
  REPORTER_TYPE_HINT,
  REPORTER_TYPE_LABEL,
  type IncidentReporterType,
  type ReporterFormState,
} from '@/features/incidents/incident-reporter'

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring'

type Props = {
  value: ReporterFormState
  onChange: (next: ReporterFormState) => void
  /** The first thing missing (from reporterError). */
  error?: string
}

/**
 * "Who reported it?" on the Raise form: staff, the service user, family or a representative, a
 * professional, a member of the public, or anonymous — and how it reached us. The office user
 * filling in the form is only the recorder.
 */
export function IncidentReporterFields({ value, onChange, error }: Props) {
  const patch = (p: Partial<ReporterFormState>) => onChange({ ...value, ...p })
  const type = value.type

  const [staffSearch, setStaffSearch] = React.useState('')
  const staffQuery = useEmployees({ limit: 50, search: staffSearch || undefined })
  const staffOptions: ComboboxOption[] = React.useMemo(
    () =>
      (staffQuery.data?.rows ?? []).map((r) => ({
        value: r.id,
        label: r.fullName || [r.firstName, r.lastName].filter(Boolean).join(' ') || 'Unnamed',
        description: r.jobTitle?.name ?? undefined,
      })),
    [staffQuery.data],
  )

  const [suSearch, setSuSearch] = React.useState('')
  const suQuery = useServiceUsers({ limit: 50, search: suSearch || undefined }, type === 'SERVICE_USER')
  const suOptions: ComboboxOption[] = React.useMemo(
    () =>
      (suQuery.data?.rows ?? []).map((r) => ({
        value: r.id,
        label: [r.firstName, r.lastName].filter(Boolean).join(' ') || 'Unnamed',
        description: r.serviceUserNumber ?? undefined,
      })),
    [suQuery.data],
  )

  // Relationship / role: the usual answers, plus whatever was typed when it isn't one of them.
  const [relationshipSearch, setRelationshipSearch] = React.useState('')
  const relationshipOptions: ComboboxOption[] = React.useMemo(() => {
    const list = RELATIONSHIP_SUGGESTIONS[type] ?? []
    const opts: ComboboxOption[] = list.map((s) => ({ value: s, label: s }))
    const has = (v: string) => list.some((s) => s.toLowerCase() === v.toLowerCase())
    const typed = relationshipSearch.trim().slice(0, 120)
    if (value.relationship && !has(value.relationship) && value.relationship !== typed) {
      opts.unshift({ value: value.relationship, label: value.relationship })
    }
    if (typed && !has(typed)) opts.unshift({ value: typed, label: typed, description: 'Use what you typed' })
    return opts
  }, [type, relationshipSearch, value.relationship])
  const canUpdate = type === 'SERVICE_USER' || type === 'FAMILY' || type === 'PROFESSIONAL' || type === 'PUBLIC'
  const updateBlocked = type === 'PUBLIC' && !value.contact.trim()

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-foreground">
          Who reported it? <span className="text-destructive">*</span>
        </legend>
        <div role="radiogroup" aria-label="Who reported it?" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {INCIDENT_REPORTER_TYPES.map((t: IncidentReporterType) => {
            const selected = t === type
            return (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => patch({ type: t })}
                className={cn(
                  'rounded-lg border px-3 py-2 text-left transition-colors',
                  selected
                    ? 'border-primary bg-primary/5 ring-1 ring-primary'
                    : 'border-border hover:bg-muted/40',
                )}
              >
                <span className="block text-sm font-medium text-foreground">{REPORTER_TYPE_LABEL[t]}</span>
                <span className="block text-xs text-muted-foreground">{REPORTER_TYPE_HINT[t]}</span>
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">You are recording it on their behalf.</p>
      </fieldset>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {type === 'STAFF' && (
          <FormField label="Staff member" required error={error} hint="Anyone employed — carers, seniors, office staff or managers.">
            <Combobox
              options={staffOptions}
              value={value.employeeId}
              onChange={(id) => patch({ employeeId: id })}
              onSearchChange={setStaffSearch}
              loading={staffQuery.isLoading}
              error={Boolean(error)}
              placeholder="Search staff…"
              searchPlaceholder="Search staff…"
            />
          </FormField>
        )}

        {type === 'SERVICE_USER' && (
          <FormField label="Service user" required error={error}>
            <Combobox
              options={suOptions}
              value={value.serviceUserId}
              onChange={(id) => patch({ serviceUserId: id })}
              onSearchChange={setSuSearch}
              loading={suQuery.isLoading}
              error={Boolean(error)}
              placeholder="Search service user…"
              searchPlaceholder="Search service users…"
            />
          </FormField>
        )}

        {(type === 'FAMILY' || type === 'PROFESSIONAL' || type === 'PUBLIC') && (
          <FormField
            label="Their name"
            htmlFor="reporter-name"
            required={type !== 'PUBLIC'}
            error={error}
            hint={type === 'PUBLIC' ? 'Leave blank if they would not give it.' : undefined}
          >
            <Input
              id="reporter-name"
              value={value.name}
              maxLength={200}
              onChange={(e) => patch({ name: e.target.value })}
              aria-invalid={Boolean(error)}
            />
          </FormField>
        )}

        {(type === 'FAMILY' || type === 'PROFESSIONAL') && (
          <FormField
            label={type === 'FAMILY' ? 'Relationship to the service user' : 'Their role'}
            htmlFor="reporter-relationship"
          >
            <Combobox
              id="reporter-relationship"
              options={relationshipOptions}
              value={value.relationship}
              onChange={(v) => patch({ relationship: v })}
              onSearchChange={setRelationshipSearch}
              placeholder={type === 'FAMILY' ? 'Select relationship…' : 'Select role…'}
              searchPlaceholder="Search or type your own…"
              allowDeselect
            />
          </FormField>
        )}

        {type === 'PROFESSIONAL' && (
          <FormField label="Organisation" htmlFor="reporter-organisation">
            <Input
              id="reporter-organisation"
              value={value.organisation}
              maxLength={200}
              placeholder="e.g. Greenwich Surgery"
              onChange={(e) => patch({ organisation: e.target.value })}
            />
          </FormField>
        )}

        {(type === 'FAMILY' || type === 'PROFESSIONAL' || type === 'PUBLIC') && (
          <FormField label="Phone or email" htmlFor="reporter-contact">
            <Input
              id="reporter-contact"
              value={value.contact}
              maxLength={200}
              onChange={(e) => patch({ contact: e.target.value })}
            />
          </FormField>
        )}

        <FormField label="How was it reported?" htmlFor="reporter-channel">
          <select
            id="reporter-channel"
            value={value.channel}
            onChange={(e) => patch({ channel: e.target.value })}
            className={SELECT_CLASS}
          >
            <option value="">Not recorded</option>
            {OFFICE_REPORT_CHANNELS.map((c) => (
              <option key={c} value={c}>
                {REPORT_CHANNEL_LABEL[c]}
              </option>
            ))}
          </select>
        </FormField>

        {type === 'ANONYMOUS' && (
          <p className="text-sm text-muted-foreground sm:col-span-2">
            Nothing about the person is kept. If this is a whistleblowing concern, follow your whistleblowing policy too.
          </p>
        )}
      </div>

      {canUpdate && (
        <label className={cn('flex items-start gap-2 text-sm', updateBlocked && 'opacity-60')}>
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-input"
            checked={value.wantsUpdate && !updateBlocked}
            disabled={updateBlocked}
            onChange={(e) => patch({ wantsUpdate: e.target.checked })}
          />
          <span>
            <span className="font-medium text-foreground">They want to hear what happens next</span>
            <span className="block text-xs text-muted-foreground">
              {updateBlocked
                ? 'Add a phone number or email first.'
                : 'The manager will see this on the incident so someone gets back to them.'}
            </span>
          </span>
        </label>
      )}
    </div>
  )
}
