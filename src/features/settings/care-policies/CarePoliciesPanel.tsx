import * as React from 'react'
import { Loader2 } from 'lucide-react'
import {
  CARE_POLICY_SOURCE_LABEL,
  useCarePolicies,
  useSaveCarePolicy,
  type CareAlertRouteValue,
  type CarePolicyLevel,
  type CarePolicyRow,
  type IncidentLookbackValue,
  type TaskOutcomeReasonValue,
} from '@/features/settings/api/care-policies.api'
import { ReasonListEditor } from '@/features/settings/care-policies/ReasonListEditor'
import {
  carePolicyValueSummary,
  isTierBelowFloor,
} from '@/features/settings/care-policies/care-policy-summary'
import {
  GeneralSettingsCard,
  SettingsHint,
  SettingsNoYesToggle,
} from '@/features/settings/components/GeneralSettingsCard'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'

/**
 * RC14 care policies for one level: the organisation (Settings › Care policies), a branch or a
 * client. Each rule shows what is in force and where it comes from; a value set here can be
 * removed so it inherits again. Every change is audited by the API.
 */
export function CarePoliciesPanel({
  level,
  scopeId,
  ruleKeys,
  title,
  description,
}: {
  level: CarePolicyLevel
  scopeId?: string | null
  /** X22 / NT1: show only these rules (a settings section for one topic); same save, permissions and audit. */
  ruleKeys?: string[]
  /** With ruleKeys: one card with this title instead of the rule groups. */
  title?: string
  description?: string
}) {
  const query = useCarePolicies(level, scopeId)

  if (query.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading care policies…
      </div>
    )
  }
  if (query.isError || !query.data) {
    return <p className="text-sm text-destructive">Care policies could not be loaded.</p>
  }
  const { groups } = query.data
  const rules = ruleKeys
    ? query.data.rules.filter(r => ruleKeys.includes(r.rule.key))
    : query.data.rules
  if (rules.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No care policies can be set at this level yet.
      </p>
    )
  }
  if (ruleKeys && title) {
    return (
      <div className="space-y-5" data-testid={`care-policies-section-${ruleKeys.join('-').toLowerCase()}`}>
        <GeneralSettingsCard title={title}>
          {description ? <SettingsHint text={description} /> : null}
          {rules.map(row => (
            <CarePolicyRuleRow key={row.rule.key} row={row} level={level} scopeId={scopeId} />
          ))}
        </GeneralSettingsCard>
      </div>
    )
  }
  const byGroup = new Map<string, CarePolicyRow[]>()
  for (const row of rules) {
    byGroup.set(row.rule.group, [...(byGroup.get(row.rule.group) ?? []), row])
  }

  return (
    <div className="space-y-5" data-testid={`care-policies-${level.toLowerCase()}`}>
      {level !== 'ORGANISATION' ? (
        <p className="text-sm text-muted-foreground">
          Anything not set here follows the{' '}
          {level === 'BRANCH' ? 'organisation' : 'branch, then organisation'} setting.
        </p>
      ) : null}
      {[...byGroup.entries()].map(([group, rows]) => (
        <GeneralSettingsCard key={group} title={groups[group] ?? group}>
          {rows.map(row => (
            <CarePolicyRuleRow key={row.rule.key} row={row} level={level} scopeId={scopeId} />
          ))}
        </GeneralSettingsCard>
      ))}
    </div>
  )
}

