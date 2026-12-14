import * as React from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Download, ExternalLink, Info, Loader2, Search } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { DateInput } from '@/shared/ui/date-time-input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { ContentSectionHeader } from '@/shared/ui/content-section'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import {
  useExportLearningCompliance,
  useLearningComplianceMatrix,
  useLearningCourses,
} from '@/features/learning/hooks/useLearning'
import type { LearningComplianceListParams } from '@/features/learning/types/learning.types'
import { LearningStatusBadge } from '@/features/learning/components/LearningStatusBadge'
import { useAuthStore } from '@/features/auth/store'
import { ApiError } from '@/shared/api/api-client'

import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import { CarerSuspendedTag } from '@/features/employees/components/CarerSuspendedTag'
import { orgDayStartIso, orgDayEndIso } from '@/shared/lib/operational-day.util'
function ColumnInfo({ label, tooltip }: { label: string; tooltip: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      {label}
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
        <TooltipContent side="top" className="max-w-xs text-left text-xs leading-snug">
          {tooltip}
        </TooltipContent>
      </Tooltip>
    </span>
  )
}

/** Status counts shown in the one-carer header (1 Dec 2026). Not assigned rows are left out. */
const CARER_COUNTS: Array<{ label: string; statuses: string[]; className?: string }> = [
  { label: 'overdue', statuses: ['OVERDUE'], className: 'text-red-700 dark:text-red-300' },
  { label: 'expired', statuses: ['EXPIRED'], className: 'text-red-700 dark:text-red-300' },
  { label: 'expiring soon', statuses: ['EXPIRING_SOON'], className: 'text-amber-700 dark:text-amber-300' },
  { label: 'compliant', statuses: ['COMPLIANT', 'EXTERNAL_EVIDENCE'] },
  { label: 'in progress', statuses: ['ASSIGNED', 'NOT_STARTED', 'IN_PROGRESS', 'AWAITING_ASSESSMENT'] },
  { label: 'exempt', statuses: ['EXEMPT'] },
]

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase())
    .join('')
}

// ─── Filters (1 Dec 2026) ─────────────────────────────────────────────────────

const STATUS_FILTERS: Array<{ value: string; label: string }> = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'EXPIRING_SOON', label: 'Expiring soon' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'NOT_STARTED', label: 'Not started' },
  { value: 'AWAITING_ASSESSMENT', label: 'Awaiting assessment' },
  { value: 'COMPLIANT', label: 'Compliant' },
  { value: 'EXTERNAL_EVIDENCE', label: 'External evidence' },
  { value: 'EXEMPT', label: 'Exempt' },
]

type DatePreset = 'ANY' | 'PAST' | 'NEXT_7' | 'NEXT_30' | 'NEXT_90' | 'RANGE'

const DUE_PRESETS: Array<{ value: DatePreset; label: string }> = [
  { value: 'ANY', label: 'Due: any time' },
  { value: 'PAST', label: 'Past due date' },
  { value: 'NEXT_7', label: 'Due in next 7 days' },
  { value: 'NEXT_30', label: 'Due in next 30 days' },
  { value: 'RANGE', label: 'Due between dates' },
]

const EXPIRY_PRESETS: Array<{ value: DatePreset; label: string }> = [
  { value: 'ANY', label: 'Expires: any time' },
  { value: 'PAST', label: 'Already expired' },
  { value: 'NEXT_30', label: 'Expires in next 30 days' },
  { value: 'NEXT_90', label: 'Expires in next 90 days' },
  { value: 'RANGE', label: 'Expires between dates' },
]

type DateFilter = { preset: DatePreset; from: string; to: string }
const ANY_DATE: DateFilter = { preset: 'ANY', from: '', to: '' }
const DAY_MS = 86_400_000

/** Preset or yyyy-mm-dd range -> inclusive ISO bounds (local day start / end for a range). */
function dateBounds(f: DateFilter): { from?: string; to?: string } {
  const now = new Date()
  const ahead = (days: number) => ({ from: now.toISOString(), to: new Date(now.getTime() + days * DAY_MS).toISOString() })
  switch (f.preset) {
    case 'PAST':
      return { to: now.toISOString() }
    case 'NEXT_7':
      return ahead(7)
    case 'NEXT_30':
      return ahead(30)
    case 'NEXT_90':
      return ahead(90)
    case 'RANGE':
      return {
        ...(f.from ? { from: orgDayStartIso(f.from) } : {}),
        ...(f.to ? { to: orgDayEndIso(f.to) } : {}),
      }
    default:
      return {}
  }
}

