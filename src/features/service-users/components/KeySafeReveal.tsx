import * as React from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import { revealServiceUserKeySafe } from '@/features/service-users/api/service-users.api'
import { toastApiError } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/utils'

/** What the API shows in place of a recorded key-safe code. */
export const KEY_SAFE_MASK = '••••'

/**
 * A recorded key-safe code, masked. Staff holding `service_users.key_safe.reveal` can show it; the API
 * logs every reveal (RP-41). The code is kept only in this component's state and dropped on Hide.
 */
export function KeySafeReveal({
  serviceUserId,
  hasCode,
  label = 'Code',
  className,
  reveal: fetchCode = revealServiceUserKeySafe,
}: {
  serviceUserId: string
  hasCode: boolean
  label?: string
  className?: string
  /** Which code to fetch (default: the Home & access key-safe code). */
  reveal?: (serviceUserId: string) => Promise<string | null>
}) {
  const canReveal = useAuthStore(s => s.can('service_users.key_safe.reveal'))
  const [code, setCode] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  React.useEffect(() => setCode(null), [serviceUserId, hasCode])
  if (!hasCode) return null

  async function reveal() {
    setBusy(true)
    try {
      setCode(await fetchCode(serviceUserId))
    } catch (e) {
      toastApiError(e, 'Could not show the key safe code')
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-sm', className)} data-testid="key-safe-reveal">
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-mono">{code ?? KEY_SAFE_MASK}</span>
      {canReveal ? (
        code == null ? (
          <Button type="button" size="sm" variant="ghost" className="h-7 px-2" disabled={busy} onClick={() => void reveal()}>
            <Eye className="mr-1 h-3.5 w-3.5" aria-hidden /> Reveal
          </Button>
        ) : (
          <Button type="button" size="sm" variant="ghost" className="h-7 px-2" onClick={() => setCode(null)}>
            <EyeOff className="mr-1 h-3.5 w-3.5" aria-hidden /> Hide
          </Button>
        )
      ) : null}
    </span>
  )
}
