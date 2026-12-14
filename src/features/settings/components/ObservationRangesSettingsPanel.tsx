import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { useAuthStore } from '@/features/auth/store'
import {
  useObservationRanges,
  useSaveObservationRange,
  useSetObservationMultipleReadings,
} from '@/features/settings/hooks/useObservationRanges'
import { SettingsNoYesToggle } from '@/features/settings/components/GeneralSettingsCard'
import type { ObservationRange, ObservationRangeType } from '@/features/settings/types'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'

const LIMITS = [
  ['acceptedLow', 'Lowest possible'],
  ['criticalLow', 'Critical at or below'],
  ['normalLow', 'Normal from'],
  ['normalHigh', 'Normal to'],
  ['criticalHigh', 'Critical at or above'],
  ['acceptedHigh', 'Highest possible'],
] as const

type LimitKey = (typeof LIMITS)[number][0]
type Draft = Record<LimitKey, string>

const FIELD_LABEL: Record<string, string> = { value: '', systolic: 'Systolic', diastolic: 'Diastolic' }

function toDraft(r: ObservationRange): Draft {
  return Object.fromEntries(LIMITS.map(([k]) => [k, r[k] == null ? '' : String(r[k])])) as Draft
}

/** accepted ≤ critical ≤ normal on each side (the API checks the same). */
export function rangeOrderProblem(v: Record<LimitKey, number | null>): string | null {
  const low = [v.acceptedLow, v.criticalLow, v.normalLow].filter((n): n is number => n != null)
  const high = [v.normalHigh, v.criticalHigh, v.acceptedHigh].filter((n): n is number => n != null)
  const ascending = (l: number[]) => l.every((n, i) => i === 0 || n >= (l[i - 1] ?? n))
  if (!ascending(low)) return 'Low limits must go: lowest possible ≤ critical ≤ normal from.'
  if (!ascending(high)) return 'High limits must go: normal to ≤ critical ≤ highest possible.'
  if (v.normalLow != null && v.normalHigh != null && v.normalLow > v.normalHigh) {
    return 'Normal from must not be above normal to.'
  }
  return null
}

function RangeRow({
  type,
  range,
  canManage,
}: {
  type: ObservationRangeType
  range: ObservationRange
  canManage: boolean
}) {
  const save = useSaveObservationRange()
  const [draft, setDraft] = React.useState<Draft>(() => toDraft(range))
  React.useEffect(() => setDraft(toDraft(range)), [range])
  const unit = type.unit ? ` (${type.unit})` : ''
  const label = [type.name, FIELD_LABEL[range.field]].filter(Boolean).join(' · ')

  const onSave = async () => {
    const values = {} as Record<LimitKey, number | null>
    for (const [k] of LIMITS) {
      const raw = draft[k].trim()
      if (raw === '') {
        values[k] = null
        continue
      }
      const n = Number(raw)
      if (!Number.isFinite(n)) {
        toastApiError(new Error('Enter numbers only'), 'Invalid range')
        return
      }
      values[k] = n
    }
    const problem = rangeOrderProblem(values)
    if (problem) {
      toastApiError(new Error(problem), 'Invalid range')
      return
    }
    try {
      await save.mutateAsync({
        observationTypeId: type.observationTypeId,
        body: { field: range.field, ...values },
      })
      toastSuccess('Range saved', `${label} saved.`)
    } catch (err) {
      toastApiError(err, 'Could not save range')
    }
  }

  return (
    <div className="rounded-lg border border-border bg-muted/20 p-3" data-testid={`observation-range-${type.code}-${range.field}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">{label}</p>
          {range.source ? <p className="mt-0.5 text-xs text-muted-foreground">{range.source}</p> : null}
        </div>
        {canManage ? (
          <Button type="button" size="sm" variant="outline" disabled={save.isPending} onClick={() => void onSave()}>
            Save
          </Button>
        ) : null}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {LIMITS.map(([k, text]) => (
          <div key={k} className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground" htmlFor={`${range.id}-${k}`}>
              {text}
              {unit}
            </label>
            <Input
              id={`${range.id}-${k}`}
              inputMode="decimal"
              className="h-9"
              value={draft[k]}
              disabled={!canManage}
              placeholder="Not set"
              onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

/** One reading type: "more than once per visit" (FL2) and its ranges. */
function TypeCard({ type, canManage }: { type: ObservationRangeType; canManage: boolean }) {
  const setMultiple = useSetObservationMultipleReadings()
  const onToggle = async (allowed: boolean) => {
    try {
      await setMultiple.mutateAsync({ observationTypeId: type.observationTypeId, allowsMultipleReadings: allowed })
      toastSuccess('Saved', `${type.name}: ${allowed ? 'can' : 'cannot'} be recorded more than once per visit.`)
    } catch (err) {
      toastApiError(err, 'Could not save')
    }
  }
  return (
    <div className="space-y-3 rounded-xl border border-border p-3" data-testid={`observation-type-${type.code}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-foreground">{type.name}</p>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">More than once per visit</span>
          <SettingsNoYesToggle
            value={type.allowsMultipleReadings}
            disabled={!canManage || setMultiple.isPending}
            onChange={(v) => void onToggle(v)}
          />
        </div>
      </div>
      {type.ranges.map((r) => (
        <RangeRow key={r.id} type={type} range={r} canManage={canManage} />
      ))}
    </div>
  )
}

/** Settings › Observation ranges (OB-V1 / OB-V2, D40; FL2, D41). */
export function ObservationRangesSettingsPanel() {
  const canManage = useAuthStore((s) => s.can('settings.general.update') || s.can('lookups.manage'))
  const query = useObservationRanges()
  const types = query.data ?? []

  return (
    <div className="space-y-6" data-testid="observation-ranges-settings">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Observation ranges</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          These ranges grade every reading (carer app and office), decide which readings alert the office, and are
          shown to carers as the expected range. A reading outside the possible range is refused as a device or typing
          error; a critical reading is always saved and alerted. A client&apos;s usual range on their record replaces
          the normal range for that client. &quot;More than once per visit&quot; lets carers add each drink, turn or
          bowel movement as its own entry instead of changing the first one.
        </p>
      </div>
      {query.isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Loading ranges…
        </div>
      ) : query.isError ? (
        <p className="text-sm text-destructive" role="alert">
          Could not load observation ranges.
        </p>
      ) : (
        <div className="space-y-3">
          {types.map((t) => (
            <TypeCard key={t.observationTypeId} type={t} canManage={canManage} />
          ))}
        </div>
      )}
    </div>
  )
}