function FilterSelect({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: string
  onChange: (v: string) => void
  options: Array<{ value: string; label: string }>
  label: string
  className?: string
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={className ?? 'h-9 w-[190px]'} aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(o => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function DateRangeFields({ value, onChange, label }: { value: DateFilter; onChange: (v: DateFilter) => void; label: string }) {
  if (value.preset !== 'RANGE') return null
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <DateInput
        className="h-9 w-[150px]"
        aria-label={`${label} from`}
        value={value.from}
        onChange={e => onChange({ ...value, from: e.target.value })}
      />
      to
      <DateInput
        className="h-9 w-[150px]"
        aria-label={`${label} to`}
        value={value.to}
        onChange={e => onChange({ ...value, to: e.target.value })}
      />
    </span>
  )
}

export function ComplianceMatrixPanel() {
  const canExport = useAuthStore(s => s.can('learning.compliance.export'))
  // Same permissions as the employee edit route (its Learning tab).
  const canOpenEmployee = useAuthStore(s => s.can('employees.update') || s.can('employees.compliance.update'))
  const navigate = useNavigate()
  const [page, setPage] = React.useState(1)
  // ?q= prefills the search; ?employeeId= shows one carer (dashboard links, 1 Dec 2026).
  const urlSearch = useSearch({ strict: false }) as { q?: string; employeeId?: string }
  const employeeId = urlSearch.employeeId
  const [search, setSearch] = React.useState(urlSearch.q ?? '')
  const exportMut = useExportLearningCompliance()

  const [status, setStatus] = React.useState('ALL')
  const [courseId, setCourseId] = React.useState('ALL')
  const [due, setDue] = React.useState<DateFilter>(ANY_DATE)
  const [expires, setExpires] = React.useState<DateFilter>(ANY_DATE)
  const coursesQuery = useLearningCourses({ limit: 100 })
  const courseOptions = React.useMemo(
    () => [
      { value: 'ALL', label: 'All courses' },
      ...[...(coursesQuery.data?.rows ?? [])]
        .sort((a, b) => a.title.localeCompare(b.title))
        .map(c => ({ value: c.id, label: c.title })),
    ],
    [coursesQuery.data],
  )
  const filtersOn = status !== 'ALL' || courseId !== 'ALL' || due.preset !== 'ANY' || expires.preset !== 'ANY'
  const clearFilters = () => {
    setStatus('ALL')
    setCourseId('ALL')
    setDue(ANY_DATE)
    setExpires(ANY_DATE)
    setPage(1)
  }

  React.useEffect(() => {
    setPage(1)
    if (employeeId) setSearch('')
  }, [employeeId])

  // Same filters for the list and the CSV export.
  const dueBounds = dateBounds(due)
  const expiryBounds = dateBounds(expires)
  const filterParams: LearningComplianceListParams = {
    search: search || undefined,
    employeeId,
    status: status === 'ALL' ? undefined : status,
    courseId: courseId === 'ALL' ? undefined : courseId,
    dueFrom: dueBounds.from,
    dueTo: dueBounds.to,
    expiresFrom: expiryBounds.from,
    expiresTo: expiryBounds.to,
  }

  const query = useLearningComplianceMatrix({
    ...filterParams,
    page,
    // One carer has a few dozen rows at most, so show them on one page for the header counts.
    limit: employeeId ? 100 : 20,
  })
  const rows = query.data?.rows ?? []
  const meta = query.data?.meta
  // Header counts always cover all of the carer's rows, whatever filters are on.
  const carerAll = useLearningComplianceMatrix({ employeeId, limit: 100 }, { enabled: !!employeeId })
  const carerRows = carerAll.data?.rows ?? []
  const carerName = employeeId ? carerRows.find(r => r.employeeName)?.employeeName ?? 'This carer' : null

  const showCarer = (id: string) => void navigate({ to: '/learning/compliance', search: { employeeId: id } as never })

  const onExport = async () => {
    try {
      const result = await exportMut.mutateAsync(filterParams)
      const blob = new Blob([result.csv], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = result.filename ?? 'learning-compliance.csv'
      a.click()
      URL.revokeObjectURL(url)
      toastSuccess('Compliance export downloaded')
    } catch (err) {
      toastApiError(err instanceof ApiError ? err : new Error('Export failed'))
    }
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-4" data-testid="learning-compliance-matrix-panel">
        <ContentSectionHeader
          title="Compliance matrix"
          description="Employee × course compliance snapshots with status badges."
          action={
            canExport ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void onExport()}
                disabled={exportMut.isPending}
              >
                <Download className="mr-1 h-4 w-4" /> Export CSV
              </Button>
            ) : undefined
          }
        />

        {employeeId ? (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5"
            data-testid="compliance-carer-header"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {carerName ? initials(carerName) : ''}
              </span>
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{carerAll.isLoading ? 'Loading…' : carerName}</p>
                {!carerAll.isLoading ? (
                  <p className="text-xs text-muted-foreground">
                    {CARER_COUNTS.map(c => ({ ...c, n: carerRows.filter(r => c.statuses.includes(String(r.complianceStatus))).length }))
                      .filter(c => c.n > 0)
                      .map((c, i) => (
                        <React.Fragment key={c.label}>
                          {i > 0 ? ' · ' : ''}
                          <span className={c.className}>
                            {c.n} {c.label}
                          </span>
                        </React.Fragment>
                      ))}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {canOpenEmployee ? (
                <Button size="sm" variant="outline" asChild>
                  <Link to="/employee/$employeeId/edit" params={{ employeeId }} search={{ tab: 'personal' } as never}>
                    Open carer profile
                    <ExternalLink className="ml-1 h-3.5 w-3.5" aria-hidden />
                  </Link>
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2" data-testid="compliance-filters">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder={employeeId ? 'Search course…' : 'Search employee or course…'}
              value={search}
              onChange={e => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <FilterSelect
            label="Status"
            value={status}
            options={STATUS_FILTERS}
            onChange={v => {
              setStatus(v)
              setPage(1)
            }}
          />
          <FilterSelect
            label="Course"
            value={courseId}
            options={courseOptions}
            className="h-9 w-[220px]"
            onChange={v => {
              setCourseId(v)
              setPage(1)
            }}
          />
          <FilterSelect
            label="Due date"
            value={due.preset}
            options={DUE_PRESETS}
            onChange={v => {
              setDue({ ...ANY_DATE, preset: v as DatePreset })
              setPage(1)
            }}
          />
          <DateRangeFields label="Due" value={due} onChange={v => { setDue(v); setPage(1) }} />
          <FilterSelect
            label="Expiry date"
            value={expires.preset}
            options={EXPIRY_PRESETS}
            className="h-9 w-[210px]"
            onChange={v => {
              setExpires({ ...ANY_DATE, preset: v as DatePreset })
              setPage(1)
            }}
          />
          <DateRangeFields label="Expires" value={expires} onChange={v => { setExpires(v); setPage(1) }} />
          {filtersOn ? (
            <Button size="sm" variant="ghost" className="h-9 text-primary" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : null}
          {!query.isLoading && meta ? (
            <span className="ml-auto text-xs text-muted-foreground" data-testid="compliance-count">
              {meta.total} {meta.total === 1 ? 'record' : 'records'}
            </span>
          ) : null}
        </div>

        {query.isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {filtersOn || search ? 'No records match these filters.' : 'No compliance records found.'}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  {employeeId ? null : <th className="px-3 py-2">Employee</th>}
                  <th className="px-3 py-2">Course</th>
                  <th className="px-3 py-2">
                    <ColumnInfo
                      label="Status"
                      tooltip="Current compliance state for this employee and course — for example Assigned, In progress, Overdue, Compliant, Expiring soon, or Expired."
                    />
                  </th>
                  <th className="px-3 py-2">
                    <ColumnInfo
                      label="Due"
                      tooltip="Deadline to complete the assigned training. If this date passes before the course is finished, the status becomes Overdue."
                    />
                  </th>
                  <th className="px-3 py-2">
                    <ColumnInfo
                      label="Expires"
                      tooltip="When completed training or its certificate stops being valid. After this date the status becomes Expired; near this date it may show Expiring soon."
                    />
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr key={row.id} className="border-t border-border">
                    {employeeId ? null : (
                      <td className="px-3 py-2">
                        {row.employeeId ? (
                          <button
                            type="button"
                            onClick={() => showCarer(row.employeeId)}
                            className="text-left font-medium text-foreground hover:text-primary hover:underline"
                            title="Show this carer's training"
                          >
                            {row.employeeName || '—'}
                          </button>
                        ) : (
                          <div className="font-medium text-foreground">{row.employeeName || '—'}</div>
                        )}
                        <CarerSuspendedTag employeeId={row.employeeId} compact />
                      </td>
                    )}
                    <td className="px-3 py-2">
                      <div className="font-medium text-foreground">{row.courseTitle || '—'}</div>
                      {row.courseCode ? (
                        <div className="text-[11px] text-muted-foreground">{row.courseCode}</div>
                      ) : null}
                    </td>
                    <td className="px-3 py-2">
                      <LearningStatusBadge status={row.complianceStatus} />
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {row.dueAt ? formatOrganisationDate(row.dueAt) : '—'}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {row.expiresAt ? formatOrganisationDate(row.expiresAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {meta && meta.totalPages && meta.totalPages > 1 ? (
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              Page {meta.page} of {meta.totalPages}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!meta.hasNextPage}
                onClick={() => setPage(p => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </TooltipProvider>
  )
}
