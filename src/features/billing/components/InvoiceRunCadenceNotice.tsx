import { Link } from '@tanstack/react-router'
import { Info } from 'lucide-react'
import type { InvoiceRunCadenceExclusions } from '@/features/billing/api/invoice-runs.api'

const FREQUENCY_LABEL: Record<string, string> = {
  WEEKLY: 'weekly',
  FORTNIGHTLY: 'fortnightly',
  FOUR_WEEKLY: 'every four weeks',
  MONTHLY: 'monthly',
}

/**
 * RP-29: people with approved visits in this run's period who are not on it because they are invoiced
 * on another cadence (a monthly run leaves out weekly people, and the reverse). Shown so nobody's first
 * invoice goes missing unnoticed.
 */
export function InvoiceRunCadenceNotice({ exclusions }: { exclusions: InvoiceRunCadenceExclusions | null | undefined }) {
  if (!exclusions || exclusions.count === 0) return null
  const runLabel = exclusions.runCadence === 'MONTHLY' ? 'monthly' : 'weekly'
  return (
    <div
      className="flex flex-wrap items-start gap-3 rounded-xl border border-sky-300/70 bg-sky-50/50 px-4 py-3 text-sm dark:border-sky-700/50 dark:bg-sky-950/25"
      data-testid="invoice-run-cadence-notice"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700 dark:text-sky-300" />
      <div className="min-w-0 space-y-1">
        <p className="font-medium text-sky-950 dark:text-sky-100">
          {exclusions.count} {exclusions.count === 1 ? 'person has' : 'people have'} approved visits in this period but{' '}
          {exclusions.count === 1 ? 'is' : 'are'} not on this {runLabel} run
        </p>
        <p className="text-xs text-sky-900/80 dark:text-sky-200/80">
          They are invoiced on another cadence, so their visits go on a run of that cadence. Change the invoice frequency on
          the person&apos;s Invoices tab if this is wrong.
        </p>
        <ul className="mt-1 space-y-0.5 text-xs text-sky-950 dark:text-sky-100">
          {exclusions.serviceUsers.map((p) => (
            <li key={p.serviceUserId}>
              <Link
                to="/service-users/$serviceUserId/view"
                params={{ serviceUserId: p.serviceUserId }}
                className="font-medium hover:underline"
              >
                {p.name}
              </Link>
              {p.serviceUserNumber ? ` (${p.serviceUserNumber})` : ''} — invoiced{' '}
              {FREQUENCY_LABEL[p.invoiceBillingFrequency] ?? p.invoiceBillingFrequency.toLowerCase()}, {p.approvedVisits} approved
              visit{p.approvedVisits === 1 ? '' : 's'}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
