import type {
  CareAlertRouteValue,
  CarePolicyRule,
  IncidentLookbackValue,
  TaskOutcomeReasonValue,
} from '@/features/settings/api/care-policies.api'

function label(options: { value: string; label: string }[], value: string): string {
  return options.find(o => o.value === value)?.label ?? value
}

/** One line describing a rule's value, e.g. for "Inherits …" (RC14). */
export function carePolicyValueSummary(rule: CarePolicyRule, value: unknown): string {
  switch (rule.kind) {
    case 'alertRoute': {
      const v = value as CareAlertRouteValue
      const parts = [label(rule.tierOptions, v.tier)]
      if (v.carerAction !== 'NONE')
        parts.push(`carer: ${label(rule.carerActionOptions, v.carerAction)}`)
      if (v.dialog) parts.push('office pop-up')
      return parts.join(' · ')
    }
    case 'number':
      return value == null ? 'Off' : `${String(value)} ${rule.unit}`
    case 'choice':
      return label(rule.options, String(value))
    case 'multiChoice': {
      const picked = rule.options.filter(o => (value as string[]).includes(o.value))
      return picked.length ? picked.map(o => o.label).join(', ') : 'None'
    }
    case 'incidentLookback': {
      const v = value as IncidentLookbackValue
      return v.mode === 'LAST_DAYS'
        ? `Visits from the last ${v.days} days`
        : label(rule.modeOptions, v.mode)
    }
    case 'reasonList': {
      const inUse = (value as TaskOutcomeReasonValue[]).filter(r => r.active)
      return inUse.length ? inUse.map(r => r.label).join(', ') : 'No reasons in use'
    }
  }
}

/** Tier choices below the rule's safety floor can't be picked. */
export function isTierBelowFloor(rule: CarePolicyRule, tier: string): boolean {
  if (rule.kind !== 'alertRoute') return false
  const order = ['NONE', 'DIGEST', 'BELL', 'URGENT']
  return order.indexOf(tier) < order.indexOf(rule.minTier)
}
