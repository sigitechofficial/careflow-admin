import { FINANCIAL_TEST_RESET_ENABLED } from '@/features/billing/utils/financial-test-reset'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, Calculator, CheckCircle2, ChevronDown, ClipboardCheck, Eye, Filter, Landmark, Loader2, RefreshCw, Search, Trash2, Wallet, XCircle } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Combobox } from '@/shared/ui/combobox'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { Input } from '@/shared/ui/input'
import { BillingExceptionBadge, VisitReconStatusBadge } from '@/features/billing/components/BillingStatusBadge'
import { VisitReconciliationDetailDialog } from '@/features/billing/components/VisitReconciliationDetailDialog'
import {
  useApproveVisitReconciliation,
  useBackfillVisitReconciliations,
  useBulkApproveVisitReconciliations,
  useClearAllVisitReconciliations,
  useRecalculateVisitReconciliationAmounts,
  useRejectVisitReconciliation,
  useVisitReconciliations,
} from '@/features/billing/hooks/useVisitReconciliations'
import { useAuthStore } from '@/features/auth/store'
import { useGlobalLocationScope } from '@/features/locations/hooks/useGlobalLocationScope'
import {
  formatVisitNightDutyLabel,
  listBlockingExceptionCodes,
  type ApproveScope,
  type VisitNightDutyFilter,
  type VisitReconciliationRow,
} from '@/features/billing/types/visit-reconciliation.types'
import { Badge } from '@/shared/ui/badge'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { listServiceUsers } from '@/features/service-users/api'
import { listAllEmployees } from '@/features/employees/api'
import { SERVICE_USER_PROFILE_ROUTE } from '@/features/service-users/service-user-profile-tabs'
import { useOrganisationDisplayFormat } from '@/shared/context/organisation-display-format.context'
import { formatReconClock } from '@/features/billing/utils/visit-reconciliation-display.util'
import { PayEvaluationFailuresCard } from '@/features/billing/components/PayEvaluationFailuresCard'
import { cn, formatCurrency, formatDateTime } from '@/shared/lib/utils'

type VisitReconciliationRecalculateSummary = NonNullable<
  ReturnType<typeof useRecalculateVisitReconciliationAmounts>['data']
>

function serviceUserOptionLabel(row: {
  preferredName?: string | null
  firstName?: string | null
  lastName?: string | null
  serviceUserNumber?: string | null
}): string {
  const name =
    row.preferredName?.trim() ||
    `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim() ||
    'Unnamed service user'
  return row.serviceUserNumber ? `${name} (${row.serviceUserNumber})` : name
}

function carerOptionLabel(row: {
  fullName?: string | null
  firstName?: string | null
  lastName?: string | null
}): string {
  return (
    row.fullName?.trim() ||
    `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim() ||
    'Unnamed carer'
  )
}

/** Human labels for the two pay/bill decisions on a visit. */
const SCOPE_LABEL: Record<ApproveScope, string> = {
  PAY: 'Pay carer',
  INVOICE: 'Bill client / funder',
  BOTH: 'Pay & bill',
}

const SCOPE_APPROVE_TOAST: Record<ApproveScope, string> = {
  PAY: 'Approved — carer will be paid for this visit.',
  INVOICE: 'Approved — client / funder will be billed for this visit.',
  BOTH: 'Approved for carer pay and client / funder billing.',
}

const SCOPE_REJECT_TOAST: Record<ApproveScope, string> = {
  PAY: 'Rejected — carer will not be paid for this visit.',
  INVOICE: 'Rejected — client / funder will not be billed for this visit.',
  BOTH: 'Rejected for both carer pay and client / funder billing.',
}

const SCOPE_DIALOG_TITLE: Record<ApproveScope, string> = {
  BOTH: 'Approve — All (pay & bill)',
  PAY: 'Approve — Pay carer only',
  INVOICE: 'Approve — Bill funders only',
}

const SCOPE_DIALOG_DESCRIPTION: Record<ApproveScope, string> = {
  BOTH: 'Pay the carer and bill the client / funders for this visit.',
  PAY: 'Pay the carer only — the client / funder is charged £0.',
  INVOICE: 'Bill the client / funders only — the carer is paid £0.',
}

type PendingApprove = {
  ids: string[]
  scope: ApproveScope
  managerOverride: boolean
  bulk: boolean
  visitRef?: string | null
  existingNotes?: string | null
}

type Props = {
  initialEmployeeId?: string
  initialServiceUserId?: string
}