function CarePolicyRuleRow({
  row,
  level,
  scopeId,
}: {
  row: CarePolicyRow
  level: CarePolicyLevel
  scopeId?: string | null
}) {
  const { rule } = row
  const current = row.isSetHere ? row.ownValue : row.inherited.value
  const [draft, setDraft] = React.useState<unknown>(current)
  React.useEffect(() => setDraft(current), [current])
  const save = useSaveCarePolicy()
  const changed = JSON.stringify(draft) !== JSON.stringify(current)

  const submit = (reset: boolean) => {
    save.mutate(
      { key: rule.key, level, scopeId, value: draft, reset },
      {
        onSuccess: () => toastSuccess(reset ? 'Setting removed' : 'Setting saved', rule.label),
        onError: e => toastApiError(e, 'Setting not saved'),
      },
    )
  }

  return (
    <div
      className="space-y-2 border-b border-border pb-4 last:border-b-0 last:pb-0"
      data-testid={`care-policy-${rule.key}`}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-medium text-foreground">
            {rule.label}
            <SettingsHint text={`${rule.description}\nDefault from ${rule.decision}.`} />
          </p>
          <p className="text-xs text-muted-foreground">
            {row.isSetHere
              ? `Set here. Without it: ${carePolicyValueSummary(rule, row.inherited.value)} (${CARE_POLICY_SOURCE_LABEL[row.inherited.source]}).`
              : `Follows ${CARE_POLICY_SOURCE_LABEL[row.inherited.source]}: ${carePolicyValueSummary(rule, row.inherited.value)}.`}
          </p>
          {rule.appliesWhen ? (
            <p className="text-xs text-warning-foreground">{rule.appliesWhen}</p>
          ) : null}
        </div>
      </div>

      <RuleEditor row={row} value={draft} onChange={setDraft} />

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={save.isPending || (row.isSetHere && !changed)}
          onClick={() => submit(false)}
        >
          {row.isSetHere
            ? 'Save'
            : level === 'ORGANISATION'
              ? 'Save for the organisation'
              : 'Set here'}
        </Button>
        {row.isSetHere ? (
          <Button
            size="sm"
            variant="outline"
            disabled={save.isPending}
            onClick={() => submit(true)}
          >
            {level === 'ORGANISATION' ? 'Back to the default' : 'Remove (follow the level above)'}
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function RuleEditor({
  row,
  value,
  onChange,
}: {
  row: CarePolicyRow
  value: unknown
  onChange: (v: unknown) => void
}) {
  const { rule } = row
  switch (rule.kind) {
    case 'alertRoute': {
      const v = value as CareAlertRouteValue
      return (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1 text-xs text-muted-foreground">
            How the office is told
            <Select value={v.tier} onValueChange={tier => onChange({ ...v, tier })}>
              <SelectTrigger aria-label={`${rule.label}: how the office is told`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {rule.tierOptions.map(o => (
                  <SelectItem
                    key={o.value}
                    value={o.value}
                    disabled={isTierBelowFloor(rule, o.value)}
                  >
                    {o.label}
                    {isTierBelowFloor(rule, o.value) ? ' (not allowed: safety alert)' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1 text-xs text-muted-foreground">
            What the carer is told to do
            <Select
              value={v.carerAction}
              onValueChange={carerAction => onChange({ ...v, carerAction })}
            >
              <SelectTrigger aria-label={`${rule.label}: what the carer is told`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {rule.carerActionOptions.map(o => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1 text-xs text-muted-foreground">
            Office pop-up
            <SettingsNoYesToggle value={v.dialog} onChange={dialog => onChange({ ...v, dialog })} />
          </div>
        </div>
      )
    }
    case 'number': {
      const off = value == null
      return (
        <div className="flex flex-wrap items-center gap-3">
          <Input
            type="number"
            className="w-28"
            min={rule.min}
            max={rule.max}
            disabled={off}
            aria-label={rule.label}
            value={off ? '' : String(value)}
            onChange={e => onChange(e.target.value === '' ? rule.min : Number(e.target.value))}
          />
          <span className="text-sm text-muted-foreground">
            {rule.unit} ({rule.min}–{rule.max})
          </span>
          {rule.allowOff ? (
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              On
              <SettingsNoYesToggle
                value={!off}
                onChange={on => onChange(on ? (rule.default ?? rule.min) : null)}
              />
            </span>
          ) : null}
        </div>
      )
    }
    case 'choice':
      return (
        <Select value={String(value)} onValueChange={onChange}>
          <SelectTrigger className="w-full max-w-md" aria-label={rule.label}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {rule.options.map(o => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )
    case 'multiChoice': {
      const picked = new Set(value as string[])
      return (
        <fieldset className="grid gap-1.5" aria-label={rule.label}>
          {rule.options.map(o => (
            <label key={o.value} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input"
                checked={picked.has(o.value)}
                onChange={e =>
                  onChange(
                    rule.options
                      .map(x => x.value)
                      .filter(v => (v === o.value ? e.target.checked : picked.has(v))),
                  )
                }
              />
              {o.label}
            </label>
          ))}
        </fieldset>
      )
    }
    case 'incidentLookback': {
      const v = value as IncidentLookbackValue
      return (
        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={v.mode}
            onValueChange={mode => onChange({ ...v, mode: mode as IncidentLookbackValue['mode'] })}
          >
            <SelectTrigger className="w-72" aria-label={rule.label}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {rule.modeOptions.map(o => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {v.mode === 'LAST_DAYS' ? (
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <Input
                type="number"
                className="w-20"
                min={1}
                max={31}
                aria-label="Days"
                value={String(v.days)}
                onChange={e => onChange({ ...v, days: Number(e.target.value) || 1 })}
              />
              days (today included)
            </span>
          ) : null}
        </div>
      )
    }
    case 'reasonList':
      return (
        <ReasonListEditor
          label={rule.label}
          value={value as TaskOutcomeReasonValue[]}
          saved={(
            (row.isSetHere ? row.ownValue : row.inherited.value) as TaskOutcomeReasonValue[]
          ).map(r => r.code)}
          maxItems={rule.maxItems}
          onChange={onChange}
        />
      )
  }
}
