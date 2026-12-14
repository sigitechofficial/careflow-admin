import { Plus } from 'lucide-react'
import type { TaskOutcomeReasonValue } from '@/features/settings/api/care-policies.api'
import { SettingsNoYesToggle } from '@/features/settings/components/GeneralSettingsCard'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'

/**
 * TK7: the office's reasons for a partial or declined task. A saved reason keeps its code (the
 * API makes one from the name for a new reason); retire a reason instead of deleting it so old
 * records keep its name. A reason not yet saved can be removed.
 */
export function ReasonListEditor({
  label,
  value,
  saved,
  maxItems,
  onChange,
}: {
  label: string
  value: TaskOutcomeReasonValue[]
  /** Codes already saved (these can only be retired). */
  saved: string[]
  maxItems: number
  onChange: (v: TaskOutcomeReasonValue[]) => void
}) {
  const update = (i: number, patch: Partial<TaskOutcomeReasonValue>) =>
    onChange(value.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  return (
    <div className="space-y-2" role="group" aria-label={label}>
      <div className="hidden grid-cols-[1fr_auto_auto_auto] gap-3 text-xs text-muted-foreground sm:grid">
        <span>Reason</span>
        <span>Needs a note</span>
        <span>In use</span>
        <span className="w-16" />
      </div>
      {value.map((r, i) => {
        const isSaved = Boolean(r.code) && saved.includes(r.code)
        return (
          <div
            key={r.code || `new-${i}`}
            className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_auto_auto_auto] sm:gap-3"
          >
            <Input
              aria-label={`Reason ${i + 1}`}
              maxLength={80}
              value={r.label}
              onChange={e => update(i, { label: e.target.value })}
              className={r.active ? '' : 'text-muted-foreground line-through'}
            />
            <SettingsNoYesToggle
              value={r.needsNote}
              onChange={needsNote => update(i, { needsNote })}
            />
            <SettingsNoYesToggle value={r.active} onChange={active => update(i, { active })} />
            <div className="w-16">
              {isSaved ? null : (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onChange(value.filter((_, j) => j !== i))}
                >
                  Remove
                </Button>
              )}
            </div>
          </div>
        )
      })}
      <Button
        size="sm"
        variant="outline"
        disabled={value.length >= maxItems}
        onClick={() =>
          onChange([...value, { code: '', label: '', needsNote: false, active: true }])
        }
      >
        <Plus className="mr-1 h-3.5 w-3.5" aria-hidden />
        Add a reason
      </Button>
    </div>
  )
}
