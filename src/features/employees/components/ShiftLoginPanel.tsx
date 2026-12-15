import * as React from 'react'
import { Clock, Loader2 } from 'lucide-react'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { formatDateTimeGb } from '@/shared/lib/time-format'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { useSetShiftLoginOverride } from '@/features/employees/hooks/useSignInAccess'
import type { ShiftLoginRefusal, ShiftLoginStatus } from '@/features/employees/types'

/** Why the Care app refused this carer, in office words. */
export const SHIFT_REFUSAL_LABEL: Record<ShiftLoginRefusal, string> = {
  NO_VISITS_TODAY: 'they had no visits that day',
  BEFORE_SHIFT: 'it was before their shift times',
  AFTER_SHIFT: 'it was after their shift times',
}

const LET_IN_FOR_HOURS = [2, 8, 24] as const

/**
 * SET-2: General settings › Service management › Restrict login to shift times, on a carer's Care app access:
 * why the last sign-in was refused, and the office's override (let them in for a while; audited).
 */
export function ShiftLoginPanel({
  employeeId,
  name,
  status,
  canManage,
}: {
  employeeId: string
  name: string
  status: ShiftLoginStatus
  canManage: boolean
}) {
  const [reason, setReason] = React.useState('')
  const override = useSetShiftLoginOverride(employeeId)
  const mutation = {
    isPending: override.isPending,
    mutate: (until: string | null) =>
      override.mutate(
        { until, reason: reason.trim() || undefined },
        {
          onSuccess: () => {
            setReason('')
            toastSuccess(until ? `${name} can sign in to the Care app until the time chosen` : 'Override ended')
          },
          onError: e => toastApiError(e, 'Not changed'),
        },
      ),
  }

  if (!status.restricted && !status.overrideUntil) return null
  const refused = status.lastRefused
  return (
    <div className="space-y-2 rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground" data-testid="shift-login-panel">
      <p className="flex items-center gap-1.5 font-medium text-foreground">
        <Clock className="h-3.5 w-3.5" aria-hidden />
        Care app sign-in follows shift times
      </p>
      <p>Set in General settings › Service management › Restrict login to shift times.</p>
      {refused ? (
        <p data-testid="shift-login-last-refused">
          Last refused sign-in: {formatDateTimeGb(refused.at)}
          {refused.reason ? `, because ${SHIFT_REFUSAL_LABEL[refused.reason]}` : ''}.
          {refused.message ? ` They were told: “${refused.message}”` : ''}
        </p>
      ) : null}
      {status.overrideUntil ? (
        <div className="flex flex-wrap items-center justify-between gap-2" data-testid="shift-login-override">
          <p className="text-foreground">
            {name} can sign in outside shift times until {formatDateTimeGb(status.overrideUntil)}
            {status.overrideReason ? ` (${status.overrideReason})` : ''}.
          </p>
          {canManage ? (
            <Button type="button" size="sm" variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate(null)}>
              End now
            </Button>
          ) : null}
        </div>
      ) : canManage ? (
        <div className="flex flex-wrap items-center gap-2">
          <span>Let {name} sign in now for</span>
          {LET_IN_FOR_HOURS.map(h => (
            <Button
              key={h}
              type="button"
              size="sm"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(new Date(Date.now() + h * 3_600_000).toISOString())}
            >
              {h} hours
            </Button>
          ))}
          <Input
            className="h-8 max-w-xs text-xs"
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Reason (optional, kept in the audit log)"
            aria-label="Reason for letting them sign in"
            maxLength={500}
          />
          {mutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
        </div>
      ) : null}
    </div>
  )
}
