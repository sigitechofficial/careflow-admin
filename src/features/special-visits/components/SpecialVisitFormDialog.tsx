import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useServiceUsers } from '@/features/service-users/hooks/useServiceUsers'
import {
  createSpecialVisit,
  specialVisitKeys,
  type CreateSpecialVisitBody,
} from '@/features/special-visits/api'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Combobox, type ComboboxOption } from '@/shared/ui/combobox'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Label, Textarea } from '@/shared/ui/form-field'
import { toastApiError, toastSuccess, toastWarning } from '@/shared/lib/toast'
import { formatMinutes } from '@/features/timebank/timebank-format'

import { DateTimeInput } from '@/shared/ui/date-time-input'
import { orgDatetimeLocalToIso } from '@/shared/lib/operational-day.util'
import { allocationWarningsSummary } from '@/features/scheduling/utils/allocate-job-warnings.util'
import {
  checkResultFromError,
  type SpecialVisitCheckResult as CheckResult,
} from '../special-visit-allocation-check'
/** A5: organisation wall time → ISO string (was treated as UTC: an hour out in British Summer Time). */
function localInputToIso(value: string): string | null {
  return orgDatetimeLocalToIso(value) || null
}

type Draft = {
  serviceUserId: string
  start: string
  end: string
  title: string
  notes: string
}