export function BillingVisitReconciliationPanel({
  initialEmployeeId,
  initialServiceUserId,
}: Props = {}) {
  const canRead = useAuthStore(s => s.can('billing.visit_reconciliations.read' as never))
  const canManage = useAuthStore(s => s.can('billing.visit_reconciliations.manage' as never))
  const { locationId } = useGlobalLocationScope()
  const { formatDate, timeDisplayFormat } = useOrganisationDisplayFormat()
  const [search, setSearch] = React.useState('')
  const [debouncedSearch, setDebouncedSearch] = React.useState('')
  const [serviceUserId, setServiceUserId] = React.useState(initialServiceUserId ?? '')
  const [employeeId, setEmployeeId] = React.useState(initialEmployeeId ?? '')
  const [exceptionsOnly, setExceptionsOnly] = React.useState(false)
  const [payOverChargeOnly, setPayOverChargeOnly] = React.useState(false)
  const [nightDuty, setNightDuty] = React.useState<VisitNightDutyFilter | ''>('')

  React.useEffect(() => {
    if (initialEmployeeId) setEmployeeId(initialEmployeeId)
  }, [initialEmployeeId])

  React.useEffect(() => {
    if (initialServiceUserId) setServiceUserId(initialServiceUserId)
  }, [initialServiceUserId])
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set())
  const [detailRow, setDetailRow] = React.useState<VisitReconciliationRow | null>(null)
  const [pendingApprove, setPendingApprove] = React.useState<PendingApprove | null>(null)
  const [approvalReason, setApprovalReason] = React.useState('')
  const [recalcOpen, setRecalcOpen] = React.useState(false)
  const [recalcReason, setRecalcReason] = React.useState('')
  const [recalcSummary, setRecalcSummary] = React.useState<VisitReconciliationRecalculateSummary | null>(null)

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const serviceUsersQuery = useQuery({
    queryKey: ['billing', 'visit-reconciliation-service-user-options'],
    queryFn: () => listServiceUsers({ limit: 100, showInactive: false }),
    enabled: canRead,
    staleTime: 5 * 60 * 1000,
  })

  const carersQuery = useQuery({
    queryKey: ['billing', 'visit-reconciliation-carer-options'],
    queryFn: () => listAllEmployees({}),
    enabled: canRead,
    staleTime: 5 * 60 * 1000,
  })

  const serviceUserOptions = React.useMemo(
    () =>
      (serviceUsersQuery.data?.rows ?? []).map(row => ({
        value: row.id,
        label: serviceUserOptionLabel(row),
      })),
    [serviceUsersQuery.data],
  )

  const carerOptions = React.useMemo(
    () =>
      (carersQuery.data ?? []).map(row => ({
        value: row.id,
        label: carerOptionLabel(row),
      })),
    [carersQuery.data],
  )

  const query = useVisitReconciliations({
    search: debouncedSearch || undefined,
    serviceUserId: serviceUserId || undefined,
    employeeId: employeeId || undefined,
    hasExceptions: exceptionsOnly ? true : undefined,
    payOverCharge: payOverChargeOnly ? true : undefined,
    nightDuty: nightDuty || undefined,
    locationId: locationId ?? undefined,
    limit: 100,
  })
  const approveMutation = useApproveVisitReconciliation()
  const rejectMutation = useRejectVisitReconciliation()
  const bulkApproveMutation = useBulkApproveVisitReconciliations()
  const backfillMutation = useBackfillVisitReconciliations()
  const recalculateMutation = useRecalculateVisitReconciliationAmounts()
  const clearAllMutation = useClearAllVisitReconciliations()

  // Newest entries on top (createdAt), then latest visit date/time.
  const rows = React.useMemo(() => {
    const list = query.data?.rows ?? []
    return [...list].sort((a, b) => {
      const byCreated = (b.createdAt || '').localeCompare(a.createdAt || '')
      if (byCreated !== 0) return byCreated
      const byDate = (b.date || '').localeCompare(a.date || '')
      if (byDate !== 0) return byDate
      return (b.plannedArrival || '').localeCompare(a.plannedArrival || '')
    })
  }, [query.data?.rows])
  const filteredTotal = query.data?.meta.total ?? rows.length
  const hasActiveFilters = Boolean(
    debouncedSearch || serviceUserId || employeeId || exceptionsOnly || payOverChargeOnly || nightDuty,
  )
  const isMutating =
    approveMutation.isPending ||
    rejectMutation.isPending ||
    bulkApproveMutation.isPending ||
    backfillMutation.isPending ||
    recalculateMutation.isPending ||
    clearAllMutation.isPending

  const selectableIds = React.useMemo(() => rows.map(r => r.id), [rows])
  const allSelected =
    selectableIds.length > 0 && selectableIds.every(id => selectedIds.has(id))
  const someSelected = selectableIds.some(id => selectedIds.has(id))

  React.useEffect(() => {
    setSelectedIds(prev => {
      const visible = new Set(selectableIds)
      const next = new Set([...prev].filter(id => visible.has(id)))
      return next.size === prev.size ? prev : next
    })
  }, [selectableIds])

  const toggleSelected = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set())
      return
    }
    setSelectedIds(new Set(selectableIds))
  }

  const openApproveDialog = (
    ids: string[],
    scope: ApproveScope,
    opts?: {
      managerOverride?: boolean
      bulk?: boolean
      visitRef?: string | null
      existingNotes?: string | null
    },
  ) => {
    setPendingApprove({
      ids,
      scope,
      managerOverride: opts?.managerOverride ?? false,
      bulk: opts?.bulk ?? false,
      visitRef: opts?.visitRef,
      existingNotes: opts?.existingNotes,
    })
    setApprovalReason(opts?.existingNotes?.trim() || '')
  }

  const handleApproveConfirm = async () => {
    if (!pendingApprove?.ids.length) return
    const notes = approvalReason.trim() || undefined
    try {
      if (pendingApprove.bulk || pendingApprove.ids.length > 1) {
        await bulkApproveMutation.mutateAsync({
          ids: pendingApprove.ids,
          scope: pendingApprove.scope,
          approvalNotes: notes,
        })
        setSelectedIds(new Set())
        toastSuccess(
          `Approved ${pendingApprove.ids.length} visit(s) — ${SCOPE_LABEL[pendingApprove.scope]}.`,
        )
      } else {
        const id = pendingApprove.ids[0]
        if (!id) return
        await approveMutation.mutateAsync({
          id,
          scope: pendingApprove.scope,
          managerOverride: pendingApprove.managerOverride,
          exclusive: true,
          approvalNotes: notes,
        })
        toastSuccess(SCOPE_APPROVE_TOAST[pendingApprove.scope])
      }
      setPendingApprove(null)
      setApprovalReason('')
    } catch (err) {
      toastApiError(err, 'Could not approve visit.')
    }
  }

  const handleReject = async (id: string, scope: ApproveScope = 'BOTH') => {
    try {
      await rejectMutation.mutateAsync({ id, scope })
      toastSuccess(SCOPE_REJECT_TOAST[scope])
    } catch (err) {
      toastApiError(err, 'Could not reject visit.')
    }
  }

  const handleBulkApprove = (scope: ApproveScope = 'BOTH') => {
    const ids = selectedIds.size ? [...selectedIds] : rows.map(r => r.id)
    if (!ids.length) return
    openApproveDialog(ids, scope, { bulk: true })
  }

  const handleBackfill = async () => {
    try {
      const data = await backfillMutation.mutateAsync({})
      const reEvaluated = data.reEvaluated ?? 0
      toastSuccess(
        data.count > 0 || reEvaluated > 0
          ? `Synced ${data.count} visit(s); recalculated ${reEvaluated} reconciliation(s).`
          : 'No completed visits to sync.',
      )
    } catch (err) {
      toastApiError(err, 'Could not sync completed visits.')
    }
  }

  const handleRecalculateAmounts = async () => {
    const reason = recalcReason.trim()
    if (!reason) return
    try {
      const ids = selectedIds.size ? [...selectedIds] : undefined
      const data = await recalculateMutation.mutateAsync(ids ? { ids, reason } : { reason })
      setRecalcOpen(false)
      setRecalcReason('')
      setRecalcSummary(data)
    } catch (err) {
      toastApiError(err, 'Could not recalculate amounts.')
    }
  }

  const handleClearAll = async () => {
    const confirmed = window.confirm(
      'Delete ALL visit reconciliations?\n\nThis also removes linked payroll and invoice lines for those visits. You can sync completed visits again afterwards.\n\nThis cannot be undone.',
    )
    if (!confirmed) return
    try {
      const data = await clearAllMutation.mutateAsync({})
      setSelectedIds(new Set())
      setDetailRow(null)
      toastSuccess(
        data.visitReconciliations > 0
          ? `Deleted ${data.visitReconciliations} visit reconciliation(s).`
          : 'No visit reconciliations to delete.',
      )
    } catch (err) {
      toastApiError(err, 'Could not delete visit reconciliations.')
    }
  }

  if (!canRead) {
    return (
      <p className="text-sm text-muted-foreground">
        You do not have permission to view visit reconciliation. Required:{' '}
        <span className="font-mono text-xs">billing.visit_reconciliations.read</span>.
      </p>
    )
  }

  return (
    <div className="space-y-6">
      <PayEvaluationFailuresCard locationId={locationId} />
      <div className="flex flex-col gap-3" data-testid="visit-recon-toolbar">
        <h2 className="sr-only">Visit reconciliation</h2>

        <div className="flex flex-wrap items-center gap-2">
          <Combobox
            options={serviceUserOptions}
            value={serviceUserId}
            onChange={setServiceUserId}
            placeholder="All service users"
            searchPlaceholder="Search service users…"
            emptyText="No service users found."
            loading={serviceUsersQuery.isLoading}
            aria-label="Filter by service user"
            data-testid="visit-recon-filter-service-user"
            className="h-8 w-[220px]"
            allowDeselect
          />
          <Combobox
            options={carerOptions}
            value={employeeId}
            onChange={setEmployeeId}
            placeholder="All carers"
            searchPlaceholder="Search carers…"
            emptyText="No carers found."
            loading={carersQuery.isLoading}
            aria-label="Filter by carer"
            data-testid="visit-recon-filter-carer"
            className="h-8 w-[220px]"
            allowDeselect
          />
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              placeholder="Search visit or name…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="h-8 w-52 pl-8"
              aria-label="Search visit reconciliations"
            />
          </div>
          <select
            className="h-8 rounded-md border border-input bg-background px-2 text-sm"
            value={nightDuty}
            onChange={e => setNightDuty(e.target.value as VisitNightDutyFilter | '')}
            aria-label="Filter by visit type"
          >
            <option value="">All visit types</option>
            <option value="overnight">Overnight (sleeping + waking)</option>
            <option value="SLEEPING_NIGHT">Sleeping night</option>
            <option value="WAKING_NIGHT">Waking night</option>
            <option value="standard">Standard</option>
          </select>
          <Button
            variant={exceptionsOnly ? 'default' : 'outline'}
            size="sm"
            leftIcon={<Filter className="h-3.5 w-3.5" />}
            onClick={() => setExceptionsOnly(v => !v)}
          >
            {exceptionsOnly ? 'Showing exceptions' : 'Exceptions only'}
          </Button>
          <Button
            variant={payOverChargeOnly ? 'destructive' : 'outline'}
            size="sm"
            leftIcon={<AlertTriangle className="h-3.5 w-3.5" />}
            onClick={() => setPayOverChargeOnly(v => !v)}
            aria-pressed={payOverChargeOnly}
            title="Visits where the carers' pay is above the client / funder charge"
            data-testid="visit-recon-pay-over-charge-filter"
          >
            {payOverChargeOnly ? 'Showing pay over charge' : 'Pay over charge'}
          </Button>
          {!query.isLoading && !query.isError ? (
            <span
              className="inline-flex h-8 items-center rounded-md border border-border bg-background px-2.5 text-sm font-semibold tabular-nums text-foreground shadow-sm dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50"
              data-testid="visit-recon-count"
            >
              {filteredTotal === 0
                ? hasActiveFilters
                  ? 'No matching visits'
                  : '0 visits'
                : filteredTotal > rows.length
                  ? `Showing ${rows.length} of ${filteredTotal} visits`
                  : `${filteredTotal} ${filteredTotal === 1 ? 'visit' : 'visits'}`}
            </span>
          ) : null}
        </div>

        {canManage ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={
                <RefreshCw className={`h-3.5 w-3.5 ${backfillMutation.isPending ? 'animate-spin' : ''}`} />
              }
              onClick={() => void handleBackfill()}
              disabled={isMutating}
            >
              Sync completed visits
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={
                <Calculator
                  className={`h-3.5 w-3.5 ${recalculateMutation.isPending ? 'animate-pulse' : ''}`}
                />
              }
              onClick={() => setRecalcOpen(true)}
              disabled={isMutating || !rows.length}
              data-testid="visit-recon-recalculate-amounts"
            >
              {recalculateMutation.isPending
                ? 'Recalculating…'
                : selectedIds.size
                  ? `Recalculate amounts (${selectedIds.size})`
                  : 'Recalculate amounts'}
            </Button>
{FINANCIAL_TEST_RESET_ENABLED ? (
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive"
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => void handleClearAll()}
              disabled={isMutating}
            >
              {clearAllMutation.isPending ? 'Deleting…' : 'Delete all'}
            </Button>
            ) : null}
            <div className="inline-flex">
              <Button
                size="sm"
                className="rounded-r-none"
                leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                onClick={() => void handleBulkApprove('BOTH')}
                disabled={isMutating || !rows.length}
              >
                {selectedIds.size
                  ? `Bulk approve (${selectedIds.size})`
                  : 'Bulk approve all'}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    size="sm"
                    className="rounded-l-none border-l border-primary-foreground/25 px-1.5"
                    disabled={isMutating || !rows.length}
                    aria-label="Bulk approve — pay or bill options"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    Bulk approve {selectedIds.size ? `(${selectedIds.size})` : 'all'}
                  </DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => void handleBulkApprove('PAY')}>
                    <Wallet className="mr-2 h-4 w-4 text-success" aria-hidden />
                    {SCOPE_LABEL.PAY} only
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => void handleBulkApprove('INVOICE')}>
                    <Landmark className="mr-2 h-4 w-4 text-success" aria-hidden />
                    {SCOPE_LABEL.INVOICE} only
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => void handleBulkApprove('BOTH')}>
                    <CheckCircle2 className="mr-2 h-4 w-4 text-success" aria-hidden />
                    {SCOPE_LABEL.BOTH}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        ) : null}
      </div>

      {query.isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading visit reconciliations…
        </div>
      ) : query.isError ? (
        <p className="text-sm text-destructive">Failed to load visit reconciliations.</p>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-muted">
            <ClipboardCheck className="h-5 w-5 text-muted-foreground" aria-hidden />
          </div>
          <p>
            {hasActiveFilters
              ? 'No visits match these filters.'
              : 'No visits awaiting reconciliation.'}
          </p>
          {canManage ? (
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void handleBackfill()}
              disabled={isMutating}
            >
              Sync from completed visits
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[1600px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                {canManage ? (
                  <th className="px-3 py-2.5 w-10">
                    <input
                      ref={el => {
                        if (el) el.indeterminate = someSelected && !allSelected
                      }}
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-input"
                      aria-label="Select all visits"
                      title={allSelected ? 'Clear selection' : 'Select all'}
                    />
                  </th>
                ) : null}
                <th
                  className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap"
                  title="Visit reference: VIS-[BRANCH]-[YYYYMMDD]-[NNNN] (service user branch)"
                >
                  EMONITORED
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Visit type
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Client ID
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Client First Name
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Client Second Name
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Client Address
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Client Post Code
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Visit Date
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Care Type
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Planned Arrival
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Planned Departure
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Actual Arrival
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Actual Departure
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Carer pay
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  Client charge
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
                    Exceptions
                  </span>
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <ClipboardCheck className="h-3.5 w-3.5" aria-hidden />
                    Status
                  </span>
                </th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Details</th>
                {canManage ? (
                  <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Actions</th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {rows.map(row => {
                const needsManager = row.status === 'REQUIRES_MANAGER_APPROVAL'
                const blockingCodes = listBlockingExceptionCodes(row.exceptions)
                const hasBlocking = blockingCodes.length > 0
                const pendingOverrun =
                  (row.overrunMinutes ?? 0) > 0 &&
                  (row.overrunDecision === 'PENDING' || row.overrunDecision == null)
                const locked = row.status === 'LOCKED'
                // Keep All / Carer pay / Funders clickable after auto or manual approval so
                // finance can switch scope later. Only LOCKED freezes actions.
                const allDisabled = isMutating || locked
                const payDisabled = isMutating || locked
                const invoiceDisabled = isMutating || locked
                const rejectDisabled = isMutating || locked
                const managerOverride = needsManager || hasBlocking || pendingOverrun
                const approveTitle = hasBlocking
                  ? `Approve despite exceptions (${blockingCodes.join(', ')}) — manager override`
                  : pendingOverrun
                    ? 'Approve with pending overrun — manager override (or open Details to decide overrun first)'
                    : needsManager
                      ? 'Manager approve (pay & bill)'
                      : row.status === 'APPROVED_FOR_BOTH' ||
                          row.status === 'APPROVED_FOR_PAY' ||
                          row.status === 'APPROVED_FOR_INVOICE'
                        ? 'Change approval — choose a different option'
                        : 'Approve for carer pay and client / funder billing'
                return (
                  <tr key={row.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                    {canManage ? (
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(row.id)}
                          onChange={() => toggleSelected(row.id)}
                          className="h-4 w-4 rounded border-input"
                          aria-label={`Select ${row.visitRef}`}
                        />
                      </td>
                    ) : null}
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {row.visitRef && row.scheduledJobId ? (
                        <Link
                          to="/scheduling/visits/$jobId"
                          params={{ jobId: row.scheduledJobId }}
                          className="font-mono text-xs font-medium tracking-tight text-primary underline-offset-2 hover:underline"
                          title="Open visit details"
                          data-testid="visit-recon-visit-ref-link"
                        >
                          {row.visitRef}
                        </Link>
                      ) : (
                        <div
                          className="font-mono text-xs font-medium tracking-tight"
                          title="Visit reference (immutable). BRANCH = service user branch."
                        >
                          {row.visitRef || '—'}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <Badge
                        variant="secondary"
                        className={
                          row.nightDuty === 'SLEEPING_NIGHT'
                            ? 'bg-indigo-500/10 text-indigo-800 dark:text-indigo-200'
                            : row.nightDuty === 'WAKING_NIGHT'
                              ? 'bg-sky-500/10 text-sky-800 dark:text-sky-200'
                              : 'font-normal'
                        }
                      >
                        {formatVisitNightDutyLabel(row.nightDuty, row.nightDutyLabel)}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">
                      {row.serviceUserId && row.clientId ? (
                        <Link
                          to={SERVICE_USER_PROFILE_ROUTE}
                          params={{ serviceUserId: row.serviceUserId }}
                          className="text-primary underline-offset-2 hover:underline"
                          title="Open client profile"
                          data-testid="visit-recon-client-id-link"
                        >
                          {row.clientId}
                        </Link>
                      ) : (
                        row.clientId || '—'
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {row.clientFirstName || '—'}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {row.clientSecondName || '—'}
                    </td>
                    <td className="px-3 py-2.5 max-w-[180px] truncate" title={row.clientAddress}>
                      {row.clientAddress || '—'}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {row.clientPostCode || '—'}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">
                      {row.date ? formatDate(row.date) : row.visitDate || '—'}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{row.careType || '—'}</td>
                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">
                      {formatReconClock(row.plannedArrival, timeDisplayFormat)}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">
                      {formatReconClock(row.plannedDeparture, timeDisplayFormat)}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">
                      {formatReconClock(row.actualArrival || '00:00:00', timeDisplayFormat)}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">
                      {formatReconClock(row.actualDeparture || '00:00:00', timeDisplayFormat)}
                    </td>
                    <td
                      className={cn(
                        'px-3 py-2.5 tabular-nums whitespace-nowrap font-medium',
                        row.payOverCharge && 'text-destructive',
                      )}
                    >
                      <span className="inline-flex flex-col gap-0.5">
                        <span>{row.payableAmount ?? '—'}</span>
                        {row.payableAmount &&
                        row.approvalNotes?.includes('Payable amount set to') ? (
                          <span className="text-[10px] font-normal text-muted-foreground">
                            Manual
                          </span>
                        ) : null}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap font-medium">
                      <span className="inline-flex flex-col gap-0.5">
                        <span>{row.billableAmount ?? '—'}</span>
                        {row.billableAmount &&
                        row.approvalNotes?.includes('Billable amount set to') ? (
                          <span className="text-[10px] font-normal text-muted-foreground">
                            Manual
                          </span>
                        ) : null}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      {row.exceptions.length === 0 &&
                      !pendingOverrun &&
                      !(row.overrunMinutes && row.overrunDecision) &&
                      !row.payOverCharge ? (
                        <span className="text-xs text-muted-foreground">None</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {row.payOverCharge ? (
                            <span
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-destructive/10 px-1.5 py-0.5 text-[11px] font-medium text-destructive"
                              title={`Carer pay £${row.payOverCharge.visitPay.toFixed(2)} is above the charge £${row.payOverCharge.visitCharge.toFixed(2)} for this visit (all carers)`}
                              data-testid="visit-recon-pay-over-charge"
                            >
                              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden />
                              Pay over charge −£{row.payOverCharge.shortfall.toFixed(2)}
                            </span>
                          ) : null}
                          {(row.overrunMinutes ?? 0) > 0 ? (
                            <span
                              className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                              title={
                                row.overrunReason?.trim()
                                  ? `Overrun +${row.overrunMinutes}m — ${row.overrunReason.trim()}`
                                  : `Overrun +${row.overrunMinutes}m${
                                      row.overrunDecision === 'APPROVED'
                                        ? ' (approved)'
                                        : row.overrunDecision === 'REJECTED'
                                          ? ' (rejected)'
                                          : ' (pending decision)'
                                    }`
                              }
                            >
                              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden />
                              +{row.overrunMinutes}m
                              {row.overrunDecision === 'APPROVED'
                                ? ' approved'
                                : row.overrunDecision === 'REJECTED'
                                  ? ' rejected'
                                  : ' pending'}
                            </span>
                          ) : null}
                          {row.exceptions.map(ex => (
                            <BillingExceptionBadge
                              key={`${ex.code}-${ex.message}`}
                              code={ex.code}
                              message={ex.message}
                              serviceUserId={row.serviceUserId}
                              employeeId={row.employeeId}
                              scheduledJobId={row.scheduledJobId}
                            />
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <VisitReconStatusBadge status={row.status} />
                    </td>
                    <td className="px-3 py-2.5">
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => setDetailRow(row)}
                      >
                        Details
                      </Button>
                    </td>
                    {canManage ? (
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <Button
                            variant={row.status === 'APPROVED_FOR_BOTH' ? 'default' : 'outline'}
                            size="sm"
                            className="h-7 px-2 text-xs"
                            title={
                              row.status === 'APPROVED_FOR_BOTH'
                                ? 'Currently approved for both — click to keep, or use Pay carer / Bill funders to change'
                                : approveTitle
                            }
                            disabled={allDisabled}
                            onClick={() =>
                              openApproveDialog([row.id], 'BOTH', {
                                managerOverride,
                                visitRef: row.visitRef,
                                existingNotes: row.approvalNotes,
                              })
                            }
                          >
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5" aria-hidden />
                            All
                          </Button>
                          <Button
                            variant={row.status === 'APPROVED_FOR_PAY' ? 'default' : 'outline'}
                            size="sm"
                            className="h-7 px-2 text-xs"
                            title={
                              row.status === 'APPROVED_FOR_PAY'
                                ? 'Currently carer pay only — click All or Bill funders to change'
                                : 'Pay the carer only — client / funder is charged £0 for this visit'
                            }
                            disabled={payDisabled}
                            onClick={() =>
                              openApproveDialog([row.id], 'PAY', {
                                managerOverride,
                                visitRef: row.visitRef,
                                existingNotes: row.approvalNotes,
                              })
                            }
                          >
                            <Wallet className="mr-1 h-3.5 w-3.5 text-success" aria-hidden />
                            Pay carer
                          </Button>
                          <Button
                            variant={row.status === 'APPROVED_FOR_INVOICE' ? 'default' : 'outline'}
                            size="sm"
                            className="h-7 px-2 text-xs"
                            title={
                              row.status === 'APPROVED_FOR_INVOICE'
                                ? 'Currently funder billing only — click All or Pay carer to change'
                                : 'Charge the client / funder only — carer is paid £0 for this visit'
                            }
                            disabled={invoiceDisabled}
                            onClick={() =>
                              openApproveDialog([row.id], 'INVOICE', {
                                managerOverride,
                                visitRef: row.visitRef,
                                existingNotes: row.approvalNotes,
                              })
                            }
                          >
                            <Landmark className="mr-1 h-3.5 w-3.5 text-success" aria-hidden />
                            Bill funders
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                            title="Reject (no pay, no charge)"
                            disabled={rejectDisabled}
                            aria-label="Reject visit"
                            onClick={() => void handleReject(row.id, 'BOTH')}
                          >
                            <XCircle className="h-4 w-4" aria-hidden />
                          </Button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <VisitReconciliationDetailDialog
        open={detailRow != null}
        onOpenChange={open => {
          if (!open) setDetailRow(null)
        }}
        row={detailRow}
      />

      <Dialog
        open={pendingApprove != null}
        onOpenChange={open => {
          if (!open) {
            setPendingApprove(null)
            setApprovalReason('')
          }
        }}
      >
        <DialogContent size="sm" className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {pendingApprove ? SCOPE_DIALOG_TITLE[pendingApprove.scope] : 'Approve visit'}
            </DialogTitle>
            <DialogDescription>
              {pendingApprove ? SCOPE_DIALOG_DESCRIPTION[pendingApprove.scope] : null}
              {pendingApprove?.bulk || (pendingApprove?.ids.length ?? 0) > 1
                ? ` Confirming ${pendingApprove?.ids.length ?? 0} visit(s).`
                : pendingApprove?.visitRef
                  ? ` Visit ${pendingApprove.visitRef}.`
                  : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <label className="block space-y-1.5 text-sm">
              <span className="text-xs font-medium text-foreground">
                Reason <span className="font-normal text-muted-foreground">(optional)</span>
              </span>
              <textarea
                value={approvalReason}
                onChange={e => setApprovalReason(e.target.value.slice(0, 2000))}
                rows={4}
                maxLength={2000}
                placeholder="Add a note for this approval decision…"
                className="flex min-h-[96px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-testid="visit-recon-approve-reason"
              />
            </label>
            <p className="text-xs text-muted-foreground">
              You can confirm without a reason. Notes are kept on the visit for audit.
            </p>
          </DialogBody>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setPendingApprove(null)
                setApprovalReason('')
              }}
              disabled={isMutating}
            >
              Cancel
            </Button>
            <Button
              onClick={() => void handleApproveConfirm()}
              disabled={isMutating || !pendingApprove?.ids.length}
              leftIcon={
                isMutating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : undefined
              }
              data-testid="visit-recon-approve-confirm"
            >
              {isMutating ? 'Approving…' : 'Confirm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={recalcOpen}
        onOpenChange={open => {
          if (recalculateMutation.isPending) return
          setRecalcOpen(open)
          if (!open) setRecalcReason('')
        }}
      >
        <DialogContent size="sm" className="max-w-md">
          <DialogHeader>
            <DialogTitle>Recalculate amounts</DialogTitle>
            <DialogDescription>
              {selectedIds.size
                ? `Re-run pay and charge card pricing for the ${selectedIds.size} selected visit(s).`
                : 'Re-run pay and charge card pricing for all unlocked visits.'}{' '}
              Locked visits are not changed.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <label className="block space-y-1.5 text-sm">
              <span className="text-xs font-medium text-foreground">
                Reason <span className="text-destructive">*</span>
              </span>
              <textarea
                value={recalcReason}
                onChange={e => setRecalcReason(e.target.value.slice(0, 1000))}
                rows={4}
                maxLength={1000}
                placeholder="e.g. Pay card rates updated from 1 October"
                className="flex min-h-[96px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-testid="visit-recon-recalculate-reason"
              />
            </label>
            <p className="text-xs text-muted-foreground">The reason is saved on the audit log.</p>
          </DialogBody>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRecalcOpen(false)
                setRecalcReason('')
              }}
              disabled={recalculateMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={() => void handleRecalculateAmounts()}
              disabled={recalculateMutation.isPending || !recalcReason.trim()}
              leftIcon={
                recalculateMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : undefined
              }
              data-testid="visit-recon-recalculate-confirm"
            >
              {recalculateMutation.isPending ? 'Recalculating…' : 'Recalculate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={recalcSummary != null} onOpenChange={open => !open && setRecalcSummary(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Recalculation summary</DialogTitle>
            <DialogDescription>
              {recalcSummary && recalcSummary.reEvaluated > 0
                ? `${recalcSummary.reEvaluated} visit(s) recalculated.`
                : 'No unlocked visits to recalculate.'}
            </DialogDescription>
          </DialogHeader>
          {recalcSummary ? (
            <DialogBody className="space-y-4" data-testid="visit-recon-recalculate-summary">
              <div className="grid grid-cols-2 gap-2 text-sm">
                {[
                  ['Visits recalculated', recalcSummary.reEvaluated],
                  ['Amount changed', recalcSummary.changed],
                  ['No change', recalcSummary.unchanged],
                  ['Failed', recalcSummary.failed],
                  ...(recalcSummary.skippedLocked > 0
                    ? [['Skipped (locked)', recalcSummary.skippedLocked] as const]
                    : []),
                ].map(([label, value]) => (
                  <div key={label} className="rounded-md border border-border px-3 py-2">
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className="text-lg font-semibold text-foreground">{value}</p>
                  </div>
                ))}
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="py-1 font-medium" />
                    <th className="py-1 text-right font-medium">Before</th>
                    <th className="py-1 text-right font-medium">After</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-border">
                    <td className="py-1.5">Carer pay</td>
                    <td className="py-1.5 text-right">{formatCurrency(recalcSummary.totals.payableBefore)}</td>
                    <td className="py-1.5 text-right font-medium">{formatCurrency(recalcSummary.totals.payableAfter)}</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="py-1.5">Funder charge</td>
                    <td className="py-1.5 text-right">{formatCurrency(recalcSummary.totals.billableBefore)}</td>
                    <td className="py-1.5 text-right font-medium">{formatCurrency(recalcSummary.totals.billableAfter)}</td>
                  </tr>
                </tbody>
              </table>
              {recalcSummary.visits.length ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-foreground">Recalculated visits</p>
                  <div className="max-h-72 overflow-auto rounded-md border border-border">
                    <table className="w-full text-sm" data-testid="visit-recon-recalculate-visits">
                      <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
                        <tr>
                          <th className="px-2 py-1.5 font-medium">Visit</th>
                          <th className="px-2 py-1.5 font-medium">Service user / carer</th>
                          <th className="px-2 py-1.5 text-right font-medium">Carer pay</th>
                          <th className="px-2 py-1.5 text-right font-medium">Funder charge</th>
                          <th className="px-2 py-1.5 font-medium">Result</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recalcSummary.visits.map(v => {
                          const money = (before: number | null, after: number | null) =>
                            before === after
                              ? formatCurrency(after ?? 0)
                              : `${formatCurrency(before ?? 0)} → ${formatCurrency(after ?? 0)}`
                          return (
                            <tr
                              key={v.id}
                              className={`border-t border-border ${v.changed ? 'bg-amber-50 dark:bg-amber-950/20' : ''}`}
                            >
                              <td className="px-2 py-1.5">
                                <p className="font-medium text-foreground">{v.visitRef || '—'}</p>
                                <p className="text-xs text-muted-foreground">{formatDateTime(v.plannedStartDateTime)}</p>
                              </td>
                              <td className="px-2 py-1.5">
                                <p className="text-foreground">{v.serviceUserName ?? '—'}</p>
                                <p className="text-xs text-muted-foreground">{v.employeeName ?? 'No carer'}</p>
                              </td>
                              <td className="px-2 py-1.5 text-right">{money(v.payableBefore, v.payableAfter)}</td>
                              <td className="px-2 py-1.5 text-right">{money(v.billableBefore, v.billableAfter)}</td>
                              <td className="px-2 py-1.5">
                                {v.failed ? (
                                  <Badge variant="destructive">Failed</Badge>
                                ) : v.changed ? (
                                  <Badge variant="warning">Changed</Badge>
                                ) : (
                                  <span className="text-xs text-muted-foreground">No change</span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
              {recalcSummary.limitReached ? (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  Only the first 1000 visits were processed. Run it again to continue.
                </p>
              ) : null}
            </DialogBody>
          ) : null}
          <DialogFooter>
            <Button onClick={() => setRecalcSummary(null)} data-testid="visit-recon-recalculate-summary-close">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
