import { AlertTriangle, HeartPulse, Mail } from 'lucide-react'
import type { EcmAlertChannelStatus } from '@/features/ecm/types/ecm.types'
import { useEcmHealth } from '@/features/ecm/hooks/useEcm'
import { cn } from '@/shared/lib/utils'

/** D6: alert email / on-call texts that only reach the API log are named, never silent (A6, A12). */
export function EcmChannelWarnings({ channels }: { channels: EcmAlertChannelStatus | null | undefined }) {
  const warnings = [channels?.email?.warning, channels?.text?.warning].filter((w): w is string =>
    Boolean(w),
  )
  if (!warnings.length) return null
  return (
    <div
      className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-900 dark:text-amber-200"
      data-testid="ecm-channel-warnings"
    >
      <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 space-y-0.5">
        <p className="font-medium">Alerts outside CareFlow are not set up</p>
        {warnings.map(w => (
          <p key={w} className="text-xs opacity-90">
            {w}
          </p>
        ))}
      </div>
    </div>
  )
}

export function EcmHealthBanner() {
  const health = useEcmHealth()
  if (!health.data) return null
  const status = health.data.status
  const channelWarnings = <EcmChannelWarnings channels={health.data.channels} />
  if (status === 'HEALTHY') return channelWarnings

  return (
    <>
      {channelWarnings}
      <div
        className={cn(
          'flex items-start gap-3 rounded-lg border px-3 py-2 text-sm',
          status === 'DEGRADED'
            ? 'border-destructive/40 bg-destructive/10 text-destructive'
            : 'border-orange-500/40 bg-orange-500/10 text-orange-900 dark:text-orange-200',
        )}
        data-testid="ecm-health-banner"
      >
        <span
          className={cn(
            'mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
            status === 'DEGRADED'
              ? 'bg-destructive/15 text-destructive'
              : 'bg-orange-500/15 text-orange-800 dark:text-orange-200',
          )}
        >
          {status === 'DEGRADED' ? (
            <AlertTriangle className="h-4 w-4" aria-hidden />
          ) : (
            <HeartPulse className="h-4 w-4" aria-hidden />
          )}
        </span>
        <div className="min-w-0">
          <p className="font-medium">ECM monitor: {status}</p>
          <p className="text-xs opacity-90">{health.data.guidance}</p>
        </div>
      </div>
    </>
  )
}
