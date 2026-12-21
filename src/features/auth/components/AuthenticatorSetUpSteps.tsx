import * as React from 'react'
import { Copy } from 'lucide-react'
import type { AuthenticatorSetUp } from '@/features/auth/api/two-step.api'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/form-field'

/** The QR code is drawn here in the browser; the library is only loaded when it is needed. */
function SetUpQr({ url }: { url: string }) {
  const [svg, setSvg] = React.useState<string | null>(null)
  React.useEffect(() => {
    let live = true
    import('qrcode')
      .then(m => m.default.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 2 }))
      .then(s => {
        if (live) setSvg(s)
      })
      .catch(() => undefined) // The key below still works.
    return () => {
      live = false
    }
  }, [url])
  return (
    <div
      role="img"
      aria-label="QR code for your authenticator app"
      data-testid="two-step-qr"
      className="mx-auto h-44 w-44 rounded-md border border-border bg-white [&>svg]:h-full [&>svg]:w-full"
      // Paths only, drawn by the qrcode library from our own text.
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  )
}

/** Scan, then prove it works with a code. */
export function AuthenticatorSetUpSteps({
  setUp,
  onConfirm,
  busy,
  error,
  children,
}: {
  setUp: AuthenticatorSetUp
  onConfirm: (code: string) => void
  busy: boolean
  error: string | null
  /** Extra choices above the button. */
  children?: React.ReactNode
}) {
  const [code, setCode] = React.useState('')
  const id = React.useId()
  return (
    <form
      className="space-y-4"
      data-testid="two-step-set-up"
      onSubmit={e => {
        e.preventDefault()
        if (!busy && code.trim()) onConfirm(code.trim())
      }}
    >
      <p className="text-sm text-muted-foreground">
        1. Open an authenticator app on your phone, such as Microsoft Authenticator or Google Authenticator, and scan this code.
      </p>
      <SetUpQr url={setUp.otpauthUrl} />
      <p className="text-center text-xs text-muted-foreground">
        Can’t scan it? Type this key into the app:
        <span className="mt-1 block break-all font-mono text-foreground" data-testid="two-step-key">
          {setUp.setUpKey.match(/.{1,4}/g)?.join(' ')}
        </span>
      </p>
      <div className="space-y-1.5">
        <Label htmlFor={id}>2. Enter the 6-digit code the app shows</Label>
        <Input
          id={id}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          value={code}
          onChange={e => setCode(e.target.value)}
        />
      </div>
      {children}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="w-full" disabled={busy || !code.trim()}>
        {busy ? 'Checking…' : 'Confirm'}
      </Button>
    </form>
  )
}

/** Shown once: the person confirms they saved them before going on. */
export function RecoveryCodes({ codes, onDone, doneLabel }: { codes: string[]; onDone: () => void; doneLabel: string }) {
  const [saved, setSaved] = React.useState(false)
  const [copied, setCopied] = React.useState<'yes' | 'failed' | null>(null)
  return (
    <div className="space-y-4" data-testid="two-step-recovery-codes">
      <p className="text-sm text-muted-foreground">
        Save these recovery codes somewhere safe, not on your phone. If you lose your phone, each one signs you in once. They
        won’t be shown again.
      </p>
      <ul className="grid grid-cols-2 gap-2 rounded-md border border-border bg-muted/40 p-3 font-mono text-sm">
        {codes.map(c => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        size="sm"
        leftIcon={<Copy className="h-3.5 w-3.5" />}
        onClick={() => {
          navigator.clipboard.writeText(codes.join('\n')).then(
            () => setCopied('yes'),
            () => setCopied('failed'),
          )
        }}
      >
        {copied === 'yes' ? 'Copied' : 'Copy the codes'}
      </Button>
      {copied === 'failed' ? (
        <p role="alert" className="text-xs text-destructive">
          They couldn’t be copied. Write them down or select and copy them.
        </p>
      ) : null}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4 rounded border-input" checked={saved} onChange={e => setSaved(e.target.checked)} />
        I have saved my recovery codes
      </label>
      <Button type="button" className="w-full" disabled={!saved} onClick={onDone}>
        {doneLabel}
      </Button>
    </div>
  )
}
