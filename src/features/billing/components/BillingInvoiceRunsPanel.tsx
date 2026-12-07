import { withRunFeedback } from '@/features/billing/utils/run-action-feedback'
import { FINANCIAL_TEST_RESET_ENABLED } from '@/features/billing/utils/financial-test-reset'
import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { Loader2, Plus, Mail, Lock, Calculator, Trash2, CheckCircle2 } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { ApproveInvoiceRunWithExceptionsDialog } from '@/features/billing/components/ApproveInvoiceRunWithExceptionsDialog'
import { EmailInvoiceRunDialog } from '@/features/billing/components/EmailInvoiceRunDialog'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { ContentSectionHeader } from '@/shared/ui/content-section'
import { Button } from '@/shared/ui/button'
import { ExportStatusBadge, InvoiceRunStatusBadge } from '@/features/billing/components/BillingStatusBadge'
import { BillingRunPeriodDialog } from '@/features/billing/components/BillingRunPeriodDialog'
import { InvoiceRunDateFilterBar } from '@/features/billing/components/InvoiceRunDateFilterBar'
import {
  useApproveInvoiceRun,
  useCalculateInvoiceRun,
  useCreateInvoiceRun,
  useDeleteAllInvoiceRuns,
  useInvoiceRuns,
  useLockInvoiceRun,
  useSendInvoiceRun,
} from '@/features/billing/hooks/useInvoiceRuns'
import { useAuthStore } from '@/features/auth/store'
import { useGlobalLocationScope } from '@/features/locations/hooks/useGlobalLocationScope'
import { useOrganisationBillingScope } from '@/features/billing/hooks/useOrganisationBillingScope'
import type { ExportStatus } from '@/features/billing/types/billing.types'
import type { InvoiceRunRow } from '@/features/billing/api/invoice-runs.api'
import { useOrganisationDisplayFormat } from '@/shared/context/organisation-display-format.context'
import {
  InvoiceRunCadenceBadge,
  periodCadence,
} from '@/features/billing/utils/invoice-run-cadence.util'
import {
  invoiceRunOverlapsDateRange,
  rangeForInvoiceRunDatePreset,
  type InvoiceRunDatePreset,
} from '@/features/billing/utils/invoice-run-date-filter.util'

type CadenceTab = 'weekly' | 'monthly'

function filterRowsByCadence(rows: InvoiceRunRow[], tab: CadenceTab): InvoiceRunRow[] {
  return rows.filter((row) => periodCadence(row.periodStart, row.periodEnd).tone === tab)
}

function formatInvoiceNumbers(
  numbers: string[] | undefined | null,
  maxVisible = 2,
): string {
  const list = (numbers ?? []).map(n => n.trim()).filter(Boolean)
  if (list.length === 0) return '—'
  if (list.length <= maxVisible) return list.join(', ')
  return `${list.slice(0, maxVisible).join(', ')} +${list.length - maxVisible}`
}

