import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import {
  beginMySetUp,
  confirmMySetUp,
  fetchMyTwoStep,
  forgetMyDevice,
  replaceMyRecoveryCodes,
  type AuthenticatorSetUp,
} from '@/features/auth/api/two-step.api'
import { AuthenticatorSetUpSteps, RecoveryCodes } from '@/features/auth/components/AuthenticatorSetUpSteps'
import { apiErrorMessage } from '@/shared/lib/api-error-message'
import { formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/form-field'
import { PasswordFormUsername } from '@/shared/ui/password-form-username'

const KEY = ['auth', 'two-step'] as const

/** My account › Two-step sign-in (SEC-1). */
export function TwoStepPanel({ email }: { email: string }) {
  const qc = useQueryClient()
  const query = useQuery({ queryKey: KEY, queryFn: ({ signal }) => fetchMyTwoStep(signal), staleTime: 30_000 })
  const [asking, setAsking] = React.useState<'set-up' | 'recovery-codes' | null>(null)
  const [password, setPassword] = React.useState('')
  const [code, setCode] = React.useState('')
  const [setUp, setSetUp] = React.useState<AuthenticatorSetUp | null>(null)
  const [recoveryCodes, setRecoveryCodes] = React.useState<string[] | null>(null)
  const refresh = () => void qc.invalidateQueries({ queryKey: KEY })

  const close = () => {
    setAsking(null)
    setPassword('')
    setCode('')
    setSetUp(null)
  }
  const prove = useMutation({
    mutationFn: async () => {
      const proof = { currentPassword: password, ...(code.trim() ? { code: code.trim() } : {}) }
      if (asking === 'set-up') setSetUp(await beginMySetUp(proof))
      else {
        const r = await replaceMyRecoveryCodes(proof)
        close()
        setRecoveryCodes(r.recoveryCodes)
        refresh()
      }
    },
    onSuccess: () => {
      setPassword('')
      setCode('')
    },
  })
  const confirm = useMutation({
    mutationFn: confirmMySetUp,
    onSuccess: r => {
      close()
      setRecoveryCodes(r.recoveryCodes)
      refresh()
    },
  })
  const forget = useMutation({
    mutationFn: forgetMyDevice,
    onSuccess: () => {
      toastSuccess('Device removed', 'It will be asked for a code next time.')
      refresh()
    },
    onError: e => toastApiError(e, 'Device not removed'),
  })

  if (query.isLoading)
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading…
      </p>
    )
  const s = query.data
  if (!s) return <p className="text-sm text-destructive">Could not load your two-step sign-in.</p>
  if (s.mode === 'OFF')
    return (
      <p className="text-sm text-muted-foreground">
        Two-step sign-in is switched off for your organisation. It is switched on in General settings › Critical Information.
      </p>
    )

  if (recoveryCodes)
    return <RecoveryCodes codes={recoveryCodes} doneLabel="Done" onDone={() => setRecoveryCodes(null)} />

  if (setUp)
    return (
      <div className="space-y-3">
        <AuthenticatorSetUpSteps
          setUp={setUp}
          busy={confirm.isPending}
          error={confirm.error ? apiErrorMessage(confirm.error) : null}
          onConfirm={c => confirm.mutate(c)}
        />
        <Button type="button" variant="ghost" className="w-full" onClick={close}>
          Cancel
        </Button>
      </div>
    )

  const hasApp = Boolean(s.authenticatorSetUpAt)
  return (
    <div className="space-y-6" data-testid="account-two-step">
      <p className="text-sm text-muted-foreground">
        {!s.applies
          ? 'You sign in with your password only. Set up an authenticator app to be asked for a code as well.'
          : hasApp
            ? `You’re asked for a code from your authenticator app${s.emailCodes ? ', or by email,' : ''} when you sign in.`
            : s.emailCodes
              ? 'You’re asked for a code by email when you sign in. An authenticator app is quicker, and works when email doesn’t.'
              : 'You’re asked to set up an authenticator app the next time you sign in.'}
      </p>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Authenticator app</h3>
        {hasApp ? (
          <p className="text-sm text-muted-foreground">
            Set up on {formatOrganisationDateTime(s.authenticatorSetUpAt)}. Recovery codes left: {s.recoveryCodesLeft}.
            {s.recoveryCodesLeft <= 3 ? ' Create new ones soon.' : ''} Lost your phone and your codes? Ask another office user to
            reset it.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Not set up.</p>
        )}
        {asking ? (
          <form
            className="max-w-sm space-y-3 rounded-md border border-border p-4"
            onSubmit={e => {
              e.preventDefault()
              if (!prove.isPending && password) prove.mutate()
            }}
          >
            <PasswordFormUsername value={email} />
            <div className="space-y-1.5">
              <Label htmlFor="two-step-password">Current password</Label>
              <Input
                id="two-step-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </div>
            {hasApp ? (
              <div className="space-y-1.5">
                <Label htmlFor="two-step-current-code">Code from your current app, or a recovery code</Label>
                <Input
                  id="two-step-current-code"
                  autoComplete="one-time-code"
                  maxLength={20}
                  value={code}
                  onChange={e => setCode(e.target.value)}
                />
              </div>
            ) : null}
            {asking === 'recovery-codes' ? (
              <p className="text-xs text-muted-foreground">Your old recovery codes stop working.</p>
            ) : null}
            {prove.error ? (
              <p role="alert" className="text-sm text-destructive">
                {apiErrorMessage(prove.error)}
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={prove.isPending || !password || (hasApp && !code.trim())}>
                Continue
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  prove.reset()
                  close()
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant={hasApp ? 'outline' : 'default'} onClick={() => setAsking('set-up')}>
              {hasApp ? 'Change to another phone or app' : 'Set up an authenticator app'}
            </Button>
            {hasApp ? (
              <Button type="button" size="sm" variant="outline" onClick={() => setAsking('recovery-codes')}>
                New recovery codes
              </Button>
            ) : null}
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Devices that aren’t asked for a code</h3>
        {s.trustedDevices.length === 0 ? (
          <p className="text-sm text-muted-foreground">None.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {s.trustedDevices.map(d => (
              <li key={d.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span>
                  {d.name}
                  <span className="block text-xs text-muted-foreground">
                    Last used {formatOrganisationDateTime(d.lastUsedAt)}
                    {d.ipAddress ? ` · ${d.ipAddress}` : ''}
                  </span>
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={`Remove ${d.name}`}
                  disabled={forget.isPending}
                  onClick={() => forget.mutate(d.id)}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
