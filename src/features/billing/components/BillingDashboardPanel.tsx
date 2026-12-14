import * as React from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  FileText,
  Info,
  LayoutDashboard,
  Link2,
  PoundSterling,
  Receipt,
  Scale,
  ShieldAlert,
  Users,
  Wallet,
} from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { ContentCard, ContentSectionHeader } from '@/shared/ui/content-section'
import { Button } from '@/shared/ui/button'
import { StatCard } from '@/shared/ui/card'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip'
import { cn } from '@/shared/lib/utils'
import { useAuthStore } from '@/features/auth/store'
import { BillingExceptionBadge } from '@/features/billing/components/BillingStatusBadge'
import { useFundingContractsSummary } from '@/features/billing/hooks/useFundingContracts'
import {
  useVisitReconciliationExceptionQueue,
  useVisitReconciliationsSummary,
} from '@/features/billing/hooks/useVisitReconciliations'
import { usePayrollRunsSummary } from '@/features/billing/hooks/usePayrollRuns'
import { useInvoiceRunsSummary } from '@/features/billing/hooks/useInvoiceRuns'
import { usePaymentsSummary } from '@/features/billing/hooks/usePayments'
import { useOrganisationBillingScope } from '@/features/billing/hooks/useOrganisationBillingScope'
import { useGlobalLocationScope } from '@/features/locations/hooks/useGlobalLocationScope'

/** A loaded count, or "—" when it is not available (never a placeholder number). */
function countText(value: number | null): string {
  return value == null ? '—' : String(value)
}

function countDetail(value: number | null, singular: string, plural: string, suffix: string): string {
  if (value == null) return 'Not available right now'
  return `${value} ${value === 1 ? singular : plural} ${suffix}`
}

function DashboardHelpIcon({ label, tooltip }: { label: string; tooltip: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex shrink-0 text-muted-foreground transition-colors hover:text-foreground"
          aria-label={`About ${label}`}
          onClick={e => {
            e.preventDefault()
            e.stopPropagation()
          }}
        >
          <Info className="h-3.5 w-3.5" aria-hidden />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-sm text-left text-xs leading-snug">
        {tooltip}
      </TooltipContent>
    </Tooltip>
  )
}

function DashboardSectionHeading({
  icon,
  iconClassName,
  title,
  tooltip,
}: {
  icon: React.ReactNode
  iconClassName: string
  title: string
  tooltip: string
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className={cn(
          'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
          iconClassName,
        )}
      >
        {icon}
      </span>
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
        {title}
        <DashboardHelpIcon label={title} tooltip={tooltip} />
      </h3>
    </div>
  )
}

