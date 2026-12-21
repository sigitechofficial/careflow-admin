import type { IncidentTypeSetting } from '@/features/settings/types'

export const DEFAULT_INCIDENT_SEVERITY_SETTINGS: IncidentTypeSetting[] = [
  { key: 'low', label: 'Low', required: true },
  { key: 'medium', label: 'Medium', required: true },
  { key: 'high', label: 'High', required: true },
  { key: 'critical', label: 'Critical', required: true },
]

export function mergeIncidentSeveritySettings(saved: IncidentTypeSetting[]): IncidentTypeSetting[] {
  const byKey = new Map(saved.map(t => [t.key, t]))
  return DEFAULT_INCIDENT_SEVERITY_SETTINGS.map(def => {
    const row = byKey.get(def.key)
    return row ? { ...def, required: row.required } : { ...def }
  })
}
