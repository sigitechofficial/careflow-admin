import { duplicateMatchReason, type DuplicatePersonMatch } from '@/features/service-users/utils/duplicate-person'

/** A4: why a record matched; the same NHS number is marked as a strong match. */
export function DuplicateMatchReason({ m }: { m: DuplicatePersonMatch }) {
  const label = duplicateMatchReason(m)
  if (!label) return null
  return (
    <span
      className={
        m.strong
          ? 'ml-1.5 rounded bg-amber-200 px-1.5 py-0.5 text-[11px] font-semibold text-amber-950 dark:bg-amber-800 dark:text-amber-50'
          : 'ml-1.5 text-xs text-muted-foreground'
      }
      data-testid="duplicate-match-reason"
    >
      {label}
      {m.strong ? ' (strong match)' : ''}
    </span>
  )
}