function QuickActionLink({
  to,
  search,
  icon,
  iconClassName,
  title,
  tooltip,
  detail,
}: {
  to: string
  search?: Record<string, string>
  icon: React.ReactNode
  iconClassName: string
  title: string
  tooltip: string
  detail: string
}) {
  return (
    <Link
      to={to}
      search={search}
      className="group flex items-center gap-3 rounded-xl border border-border bg-background px-3 py-3 text-sm transition-colors hover:border-primary/30 hover:bg-muted/30"
    >
      <span
        className={cn(
          'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
          iconClassName,
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 font-medium text-foreground">
          {title}
          <DashboardHelpIcon label={title} tooltip={tooltip} />
        </span>
        <span className="block text-xs text-muted-foreground">{detail}</span>
      </span>
      <ArrowRight
        className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
        aria-hidden
      />
    </Link>
  )
}

export function BillingDashboardPanel() {
  const { locationId } = useGlobalLocationScope()
  const can = useAuthStore(s => s.can)
  const canFunding = can('billing.funding_contracts.read')
  const canVisits = can('billing.visit_reconciliations.read')
  const canPayroll = can('billing.payroll_runs.read')
  const canInvoices = can('billing.invoice_runs.read')
  const canPayments = can('billing.payments.read')
  // RP-40: payments are organisation-wide, so they also need organisation billing scope.
  const hasOrganisationBillingScope = useOrganisationBillingScope()

  const summaryQuery = useFundingContractsSummary(undefined, canFunding)
  const visitSummaryQuery = useVisitReconciliationsSummary(locationId, canVisits)
  const payrollSummaryQuery = usePayrollRunsSummary(locationId, canPayroll)
  const invoiceSummaryQuery = useInvoiceRunsSummary(locationId, canInvoices)
  const paymentsSummaryQuery = usePaymentsSummary(canPayments && hasOrganisationBillingScope)
  const exceptionQueueQuery = useVisitReconciliationExceptionQueue(10, locationId, canVisits)
  // Real figures only: null when the summary has not loaded or failed (shown as "—").
  const stats = {
    missingFundingContracts: summaryQuery.data?.missingFundingContracts ?? null,
    visitsReady: visitSummaryQuery.data?.visitsReady ?? null,
    visitsWithExceptions: visitSummaryQuery.data?.visitsWithExceptions ?? null,
    payrollDrafts: payrollSummaryQuery.data?.payrollDrafts ?? null,
    invoiceDrafts: invoiceSummaryQuery.data?.invoiceDrafts ?? null,
    unmatchedPayments: paymentsSummaryQuery.data?.unmatchedPayments ?? null,
    overdueInvoices: paymentsSummaryQuery.data?.overdueInvoices ?? null,
  }
  const exceptionQueue = exceptionQueueQuery.data ?? []
  const visitLoading = visitSummaryQuery.isLoading
  const paymentsLoading = paymentsSummaryQuery.isLoading
  const showStatCards = canVisits || canPayments

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-6">
        <ContentSectionHeader
          icon={<LayoutDashboard className="h-5 w-5" aria-hidden />}
          iconClassName="bg-sky-500/10 text-sky-700 dark:text-sky-300"
          title="Billing dashboard"
          description="Visits ready for finance, open exceptions, draft runs, and credit control — at a glance."
        />

        {showStatCards ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {canVisits ? (
          <>
          <StatCard
            label="Visits ready"
            value={countText(stats.visitsReady)}
            hint="Approved for pay / invoice"
            loading={visitLoading}
            icon={<CheckCircle2 className="h-5 w-5" aria-hidden />}
            tone="emerald"
            tooltip="Completed visits approved for pay and/or invoice. Ready to include in payroll and invoice runs."
            to="/billing/visit-reconciliation"
          />
          <StatCard
            label="Exceptions"
            value={countText(stats.visitsWithExceptions)}
            hint="Need attention before billing"
            loading={visitLoading}
            icon={<CircleAlert className="h-5 w-5" aria-hidden />}
            tone="amber"
            tooltip="Visit reconciliations with unresolved finance exceptions — missing cards, funding, or times."
            to="/billing/visit-reconciliation"
          />
          </>
          ) : null}
          {canPayments ? (
          <>
          <StatCard
            label="Overdue invoices"
            value={countText(stats.overdueInvoices)}
            hint="Unpaid over 7 days"
            loading={paymentsLoading}
            icon={<Receipt className="h-5 w-5" aria-hidden />}
            tone="rose"
            tooltip="Locked or sent invoice runs with an unpaid balance overdue by more than 7 days."
            to="/billing/payments"
          />
          <StatCard
            label="Unmatched payments"
            value={countText(stats.unmatchedPayments)}
            hint="Received, not fully linked"
            loading={paymentsLoading}
            icon={<Link2 className="h-5 w-5" aria-hidden />}
            tone="violet"
            tooltip="Payments received but not fully matched to invoice runs."
            to="/billing/payments"
          />
          </>
          ) : null}
        </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-3">
          {canVisits ? (
          <ContentCard className="space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <DashboardSectionHeading
                icon={<ShieldAlert className="h-4 w-4" aria-hidden />}
                iconClassName="bg-amber-500/10 text-amber-800 dark:text-amber-300"
                title="Exception queue"
                tooltip="Open finance exceptions from visit reconciliation. Resolve these before approving pay or invoices."
              />
              <Button variant="outline" size="sm" asChild>
                <Link to="/billing/visit-reconciliation" className="inline-flex items-center gap-1.5">
                  <ClipboardList className="h-3.5 w-3.5" aria-hidden />
                  Review visits
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </Button>
            </div>

            {exceptionQueueQuery.isError ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/10 px-4 py-10 text-center text-sm text-muted-foreground">
                Could not load the exception queue. Open Visit reconciliation to review exceptions.
              </div>
            ) : exceptionQueueQuery.isLoading ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/10 px-4 py-10 text-center text-sm text-muted-foreground">
                Loading exceptions…
              </div>
            ) : exceptionQueue.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/10 px-4 py-10 text-center">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-5 w-5" aria-hidden />
                </span>
                <p className="text-sm font-medium text-foreground">No open finance exceptions</p>
                <p className="max-w-sm text-xs text-muted-foreground">
                  Visits are clearing cleanly. New issues will appear here when setup or times need a fix.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40">
                      <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Exception</th>
                      <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Reference</th>
                      <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Service user</th>
                      <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exceptionQueue.map(row => (
                      <tr key={row.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                        <td className="px-3 py-2.5">
                          <BillingExceptionBadge
                            code={row.code}
                            message={row.message}
                            serviceUserId={row.serviceUserId}
                            employeeId={row.employeeId}
                            scheduledJobId={row.scheduledJobId}
                          />
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs">{row.visitRef}</td>
                        <td className="px-3 py-2.5">{row.serviceUser}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{row.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ContentCard>
          ) : null}

          <ContentCard className="space-y-4">
            <DashboardSectionHeading
              icon={<Scale className="h-4 w-4" aria-hidden />}
              iconClassName="bg-sky-500/10 text-sky-700 dark:text-sky-300"
              title="Quick actions"
              tooltip="Shortcuts to payroll, invoices, setup gaps, and payment matching."
            />
            <ul className="space-y-2">
              {canPayroll ? (
              <li>
                <QuickActionLink
                  to="/billing/payroll-runs"
                  icon={<Users className="h-4 w-4" aria-hidden />}
                  iconClassName="bg-sky-500/10 text-sky-700 dark:text-sky-300"
                  title="Payroll drafts"
                  tooltip="Payroll runs still in draft or ready for review. Calculate and approve before locking for export."
                  detail={countDetail(stats.payrollDrafts, 'run', 'runs', 'awaiting review')}
                />
              </li>
              ) : null}
              {canInvoices ? (
              <li>
                <QuickActionLink
                  to="/billing/invoice-runs"
                  icon={<FileText className="h-4 w-4" aria-hidden />}
                  iconClassName="bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                  title="Invoice drafts"
                  tooltip="Invoice runs not yet locked or sent. Pulls approved billable visits for a period."
                  detail={countDetail(stats.invoiceDrafts, 'run', 'runs', 'in progress')}
                />
              </li>
              ) : null}
              {canFunding ? (
              <li>
                <QuickActionLink
                  to="/billing"
                  search={{ tab: 'funding-contracts' }}
                  icon={<AlertTriangle className="h-4 w-4" aria-hidden />}
                  iconClassName="bg-amber-500/10 text-amber-800 dark:text-amber-300"
                  title="Setup gaps"
                  tooltip="Active service users without a ready funding contract (missing or incomplete), needed for clean billing."
                  detail={countDetail(
                    stats.missingFundingContracts,
                    'service user',
                    'service users',
                    'without a ready funding contract',
                  )}
                />
              </li>
              ) : null}
              {canPayments ? (
              <li>
                <QuickActionLink
                  to="/billing/payments"
                  icon={<Wallet className="h-4 w-4" aria-hidden />}
                  iconClassName="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  title="Credit control"
                  tooltip="Record remittances, match them to invoices, and track aged debt."
                  detail={countDetail(stats.unmatchedPayments, 'payment', 'payments', 'not fully linked')}
                />
              </li>
              ) : null}
            </ul>
          </ContentCard>
        </div>

        <ContentCard className="border-dashed bg-muted/15">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <PoundSterling className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                Core billing rule
                <DashboardHelpIcon
                  label="Core billing rule"
                  tooltip="Every charge and pay line must trace back to a completed visit with approved times. Payroll and invoicing are separate runs. Missing rates or funding create exceptions rather than silent amounts."
                />
              </p>
              <p className="text-sm text-muted-foreground">
                Completed and approved visits are the finance source. Carer pay and client/funder invoice are
                calculated separately. Missing setup creates exceptions — never silent billing.
              </p>
            </div>
          </div>
        </ContentCard>
      </div>
    </TooltipProvider>
  )
}
