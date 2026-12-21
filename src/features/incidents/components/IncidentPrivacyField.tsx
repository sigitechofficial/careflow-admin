import { cn } from '@/shared/lib/utils'
import { useAuthStore } from '@/features/auth/store'
import { INCIDENT_PRIVACY_LABEL, type IncidentPrivacyLevel } from '@/features/incidents/types'

type Can = ReturnType<typeof useAuthStore.getState>['can']

const RANK: Record<IncidentPrivacyLevel, number> = { NORMAL: 0, RESTRICTED: 1, HIGHLY_CONFIDENTIAL: 2 }

const HINT: Record<IncidentPrivacyLevel, string> = {
  NORMAL: 'anyone who can see incidents in this branch',
  RESTRICTED: 'only people who can view confidential incidents',
  HIGHLY_CONFIDENTIAL:
    'only people who can view highly confidential incidents, e.g. whistleblowing or an allegation against a manager',
}

/** Highest level this user can open (same rule as the API). */
export function viewablePrivacyRank(can: Can): number {
  if (can('incidents.view_highly_confidential')) return 2
  return can('incidents.view_confidential') ? 1 : 0
}

export function canOpenPrivacyLevel(can: Can, level: IncidentPrivacyLevel): boolean {
  return RANK[level] <= viewablePrivacyRank(can)
}

/**
 * I-7: the levels this user may choose. Never above what they can view; lowering an existing level
 * needs "view highly confidential". One option or none means there is nothing to choose.
 */
export function privacyChoices(can: Can, current: IncidentPrivacyLevel = 'NORMAL'): IncidentPrivacyLevel[] {
  if (!can('incidents.set_privacy')) return []
  const clearance = viewablePrivacyRank(can)
  return (Object.keys(RANK) as IncidentPrivacyLevel[]).filter(
    (l) => RANK[l] <= clearance && (clearance === 2 || RANK[l] >= RANK[current]),
  )
}

/** Who can open the incident. Renders nothing for people who may not (or have nothing to) choose. */
export function IncidentPrivacyField({
  name,
  value,
  current,
  onChange,
}: {
  name: string
  value: IncidentPrivacyLevel
  /** The saved level (correction form); leave out for a new incident. */
  current?: IncidentPrivacyLevel
  onChange: (next: IncidentPrivacyLevel) => void
}) {
  const can = useAuthStore((s) => s.can)
  const choices = privacyChoices(can, current)
  if (choices.length < 2) return null
  return (
    <fieldset aria-describedby={`${name}-hint`} data-testid="incident-privacy">
      <legend className="mb-2 text-sm font-medium text-foreground">Who can open this incident?</legend>
      <div className="space-y-1.5">
        {choices.map((level) => (
          <label
            key={level}
            className={cn(
              'flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted/40',
              value === level ? 'border-primary bg-primary/5' : 'border-border',
            )}
          >
            <input
              type="radio"
              name={name}
              className="mt-0.5"
              value={level}
              checked={value === level}
              onChange={() => onChange(level)}
            />
            <span>
              <span className="font-medium text-foreground">{INCIDENT_PRIVACY_LABEL[level]}</span>{' '}
              <span className="text-muted-foreground">({HINT[level]})</span>
            </span>
          </label>
        ))}
      </div>
      <p id={`${name}-hint`} className="mt-2 text-xs text-muted-foreground">
        Incidents about staff can be given a higher level automatically (Settings › Care policies › Incidents).
      </p>
    </fieldset>
  )
}
