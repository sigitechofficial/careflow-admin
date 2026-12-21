import * as React from 'react'
import type { SignInStep, SignInTokens, TwoStepMethod } from '@/features/auth/api'
import {
  beginSetUpAtSignIn,
  confirmSetUpAtSignIn,
  emailSignInCode,
  verifySignInCode,
  type AuthenticatorSetUp,
  type SecondStepResult,
} from '@/features/auth/api/two-step.api'
import { rememberDevice } from '@/features/auth/remembered-device'
import { AuthenticatorSetUpSteps, RecoveryCodes } from '@/features/auth/components/AuthenticatorSetUpSteps'
import { ApiError } from '@/shared/api/api-client'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/form-field'

const CHOOSE: Record<TwoStepMethod, string> = {
  TOTP: 'Use my authenticator app',
  EMAIL: 'Email me a code',
  RECOVERY: 'Use a recovery code',
}

/** SEC-1: after a right password, the second step: a code, or setting up an authenticator app first. */
export function TwoStepSignIn({
  step,
  email,
  onSignedIn,
  onStartAgain,
}: {
  step: SignInStep
  email: string
  onSignedIn: (tokens: SignInTokens) => Promise<void>
  /** Back to the password, with the reason when the server ended this sign-in (timed out, locked). */
  onStartAgain: (why?: string) => void
}) {
  const [method, setMethod] = React.useState<TwoStepMethod>(step.methods[0] ?? 'TOTP')
  const [code, setCode] = React.useState('')
  const [remember, setRemember] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [sentTo, setSentTo] = React.useState<string | null>(null)
  const [setUp, setSetUp] = React.useState<AuthenticatorSetUp | null>(null)
  const [enrolled, setEnrolled] = React.useState<SecondStepResult | null>(null)
  const started = React.useRef(false)
  const inputId = React.useId()

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await work()
    } catch (e) {
      const ended =
        e instanceof ApiError &&
        (e.status === 423 || (e.body as { code?: string } | undefined)?.code === 'SIGN_IN_STEP_EXPIRED')
      if (ended) onStartAgain(e.message)
      else setError(e instanceof Error ? e.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const sendEmail = () =>
    run(async () => {
      setSentTo((await emailSignInCode(step.challengeId)).sentTo)
    })

  // Nothing to choose: go straight to the emailed code, or to setting up the app.
  React.useEffect(() => {
    if (started.current) return
    started.current = true
    if (step.step === 'SECOND_FACTOR_ENROL') void run(async () => setSetUp(await beginSetUpAtSignIn(step.challengeId)))
    else if (step.methods[0] === 'EMAIL') void sendEmail()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for this sign-in
  }, [])

  const keepDevice = (r: SecondStepResult) => {
    if (r.trustedDevice) rememberDevice(email, r.trustedDevice)
  }

  const choose = (m: TwoStepMethod) => {
    setMethod(m)
    setCode('')
    setError(null)
    if (m === 'EMAIL' && !sentTo) void sendEmail()
  }

  const rememberBox =
    step.trustedDeviceDays > 0 ? (
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-input"
          checked={remember}
          onChange={e => setRemember(e.target.checked)}
        />
        Don’t ask for a code on this device for {step.trustedDeviceDays} {step.trustedDeviceDays === 1 ? 'day' : 'days'}
      </label>
    ) : null

  const back = (
    <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => onStartAgain()}>
      Back to sign in
    </Button>
  )

  if (enrolled?.recoveryCodes) {
    return (
      <>
        <h1 className="text-lg font-semibold text-foreground">Your recovery codes</h1>
        <div className="mt-4">
          <RecoveryCodes codes={enrolled.recoveryCodes} doneLabel="Continue to CareFlow" onDone={() => void run(() => onSignedIn(enrolled))} />
          {error ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      </>
    )
  }

  if (step.step === 'SECOND_FACTOR_ENROL') {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-lg font-semibold text-foreground">Set up two-step sign-in</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your organisation asks for a code from an authenticator app as well as your password.
          </p>
        </div>
        {setUp ? (
          <AuthenticatorSetUpSteps
            setUp={setUp}
            busy={busy}
            error={error}
            onConfirm={c =>
              void run(async () => {
                const r = await confirmSetUpAtSignIn({ challengeId: step.challengeId, code: c, rememberDevice: remember })
                keepDevice(r)
                setEnrolled(r)
              })
            }
          >
            {rememberBox}
          </AuthenticatorSetUpSteps>
        ) : (
          <p role={error ? 'alert' : 'status'} className={error ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
            {error ?? 'Getting your set-up code…'}
          </p>
        )}
        {back}
      </div>
    )
  }

  return (
    <div className="space-y-4" data-testid="two-step-sign-in">
      <div>
        <h1 className="text-lg font-semibold text-foreground">Enter your sign-in code</h1>
        <p className="mt-1 text-sm text-muted-foreground" role="status">
          {method === 'TOTP'
            ? 'Open your authenticator app and enter the 6-digit code for CareFlow.'
            : method === 'RECOVERY'
              ? 'Enter one of the recovery codes you saved. Each one works once.'
              : sentTo
                ? `We’ve emailed a 6-digit code to ${sentTo}. Check your junk folder if you can’t see it.`
                : `We’ll email a 6-digit code to ${step.emailHint ?? 'you'}.`}
        </p>
      </div>
      <form
        className="space-y-4"
        onSubmit={e => {
          e.preventDefault()
          if (busy || !code.trim()) return
          void run(async () => {
            const r = await verifySignInCode({
              challengeId: step.challengeId,
              method,
              code: code.trim(),
              rememberDevice: remember,
            })
            keepDevice(r)
            await onSignedIn(r)
          })
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor={inputId}>{method === 'RECOVERY' ? 'Recovery code' : 'Code'}</Label>
          <Input
            key={method}
            id={inputId}
            autoFocus
            inputMode={method === 'RECOVERY' ? 'text' : 'numeric'}
            autoComplete="one-time-code"
            maxLength={method === 'RECOVERY' ? 20 : 7}
            value={code}
            onChange={e => setCode(e.target.value)}
            data-testid="two-step-code"
          />
        </div>
        {rememberBox}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="w-full" disabled={busy || !code.trim()}>
          {busy ? 'Please wait…' : 'Sign in'}
        </Button>
      </form>
      <div className="space-y-1">
        {method === 'EMAIL' ? (
          <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => void sendEmail()}>
            {sentTo ? 'Email a new code' : 'Email me a code'}
          </Button>
        ) : null}
        {step.methods
          .filter(m => m !== method)
          .map(m => (
            <Button key={m} type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => choose(m)}>
              {CHOOSE[m]}
            </Button>
          ))}
        {back}
      </div>
      <p className="text-center text-xs text-muted-foreground">
        Lost your phone and can’t sign in? Ask another office user to reset your two-step sign-in.
      </p>
    </div>
  )
}