export function BillingInvoiceRunsPanel() {
  const canRead = useAuthStore(s => s.can('billing.invoice_runs.read' as never))
  // RP-40: a run covers every branch; opening or acting on one needs organisation-wide billing access.
  const organisationBilling = useOrganisationBillingScope()
  const canManage = useAuthStore(s => s.can('billing.invoice_runs.manage' as never)) && organisationBilling
  const { locationId } = useGlobalLocationScope()
  const { formatDate } = useOrganisationDisplayFormat()
  const [createOpen, setCreateOpen] = React.useState(false)
  const [cadenceTab, setCadenceTab] = React.useState<CadenceTab>('weekly')
  const [datePreset, setDatePreset] = React.useState<InvoiceRunDatePreset>('all')
  const [customFrom, setCustomFrom] = React.useState('')
  const [customTo, setCustomTo] = React.useState('')

  const query = useInvoiceRuns({ locationId: locationId ?? undefined })
  const createMutation = useCreateInvoiceRun()
  const calculateMutation = useCalculateInvoiceRun()
  const approveMutation = useApproveInvoiceRun()
  // RP-37: the API approves (someone who did not prepare the run) or sends it for a second person's approval.
  const approveRun = async (args: string | { id: string; exceptionsReason?: string }) => {
    try {
      const res = await approveMutation.mutateAsync(args)
      toastSuccess(
        res?.approval?.outcome === 'PENDING'
          ? 'Sent for approval. Someone other than the people who prepared this run must approve it (Finance › Approvals).'
          : 'Invoice run approved',
      )
    } catch (e) {
      toastApiError(e, 'Could not approve the run')
    }
  }
  const lockMutation = useLockInvoiceRun()
  const sendMutation = useSendInvoiceRun()
  const deleteAllMutation = useDeleteAllInvoiceRuns()
  const [emailRun, setEmailRun] = React.useState<{ id: string; period: string } | null>(null)
  const [approveWithExceptions, setApproveWithExceptions] = React.useState<{
    id: string
    period: string
    exceptions: number
  } | null>(null)

  const rows = query.data ?? []
  const dateFilters = React.useMemo(
    () =>
      rangeForInvoiceRunDatePreset(
        datePreset,
        datePreset === 'custom' ? { dateFrom: customFrom, dateTo: customTo } : undefined,
      ),
    [datePreset, customFrom, customTo],
  )
  const dateFilteredRows = React.useMemo(
    () =>
      rows.filter(row =>
        invoiceRunOverlapsDateRange(row, dateFilters.dateFrom, dateFilters.dateTo),
      ),
    [rows, dateFilters.dateFrom, dateFilters.dateTo],
  )
  const weeklyRows = React.useMemo(
    () => filterRowsByCadence(dateFilteredRows, 'weekly'),
    [dateFilteredRows],
  )
  const monthlyRows = React.useMemo(
    () => filterRowsByCadence(dateFilteredRows, 'monthly'),
    [dateFilteredRows],
  )
  const customCount = React.useMemo(
    () =>
      dateFilteredRows.filter(
        row => periodCadence(row.periodStart, row.periodEnd).tone === 'custom',
      ).length,
    [dateFilteredRows],
  )
  const visibleRows = cadenceTab === 'weekly' ? weeklyRows : monthlyRows
  const rangeHint =
    dateFilters.dateFrom && dateFilters.dateTo
      ? `${formatDate(dateFilters.dateFrom)} → ${formatDate(dateFilters.dateTo)}`
      : dateFilters.dateFrom
        ? `From ${formatDate(dateFilters.dateFrom)}`
        : dateFilters.dateTo
          ? `Until ${formatDate(dateFilters.dateTo)}`
          : null

  const isMutating =
    createMutation.isPending ||
    calculateMutation.isPending ||
    approveMutation.isPending ||
    lockMutation.isPending ||
    sendMutation.isPending ||
    deleteAllMutation.isPending

  const handleCreate = async (values: { periodStart: string; periodEnd: string }) => {
    const created = await withRunFeedback(createMutation.mutateAsync(values), 'Invoice run created', 'Could not create the invoice run')
    if (!created) return
    setCreateOpen(false)
    await withRunFeedback(calculateMutation.mutateAsync(created.id), 'Invoice run calculated', 'Could not calculate the run')
    const tone = periodCadence(values.periodStart, values.periodEnd).tone
    if (tone === 'weekly' || tone === 'monthly') setCadenceTab(tone)
  }

  const handleDeleteAll = () => {
    const ok = window.confirm(
      `Delete ALL ${rows.length} invoice run${rows.length === 1 ? '' : 's'}?\n\n` +
        'This permanently removes every invoice run (including sent/paid ones), unlinks their ' +
        'visits so they can be re-invoiced, and clears payment allocations. This cannot be undone.',
    )
    if (!ok) return
    deleteAllMutation.mutate(undefined, {
      onSuccess: (res) =>
        toastSuccess(`Deleted ${res.deleted} invoice run${res.deleted === 1 ? '' : 's'}`),
      onError: (e) => toastApiError(e, 'Could not delete invoice runs'),
    })
  }

  if (!canRead) {
    return (
      <p className="text-sm text-muted-foreground">
        You do not have permission to view invoice runs. Required:{' '}
        <span className="font-mono text-xs">billing.invoice_runs.read</span>.
      </p>
    )
  }

  return (
    <div className="space-y-6">
      <ContentSectionHeader
        title="Invoice runs"
        titleClassName="sr-only"
        action={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              {rows.length > 0 && FINANCIAL_TEST_RESET_ENABLED ? (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Trash2 className="h-4 w-4" />}
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  disabled={isMutating}
                  onClick={handleDeleteAll}
                >
                  Delete all
                </Button>
              ) : null}
              <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                New invoice run
              </Button>
            </div>
          ) : null
        }
      />

      {!organisationBilling ? (
        <div
          className="rounded-lg border border-border bg-muted/30 p-3 text-sm text-muted-foreground"
          data-testid="billing-invoice-runs-branch-share"
        >
          Invoice runs cover every branch. The figures below are your branch&apos;s share of each run. Opening,
          calculating, approving or sending a run needs organisation-wide billing access; your people&apos;s
          invoices are on their Invoices tab.
        </div>
      ) : null}

      <InvoiceRunDateFilterBar
        preset={datePreset}
        onPresetChange={setDatePreset}
        customFrom={customFrom}
        customTo={customTo}
        onCustomFromChange={setCustomFrom}
        onCustomToChange={setCustomTo}
        testIdPrefix="billing-invoice-runs"
      />

      <div className="border-b border-border">
        <nav className="-mb-px flex flex-wrap gap-1" aria-label="Invoice run cadence">
          {(
            [
              { id: 'weekly' as const, label: 'Weekly', count: weeklyRows.length },
              { id: 'monthly' as const, label: 'Monthly', count: monthlyRows.length },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCadenceTab(tab.id)}
              className={cn(
                'relative px-3 py-2.5 text-sm font-medium transition-colors',
                cadenceTab === tab.id
                  ? 'text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {tab.label}
              <span
                className={cn(
                  'ml-1.5 inline-flex min-w-[1.25rem] justify-center rounded-full px-1.5 py-0.5 text-[11px] tabular-nums',
                  cadenceTab === tab.id
                    ? 'bg-primary/10 text-primary'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                {tab.count}
              </span>
              {cadenceTab === tab.id ? (
                <span className="absolute inset-x-0 -bottom-px h-0.5 bg-primary" />
              ) : null}
            </button>
          ))}
        </nav>
      </div>

      {customCount > 0 ? (
        <p className="text-xs text-muted-foreground">
          {customCount} custom-period run{customCount === 1 ? '' : 's'} hidden from these tabs
          (period is neither ~1 week nor ~1 month).
        </p>
      ) : null}

      {query.isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading invoice runs…
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No invoice runs yet. Create a weekly (~7 day) or monthly period with approved billable visit times.
        </div>
      ) : dateFilteredRows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No invoice runs match this date filter
          {rangeHint ? ` (${rangeHint})` : ''}.
        </div>
      ) : visibleRows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No {cadenceTab} invoice runs
          {rangeHint ? ` in ${rangeHint}` : ' yet'}
          {cadenceTab === 'weekly'
            ? '. Create a run with a ~7 day period.'
            : '. Create a run with a ~28–31 day period.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[1600px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Period</th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Invoice no.</th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Type</th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Status</th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Created by</th>
                <th className="px-3 py-2.5 text-right font-medium text-muted-foreground">Service users</th>
                <th className="px-3 py-2.5 text-right font-medium text-muted-foreground">Invoices</th>
                <th className="px-3 py-2.5 text-right font-medium text-muted-foreground">Paid</th>
                <th className="px-3 py-2.5 text-right font-medium text-muted-foreground">Partial</th>
                <th className="px-3 py-2.5 text-right font-medium text-muted-foreground">Unpaid</th>
                <th className="px-3 py-2.5 text-right font-medium text-muted-foreground">Amount paid</th>
                <th className="px-3 py-2.5 text-right font-medium text-muted-foreground">Net total</th>
                <th className="px-3 py-2.5 text-right font-medium text-muted-foreground">Exceptions</th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Export</th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(row => (
                <tr key={row.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                  <td className="px-3 py-2.5 font-medium">
                    {organisationBilling ? (
                      <Link
                        to="/billing/invoice-runs/$invoiceRunId"
                        params={{ invoiceRunId: row.id }}
                        className="text-primary hover:underline"
                      >
                        {row.period}
                      </Link>
                    ) : (
                      <span>{row.period}</span>
                    )}
                    <div className="text-xs font-normal text-muted-foreground">
                      {formatDate(row.periodStart)} → {formatDate(row.periodEnd)}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className="font-mono text-xs text-foreground"
                      title={(row.invoiceNumbers ?? []).join(', ') || undefined}
                    >
                      {formatInvoiceNumbers(row.invoiceNumbers)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <InvoiceRunCadenceBadge startIso={row.periodStart} endIso={row.periodEnd} />
                  </td>
                  <td className="px-3 py-2.5">
                    <InvoiceRunStatusBadge status={row.status} />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="text-sm text-foreground">
                      {row.createdByName?.trim() || '—'}
                    </div>
                    {row.createdAt ? (
                      <div className="text-xs text-muted-foreground">
                        {formatDate(row.createdAt.slice(0, 10))}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{row.serviceUsers}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{row.funders}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                    {row.invoicesPaid ?? 0}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-amber-700 dark:text-amber-400">
                    {row.invoicesPartPaid ?? 0}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                    {row.invoicesUnpaid ?? 0}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-medium">
                    {row.paidAmount ?? '£0.00'}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-medium">{row.netTotal}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{row.exceptions}</td>
                  <td className="px-3 py-2.5">
                    <ExportStatusBadge status={row.exportStatus as ExportStatus} />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {organisationBilling ? (
                        <Button variant="outline" size="sm" asChild>
                          <Link to="/billing/invoice-runs/$invoiceRunId" params={{ invoiceRunId: row.id }}>
                            View
                          </Link>
                        </Button>
                      ) : null}
                      {canManage &&
                      (row.status === 'DRAFT' ||
                        row.status === 'EXCEPTION_FOUND' ||
                        row.status === 'READY_FOR_REVIEW') ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isMutating}
                          leftIcon={<Calculator className="h-3.5 w-3.5" />}
                          onClick={() => void withRunFeedback(calculateMutation.mutateAsync(row.id), 'Invoice run calculated', 'Could not calculate the run')}
                        >
                          {row.status === 'DRAFT' ? 'Calculate' : 'Recalculate'}
                        </Button>
                      ) : null}
                      {canManage &&
                      (row.status === 'READY_FOR_REVIEW' || row.status === 'EXCEPTION_FOUND') ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isMutating}
                          onClick={() =>
                            row.exceptions > 0
                              ? setApproveWithExceptions({
                                  id: row.id,
                                  period: row.period,
                                  exceptions: row.exceptions,
                                })
                              : void approveRun(row.id)
                          }
                        >
                          Approve
                        </Button>
                      ) : null}
                      {canManage && row.status === 'APPROVED' ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isMutating}
                          leftIcon={<Lock className="h-3.5 w-3.5" />}
                          onClick={() => void withRunFeedback(lockMutation.mutateAsync(row.id), 'Invoice run locked', 'Could not lock the run')}
                        >
                          Lock
                        </Button>
                      ) : null}
                      {canManage &&
                      (row.status === 'LOCKED' ||
                        row.status === 'SENT' ||
                        row.status === 'PART_PAID' ||
                        row.status === 'PAID') ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isMutating}
                          leftIcon={<Mail className="h-3.5 w-3.5" />}
                          onClick={() => setEmailRun({ id: row.id, period: row.period })}
                          data-testid="invoice-run-email-invoices"
                        >
                          {row.status === 'LOCKED' ? 'Email invoices' : 'Resend invoices'}
                        </Button>
                      ) : null}
                      {canManage && row.status === 'LOCKED' ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isMutating}
                          leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                          onClick={() => void withRunFeedback(sendMutation.mutateAsync(row.id), 'Invoice run recorded as sent', 'Could not record the run as sent')}
                          title="Record the run as sent without emailing (e.g. invoices sent outside CareAdmin)"
                        >
                          Record as sent
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EmailInvoiceRunDialog
        open={emailRun !== null}
        onOpenChange={(open) => {
          if (!open) setEmailRun(null)
        }}
        runId={emailRun?.id ?? null}
        period={emailRun?.period}
      />

      <ApproveInvoiceRunWithExceptionsDialog
        open={approveWithExceptions !== null}
        onOpenChange={(open) => {
          if (!open) setApproveWithExceptions(null)
        }}
        exceptions={approveWithExceptions?.exceptions ?? 0}
        period={approveWithExceptions?.period ?? ''}
        isPending={approveMutation.isPending}
        onConfirm={(exceptionsReason) =>
          approveWithExceptions
            ? approveRun({ id: approveWithExceptions.id, exceptionsReason })
            : undefined
        }
      />

      <BillingRunPeriodDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="New invoice run"
        description="Select the billing period. Weekly (~7 days) or monthly (~28–31 days) periods appear on the matching tab."
        isPending={createMutation.isPending || calculateMutation.isPending}
        onSubmit={handleCreate}
      />
    </div>
  )
}
