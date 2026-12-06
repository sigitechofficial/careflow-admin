import * as React from 'react'
import { AlertTriangle, CheckCircle, Loader2 } from 'lucide-react'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { cn, formatDate } from '@/shared/lib/utils'
import {
  useApplyAcceptedQuoteToBilling,
  useQuoteBillingCheck,
} from '@/features/service-users/hooks/useQuoteBillingCheck'
import type { QuoteBillingParityRow } from '@/features/service-users/api/quote-billing.api'

const gbp = (v: string | null) => (v == null ? '—' : `£${v}`)
const FREQUENCY_LABEL: Record<string, string> = {
  WEEKLY: 'weekly',
  FOUR_WEEKLY: 'every four weeks',
  MONTHLY: 'monthly',
  CUSTOM: 'on a custom cycle',
  ONE_OFF: 'one-off',
}
const KIND_LABEL: Record<string, string> = {
  SETUP_FEE: 'Set-up fee',
  MILEAGE: 'Mileage',
  DISCOUNT: 'Discount',
  OTHER: 'Other charge',
}

function ParityTable({ rows }: { rows: QuoteBillingParityRow[] }) {
  return (
    <table className="mt-2 w-full text-left text-xs">
      <thead className="text-muted-foreground">
        <tr>
          <th className="py-1 pr-2 font-medium">Visit</th>
          <th className="py-1 pr-2 font-medium">Day</th>
          <th className="py-1 pr-2 text-right font-medium">Quoted</th>
          <th className="py-1 pr-2 text-right font-medium">Billing</th>
          <th className="py-1 text-right font-medium">Difference</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={`${r.patternIndex}-${r.date}`} className={cn('border-t', !r.matches && 'text-destructive')}>
            <td className="py-1 pr-2">
              {r.label}
              {r.carers > 1 ? ` (${r.carers} carers)` : ''}
            </td>
            <td className="py-1 pr-2">
              {r.weekday} {formatDate(r.date)}
              {r.isBankHoliday ? ' · bank holiday' : ''}
            </td>
            <td className="py-1 pr-2 text-right">{gbp(r.quoteAmount)}</td>
            <td className="py-1 pr-2 text-right">{r.billedAmount == null ? 'No rate' : gbp(r.billedAmount)}</td>
            <td className="py-1 text-right">{r.matches ? '—' : gbp(r.difference)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/**
 * RP-19 "Billing matches quote": the accepted quote's visit prices and payers against the charge
 * card(s) and funding lines billing will use, with the agreed extras and any split problems.
 */
export function QuoteBillingMatchCard({ serviceUserId, canApply }: { serviceUserId: string; canApply: boolean }) {
  const query = useQuoteBillingCheck(serviceUserId)
  const apply = useApplyAcceptedQuoteToBilling(serviceUserId)
  const [showAll, setShowAll] = React.useState(false)
  const check = query.data

  if (query.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Checking billing against the accepted quote…
      </div>
    )
  }
  if (!check || check.status === 'NO_ACCEPTED_QUOTE') return null

  const runApply = async () => {
    try {
      const res = await apply.mutateAsync()
      toastSuccess(res.message)
    } catch (e) {
      toastApiError(e, 'Could not apply the accepted quote')
    }
  }

  const allRows = check.cards.flatMap((c) => c.rows)
  const differing = allRows.filter((r) => !r.matches)
  const summary = check.carriedOver?.summary ?? null
  const needsApply = check.status === 'NOT_CARRIED' || Boolean(summary?.fundingNotCarried)
  const badge =
    check.status === 'MATCHES'
      ? { variant: 'success' as const, label: 'Billing matches quote' }
      : check.status === 'DIFFERS'
        ? { variant: 'warning' as const, label: 'Billing differs from quote' }
        : { variant: 'warning' as const, label: 'Not set up from the quote' }

  return (
    <div
      className={cn(
        'rounded-lg border p-4 text-sm',
        check.status === 'MATCHES'
          ? 'border-teal-600/30 bg-teal-50/40 dark:bg-teal-950/20'
          : 'border-amber-500/40 bg-amber-50/50 dark:bg-amber-950/20',
      )}
      data-testid="quote-billing-check"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            {check.status === 'MATCHES' ? (
              <CheckCircle className="h-4 w-4 text-teal-700" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-700" />
            )}
            <h3 className="text-base font-semibold text-foreground">Billing matches quote</h3>
            <Badge variant={badge.variant} data-testid="quote-billing-status">
              {badge.label}
            </Badge>
          </div>
          <p className="mt-1 text-muted-foreground">
            Accepted quote {check.quotation.quotationNumber} V{check.quotation.versionNumber} · £
            {check.quotation.weeklyTotal} a week
            {check.carriedOver ? ` · carried into billing ${formatDate(check.carriedOver.at)}` : ''}
            {check.carriedOver
              ? ` · invoiced ${FREQUENCY_LABEL[check.carriedOver.invoiceBillingFrequency] ?? check.carriedOver.invoiceBillingFrequency}`
              : ''}
          </p>
        </div>
        {canApply && needsApply ? (
          <Button type="button" size="sm" onClick={() => void runApply()} disabled={apply.isPending}>
            {apply.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Apply accepted quote
          </Button>
        ) : null}
      </div>

      {check.status === 'NOT_CARRIED' ? (
        <p className="mt-3 text-muted-foreground">
          This person&apos;s funding, rates and agreed extras were not set up from their accepted quote, so billing
          uses whatever card applies to them. Apply the accepted quote to set them up from it.
        </p>
      ) : null}

      <div className="mt-3">
        <p className="font-medium text-foreground">Visit prices</p>
        {check.cards.map((card) => (
          <div key={`${card.chargeCardId}-${card.payer}`} className="mt-1">
            <p className="text-muted-foreground">
              {card.payer ? `${card.payer}: ` : ''}
              {card.chargeCardId ? `${card.name} (${card.code})` : 'No charge card'}
              {card.fromThisQuote ? ' — built from this quote' : ''} ·{' '}
              {card.rows.filter((r) => r.matches).length} of {card.rows.length} quoted visits bill at the quoted price
            </p>
          </div>
        ))}
        {check.multiCarerMode === 'FIXED' && allRows.some((r) => r.carers > 1) ? (
          <p className="mt-1 text-amber-800 dark:text-amber-300">
            Double-up visits are billed once (organisation setting “multi-carer charge: fixed”), but the quote priced
            each carer.
          </p>
        ) : null}
        {differing.length || showAll ? <ParityTable rows={showAll ? allRows : differing} /> : null}
        {allRows.length ? (
          <button type="button" className="mt-1 text-xs text-primary underline" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Show differences only' : 'Show every quoted visit'}
          </button>
        ) : null}
      </div>

      {check.payers.length ? (
        <div className="mt-3">
          <p className="font-medium text-foreground">Who pays</p>
          <ul className="mt-1 space-y-0.5">
            {check.payers.map((p) => (
              <li key={p.payerKey} className={cn(!p.matches && 'text-destructive')}>
                {p.payer}: quoted {p.quotedSplitPercent ? `${p.quotedSplitPercent}%` : 'sole payer'} ·{' '}
                {p.fundingId
                  ? `funding line ${p.splitPercent ? `${p.splitPercent}%` : 'sole payer'} (${p.fundingStatus?.toLowerCase()})`
                  : 'no funding line'}
              </li>
            ))}
          </ul>
          {summary?.fundingNotCarried ? (
            <p className="mt-1 text-amber-800 dark:text-amber-300">{summary.fundingNotCarried}</p>
          ) : null}
        </div>
      ) : null}

      {check.agreedCharges.length ? (
        <div className="mt-3">
          <p className="font-medium text-foreground">Agreed extras</p>
          <ul className="mt-1 space-y-0.5 text-muted-foreground">
            {check.agreedCharges.map((c) => (
              <li key={c.id}>
                {KIND_LABEL[c.kind] ?? c.kind}: {c.description} —{' '}
                {c.percent != null ? `${Number(c.percent)}%` : gbp(c.amount)} {FREQUENCY_LABEL[c.frequency] ?? c.frequency}
                {c.effectiveFrom ? ` from ${formatDate(c.effectiveFrom)}` : ''}
                {c.status === 'INVOICED' ? ' · invoiced' : c.status === 'CANCELLED' ? ' · cancelled' : ''}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-muted-foreground">
            Invoice runs add these to the person&apos;s invoice: a one-off once on its date, a weekly or monthly
            charge for each week or month it applies, and a percentage discount on the care billed to the same payer.
          </p>
        </div>
      ) : null}

      {check.splitViolations.length ? (
        <div className="mt-3">
          <p className="font-medium text-destructive">Funding splits do not add up</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-destructive">
            {check.splitViolations.map((v) => (
              <li key={`${v.from}-${v.fundingIds.join()}`}>{v.message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {check.issues.length ? (
        <div className="mt-3">
          <p className="font-medium text-foreground">To check</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
            {check.issues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
