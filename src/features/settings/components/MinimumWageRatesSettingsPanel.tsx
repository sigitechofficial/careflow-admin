import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { DateInput } from '@/shared/ui/date-time-input'
import { useAuthStore } from '@/features/auth/store'
import {
  useCreateMinimumWageRate,
  useDeleteMinimumWageRate,
  useMinimumWageRates,
  usePayCardsBelowMinimumWage,
  useUpdateMinimumWageRate,
} from '@/features/settings/hooks/useMinimumWageRates'
import type { MinimumWageCategory, MinimumWageRate } from '@/features/settings/types'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'

const selectClass =
  'h-9 rounded-md border border-input bg-transparent px-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'

const CHECK_MODE_LABEL = {
  WARN: 'Warn (the card is saved with a warning)',
  BLOCK: 'Block (an active card is not saved)',
  OFF: 'Off',
} as const

const money = (n: number) => `£${n.toFixed(2)}`

/** A rate as typed: a positive amount with up to 2 decimals; null when not valid. */
export function parseHourlyRate(value: string): number | null {
  const t = value.trim()
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(t)) return null
  const n = Number(t)
  return n > 0 ? n : null
}

function RateRow({
  rate,
  label,
  canManage,
}: {
  rate: MinimumWageRate
  label: string
  canManage: boolean
}) {
  const update = useUpdateMinimumWageRate()
  const remove = useDeleteMinimumWageRate()
  const [value, setValue] = React.useState(rate.hourlyRate.toFixed(2))
  React.useEffect(() => setValue(rate.hourlyRate.toFixed(2)), [rate.hourlyRate])
  const parsed = parseHourlyRate(value)
  const changed = parsed != null && parsed !== rate.hourlyRate

  return (
    <tr className="border-t border-border" data-testid={`minimum-wage-rate-${rate.category}-${rate.effectiveFrom}`}>
      <td className="py-2 pr-3 text-sm">{rate.effectiveFrom}</td>
      <td className="py-2 pr-3 text-sm">{label}</td>
      <td className="py-2 pr-3">
        {canManage ? (
          <Input
            className="h-9 w-28"
            inputMode="decimal"
            aria-label={`Hourly rate, ${label}, from ${rate.effectiveFrom}`}
            value={value}
            onChange={e => setValue(e.target.value)}
          />
        ) : (
          <span className="text-sm">{money(rate.hourlyRate)}</span>
        )}
      </td>
      <td className="py-2 pr-3 text-xs text-muted-foreground">{rate.inForce ? 'In force' : 'Starts later'}</td>
      <td className="py-2 text-right">
        {canManage ? (
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!changed || update.isPending}
              onClick={() =>
                update.mutate(
                  { id: rate.id, body: { hourlyRate: parsed ?? rate.hourlyRate } },
                  {
                    onSuccess: () => toastSuccess('Rate saved'),
                    onError: e => toastApiError(e, 'Could not save the rate'),
                  },
                )
              }
            >
              Save
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={remove.isPending}
              onClick={() => {
                if (!window.confirm(`Remove the ${label} rate from ${rate.effectiveFrom}?`)) return
                remove.mutate(rate.id, {
                  onSuccess: () => toastSuccess('Rate removed'),
                  onError: e => toastApiError(e, 'Could not remove the rate'),
                })
              }}
            >
              Remove
            </Button>
          </div>
        ) : null}
      </td>
    </tr>
  )
}

