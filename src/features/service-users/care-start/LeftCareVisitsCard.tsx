import * as React from 'react'
import { CalendarX, Loader2 } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import { Button } from '@/shared/ui/button'
import { DateInput } from '@/shared/ui/date-time-input'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import { leftCareAppliedMessage, leftCareNeedsAction, leftCareWhatRemains } from './left-care'
import { useApplyLeftCareVisits, useLeftCareVisits } from './useCareStart'

/**
 * SU-1: someone who is Deceased, Discharged or Inactive still has visits on the rota. Shows what
 * is left and offers "Cancel N future visits and end visit plans from <date>" (default: the day of
 * death, else today). Hidden when nothing is left, or when Settings › Care policies › "When a
 * person stops receiving care" is "Leave the rota as it is".
 */
export function LeftCareVisitsCard({ serviceUserId, name }: { serviceUserId: string; name: string }) {
  const canCancel = useAuthStore((s) => s.can('service_users.status.update'))
  const [fromDate, setFromDate] = React.useState<string | undefined>(undefined)
  const { data: base } = useLeftCareVisits(serviceUserId)
  const { data: chosen, isFetching } = useLeftCareVisits(serviceUserId, fromDate, Boolean(fromDate))
  const apply = useApplyLeftCareVisits(serviceUserId)

  if (!leftCareNeedsAction(base) || !base) return null
  const impact = fromDate && chosen ? chosen : base
  const day = fromDate ?? base.fromDate
  const nothingFromDay = impact.futureVisits === 0 && impact.openPlans === 0

  const run = () =>
    apply.mutate(day, {
      onSuccess: (res) => {
        toastSuccess(`Rota updated for ${name}`, leftCareAppliedMessage(res))
        setFromDate(undefined)
      },
      onError: (e) => toastApiError(e, 'Could not cancel the visits'),
    })

  return (
    <div
      className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
      data-testid="left-care-visits-card"
      role="status"
    >
      <div className="flex items-start gap-2">
        <CalendarX className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <div className="space-y-2">
          <p>
            <strong>{name}</strong> is {base.statusName ?? 'no longer receiving care'}, but{' '}
            {leftCareWhatRemains(base)} {base.futureVisits + base.openPlans === 1 ? 'is' : 'are'} still on the rota.
            {base.statusCode === 'DECEASED' ? ' Visits are cancelled from the day of death unless you choose another date.' : null}
          </p>
          {canCancel ? (
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex flex-col gap-1">
                <label htmlFor={`left-care-from-${serviceUserId}`} className="text-xs font-medium">
                  Cancel from
                </label>
                <DateInput
                  id={`left-care-from-${serviceUserId}`}
                  value={day}
                  onChange={(e) => setFromDate(e.target.value || undefined)}
                />
              </div>
              <Button size="sm" onClick={run} disabled={apply.isPending || isFetching || nothingFromDay} data-testid="left-care-visits-apply">
                {apply.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                {nothingFromDay
                  ? `Nothing on the rota from ${formatOrganisationDate(day)}`
                  : `Cancel ${leftCareWhatRemains(impact)} from ${formatOrganisationDate(day)}`}
              </Button>
            </div>
          ) : (
            <p className="text-xs">Ask a manager who can change statuses to cancel them.</p>
          )}
          <p className="text-xs opacity-80">Carers are told. Visits already started or done are not changed.</p>
        </div>
      </div>
    </div>
  )
}