export function SpecialVisitFormDialog({
  open,
  onClose,
  employeeId,
  weekStart,
  remainingHours,
}: {
  open: boolean
  onClose: () => void
  employeeId: string
  /** 'YYYY-MM-DD' Monday of the selected week. */
  weekStart: string
  /** Remaining contracted hours for the week (for the soft over-limit warning). */
  remainingHours: number | undefined
}) {
  const qc = useQueryClient()

  const defaultDraft = React.useCallback(
    (): Draft => ({
      serviceUserId: '',
      start: `${weekStart}T09:00`,
      end: `${weekStart}T10:00`,
      title: '',
      notes: '',
    }),
    [weekStart],
  )

  const [draft, setDraft] = React.useState<Draft>(defaultDraft)
  const [error, setError] = React.useState<string | null>(null)
  const [serviceUserSearch, setServiceUserSearch] = React.useState('')
  const [selectedServiceUserName, setSelectedServiceUserName] = React.useState('')
  const [check, setCheck] = React.useState<CheckResult | null>(null)

  React.useEffect(() => {
    if (open) {
      setDraft(defaultDraft())
      setError(null)
      setCheck(null)
      setServiceUserSearch('')
      setSelectedServiceUserName('')
    }
  }, [open, defaultDraft])

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    // A changed visit is checked again.
    setCheck(null)
    setDraft(d => ({ ...d, [key]: value }))
  }

  const serviceUsersQuery = useServiceUsers(
    { limit: 50, search: serviceUserSearch.trim() || undefined },
    open,
  )

  const serviceUserOptions = React.useMemo<ComboboxOption[]>(() => {
    const options = (serviceUsersQuery.data?.rows ?? []).map(su => ({
      value: su.id,
      label: [su.firstName, su.lastName].filter(Boolean).join(' ') || 'Unnamed',
      description: su.serviceUserNumber ?? undefined,
    }))
    // Keep the chosen service user visible even when the server-side search excludes them.
    if (draft.serviceUserId && !options.some(o => o.value === draft.serviceUserId)) {
      options.unshift({
        value: draft.serviceUserId,
        label: selectedServiceUserName || 'Selected service user',
        description: undefined,
      })
    }
    return options
  }, [serviceUsersQuery.data?.rows, draft.serviceUserId, selectedServiceUserName])

  const createMutation = useMutation({
    mutationFn: (body: CreateSpecialVisitBody) => createSpecialVisit(body),
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: specialVisitKeys.list(employeeId, weekStart) })
      void qc.invalidateQueries({ queryKey: specialVisitKeys.summary(employeeId, weekStart) })
      if (result.serviceUserHoursApprovalRequested) {
        toastWarning('Sent to Hours approvals — not added yet', result.serviceUserHoursApprovalRequested)
      } else if (result.carerHoursApprovalRequested) {
        toastWarning('Special visit added — waiting for a manager', result.carerHoursApprovalRequested)
      } else if (result.carerHoursWarning || result.weeklyHoursWarning) {
        toastWarning(
          'Special visit added — over the weekly hours',
          [result.weeklyHoursWarning ? `${result.weeklyHoursWarning}.` : null, result.carerHoursWarning]
            .filter(Boolean)
            .join(' '),
        )
      } else if (result.allocationWarnings?.length) {
        toastWarning(
          'Special visit added — with allocation warnings',
          allocationWarningsSummary(result.allocationWarnings),
        )
      } else if (result.fromTimebankMinutes) {
        toastSuccess(
          'Special visit added',
          `${formatMinutes(result.fromTimebankMinutes)} over the weekly hours taken from the service user's timebank.`,
        )
      } else {
        toastSuccess('Special visit added')
      }
      onClose()
    },
    onError: e => {
      const result = checkResultFromError(e)
      if (result) setCheck(result)
      else toastApiError(e, 'Could not add the special visit')
    },
  })

  const startIso = localInputToIso(draft.start)
  const endIso = localInputToIso(draft.end)
  const durationHours =
    startIso && endIso
      ? (new Date(endIso).getTime() - new Date(startIso).getTime()) / 3_600_000
      : null
  const exceedsRemaining =
    durationHours != null &&
    durationHours > 0 &&
    remainingHours != null &&
    durationHours > remainingHours

  const handleSave = (force = false) => {
    setError(null)
    if (!draft.serviceUserId) {
      setError('Select a service user.')
      return
    }
    if (!draft.title.trim()) {
      setError('A title is required.')
      return
    }
    if (!startIso || !endIso) {
      setError('Start and end date/time are required.')
      return
    }
    if (new Date(endIso).getTime() <= new Date(startIso).getTime()) {
      setError('End date/time must be after start date/time.')
      return
    }
    createMutation.mutate({
      employeeId,
      serviceUserId: draft.serviceUserId,
      startDateTime: startIso,
      endDateTime: endIso,
      title: draft.title.trim(),
      notes: draft.notes.trim() || undefined,
      ...(force ? { force: true } : {}),
    })
  }

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Add special visit</DialogTitle>
          <DialogDescription>
            Schedule a flexible visit for a service user to fill the carer’s remaining contracted
            hours for the week of {weekStart}.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label required>Service user</Label>
              <Combobox
                options={serviceUserOptions}
                value={draft.serviceUserId}
                onChange={value => {
                  set('serviceUserId', value)
                  setSelectedServiceUserName(
                    serviceUserOptions.find(o => o.value === value)?.label ?? '',
                  )
                }}
                placeholder="Select service user…"
                searchPlaceholder="Search service users…"
                emptyText={
                  serviceUsersQuery.isError
                    ? 'Could not load service users.'
                    : 'No service users found.'
                }
                loading={serviceUsersQuery.isLoading || serviceUsersQuery.isFetching}
                onSearchChange={setServiceUserSearch}
                allowDeselect={false}
                aria-label="Service user"
                data-testid="special-visit-service-user"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label required>Start date/time</Label>
              <DateTimeInput
               
                value={draft.start}
                onChange={e => set('start', e.target.value)}
                data-testid="special-visit-start"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label required>End date/time</Label>
              <DateTimeInput
               
                value={draft.end}
                onChange={e => set('end', e.target.value)}
                data-testid="special-visit-end"
              />
              {exceedsRemaining ? (
                <p className="text-xs text-warning">
                  This exceeds the remaining contracted hours.
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label required>Title</Label>
              <Input
                value={draft.title}
                onChange={e => set('title', e.target.value)}
                placeholder="e.g. Shadowing, admin, client drop-in…"
                data-testid="special-visit-title"
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label>Notes</Label>
              <Textarea
                rows={3}
                value={draft.notes}
                onChange={e => set('notes', e.target.value)}
                placeholder="Optional details…"
                data-testid="special-visit-notes"
              />
            </div>
          </div>

          {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
          {check ? (
            <div
              className={
                check.canForce
                  ? 'mt-3 space-y-1.5 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100'
                  : 'mt-3 space-y-1.5 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive'
              }
              role="alert"
              data-testid="special-visit-allocation-check"
            >
              <p className="font-medium">{check.message}</p>
              <ul className="list-disc space-y-0.5 pl-5">
                {check.warnings.map((w, i) => (
                  <li key={`${w.type}-${i}`}>{w.message}</li>
                ))}
              </ul>
              {check.canForce ? (
                <p className="text-xs">
                  The same checks as the rota (Settings › Dom Rules › Allocation rules). Adding it anyway
                  puts these warnings on the carer’s booking.
                </p>
              ) : null}
            </div>
          ) : null}
        </DialogBody>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          {check?.canForce ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => handleSave(true)}
              disabled={createMutation.isPending}
              data-testid="special-visit-save-anyway"
            >
              Add anyway
            </Button>
          ) : null}
          <Button
            type="button"
            onClick={() => handleSave()}
            disabled={createMutation.isPending || (check != null && !check.canForce)}
            data-testid="special-visit-save"
          >
            {createMutation.isPending ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : null}
            Add special visit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
