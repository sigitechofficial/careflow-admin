import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { FormField } from '@/shared/ui/form-field'
import { Input } from '@/shared/ui/input'

type Props = {
  intro: string
  points: string[]
  disabled?: boolean
  onChange: (next: { intro: string; points: string[] }) => void
}

/**
 * Key points for staff (10 Dec 2026): a short summary the carer app shows first, with
 * "View complete policy" below it. Optional; empty = the app shows the complete policy.
 */
export function PolicyKeyPointsEditor({ intro, points, disabled, onChange }: Props) {
  const rows = points.length ? points : ['']
  const setPoint = (index: number, value: string) => onChange({ intro, points: rows.map((p, i) => (i === index ? value : p)) })
  const removePoint = (index: number) => onChange({ intro, points: rows.filter((_, i) => i !== index) })
  const addPoint = () => onChange({ intro, points: [...rows, ''] })

  return (
    <div className="space-y-3 rounded-lg border border-border p-4" data-testid="policy-key-points-editor">
      <div>
        <p className="text-sm font-medium">Key points for staff</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Carers see these first in the app, with a button to view the complete policy. Leave empty to show the complete
          policy.
        </p>
      </div>
      <FormField label="Intro (optional)" htmlFor="policy-key-points-intro">
        <Input
          id="policy-key-points-intro"
          value={intro}
          placeholder="What you must do on every visit."
          disabled={disabled}
          onChange={e => onChange({ intro: e.target.value, points: rows })}
        />
      </FormField>
      <ol className="space-y-2">
        {rows.map((point, index) => (
          <li key={index} className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-right text-xs text-muted-foreground">{index + 1}.</span>
            <Input
              aria-label={`Key point ${index + 1}`}
              value={point}
              placeholder="Check the person's skin risk in the care plan"
              disabled={disabled}
              onChange={e => setPoint(index, e.target.value)}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove key point ${index + 1}`}
              disabled={disabled || (rows.length === 1 && !point)}
              onClick={() => removePoint(index)}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          </li>
        ))}
      </ol>
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={addPoint}>
        <Plus className="mr-1 h-4 w-4" aria-hidden />
        Add point
      </Button>
    </div>
  )
}

/** Key points with empty rows dropped, as the API stores them. */
export function keyPointsPayload(intro: string, points: string[]) {
  return { intro: intro.trim() || null, points: points.map(p => p.trim()).filter(Boolean) }
}

export function hasKeyPoints(points: string[]) {
  return points.some(p => p.trim())
}