function AddRate({ categories }: { categories: Array<{ value: MinimumWageCategory; label: string }> }) {
  const create = useCreateMinimumWageRate()
  const [category, setCategory] = React.useState<MinimumWageCategory>('AGE_21_AND_OVER')
  const [effectiveFrom, setEffectiveFrom] = React.useState('')
  const [rate, setRate] = React.useState('')
  const parsed = parseHourlyRate(rate)
  const valid = parsed != null && /^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-muted/20 p-3" data-testid="minimum-wage-add">
      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground" htmlFor="mw-band">
          Band
        </label>
        <select id="mw-band" className={selectClass} value={category} onChange={e => setCategory(e.target.value as MinimumWageCategory)}>
          {categories.map(c => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground" htmlFor="mw-from">
          Starts on
        </label>
        <DateInput id="mw-from" className="h-9" value={effectiveFrom} onChange={e => setEffectiveFrom(e.target.value)} />
      </div>
      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground" htmlFor="mw-rate">
          Hourly rate (£)
        </label>
        <Input id="mw-rate" inputMode="decimal" className="h-9 w-28" value={rate} onChange={e => setRate(e.target.value)} />
      </div>
      <Button
        size="sm"
        disabled={!valid || create.isPending}
        onClick={() =>
          create.mutate(
            { category, effectiveFrom, hourlyRate: parsed ?? 0 },
            {
              onSuccess: () => {
                toastSuccess('Rate added')
                setRate('')
                setEffectiveFrom('')
              },
              onError: e => toastApiError(e, 'Could not add the rate'),
            },
          )
        }
      >
        Add rate
      </Button>
    </div>
  )
}

function CardsBelow() {
  const query = usePayCardsBelowMinimumWage()
  const cards = query.data ?? []
  if (query.isLoading || query.isError) return null
  return (
    <div className="space-y-2" data-testid="minimum-wage-cards-below">
      <h3 className="text-sm font-semibold text-foreground">Active pay cards below the minimum wage</h3>
      {cards.length === 0 ? (
        <p className="text-sm text-muted-foreground">None: every hourly rate on an active pay card meets the minimum wage.</p>
      ) : (
        <ul className="space-y-2">
          {cards.map(card => (
            <li key={card.id} className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/30">
              <Link to="/billing/pay-cards/$payCardId/edit" params={{ payCardId: card.id }} className="font-medium underline">
                {card.code} · {card.name}
              </Link>
              <ul className="mt-1 list-disc pl-5 text-xs text-muted-foreground">
                {card.findings.map(f => (
                  <li key={`${f.label}-${f.from}`}>{f.message}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function MinimumWageRatesSettingsPanel() {
  const canManage = useAuthStore(s => s.can('billing.pay_cards.manage'))
  const query = useMinimumWageRates()
  const data = query.data
  const labelOf = (c: string) => data?.categories.find(x => x.value === c)?.label ?? c

  return (
    <div className="space-y-6" data-testid="minimum-wage-rates-settings">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Minimum wage rates</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The statutory National Living Wage and National Minimum Wage, by band and the date each rate starts. The
          payroll run checks every pay period against the rate in force and adds any top-up, and hourly pay card rates
          are checked when a card is saved. Add next year&apos;s rates as soon as they are published: cards below them
          are flagged ahead of the change.
        </p>
      </div>
      {query.isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Loading rates…
        </div>
      ) : query.isError || !data ? (
        <p className="text-sm text-destructive" role="alert">
          Could not load minimum wage rates.
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.categories.map(c => (
              <div key={c.value} className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">{c.label}</p>
                <p className="text-lg font-semibold text-foreground">{money(c.currentRate)}/h</p>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            Pay card check: <span className="font-medium text-foreground">{CHECK_MODE_LABEL[data.checkMode]}</span>. Change
            it in Settings › Care policies › Pay and charges (&quot;Pay rate below the minimum wage&quot;).
          </p>
          <CardsBelow />
          {canManage ? <AddRate categories={data.categories} /> : null}
          <table className="w-full">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="pb-2 pr-3 font-medium">Starts on</th>
                <th className="pb-2 pr-3 font-medium">Band</th>
                <th className="pb-2 pr-3 font-medium">Hourly rate</th>
                <th className="pb-2 pr-3 font-medium">Status</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {data.rates.map(r => (
                <RateRow key={r.id} rate={r} label={labelOf(r.category)} canManage={canManage} />
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  )
}
