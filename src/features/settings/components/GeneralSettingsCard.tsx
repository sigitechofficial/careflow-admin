import type { ComponentProps, ReactNode } from 'react'
import { Info } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip'
import { NoYesToggle } from '@/shared/ui/no-yes-toggle'
import { cn } from '@/shared/lib/utils'
import { useGeneralSettings } from '@/features/settings/hooks/useGeneralSettings'

/** YES/NO toggle styled like legacy Care settings (brand primary green = Yes). */
export function SettingsNoYesToggle(props: ComponentProps<typeof NoYesToggle>) {
  return <NoYesToggle activeTone="primary" {...props} />
}

export function SettingsHint({ text }: { text: string }) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
            aria-label="More information"
          >
            <Info className="h-3 w-3" />
          </button>
        </TooltipTrigger>
        {/* Line breaks in the text show as new lines (longer hints are written in short lines). */}
        <TooltipContent side="top" className="max-w-sm whitespace-pre-line text-xs leading-relaxed">
          {text}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

/** SET-2: what the office sees beside a setting the system doesn't act on yet. */
export const COMING_SOON_LABEL = 'Coming soon'
export const COMING_SOON_HELP =
  'Saved, but not used yet. The control is switched off so nobody relies on it; the saved value is kept.'

type FieldList = string | readonly string[]

/**
 * True when any of these settings columns is marked COMING_SOON by the API (GET /settings/general fieldStatus).
 * Without a status from the API, everything counts as live.
 */
export function useSettingComingSoon(fields: FieldList): boolean {
  const { data } = useGeneralSettings()
  if (!data?.fieldStatus) return false
  const list = typeof fields === 'string' ? [fields] : fields
  return list.some(f => data.fieldStatus?.[f] === 'COMING_SOON')
}

/**
 * Renders `view` with the Coming soon state of `field`. Rows and cards without a field never read the settings
 * (they also appear on screens outside General settings).
 */
function WithComingSoon({ field, view }: { field?: FieldList; view: (comingSoon: boolean) => ReactNode }) {
  return field ? <FieldStatus field={field} view={view} /> : <>{view(false)}</>
}

function FieldStatus({ field, view }: { field: FieldList; view: (comingSoon: boolean) => ReactNode }) {
  return <>{view(useSettingComingSoon(field))}</>
}

export function ComingSoonBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800',
        className,
      )}
      title={COMING_SOON_HELP}
      data-coming-soon
    >
      {COMING_SOON_LABEL}
    </span>
  )
}

/** Controls for a setting that isn't used yet: shown, but switched off. */
function ComingSoonControls({ off, children }: { off: boolean; children: ReactNode }) {
  if (!off) return <>{children}</>
  return (
    <fieldset disabled aria-disabled className="m-0 min-w-0 border-0 p-0 opacity-60">
      {children}
    </fieldset>
  )
}

/**
 * A block of settings that has no single row (a list, a table): when any of its columns is Coming soon, it shows
 * the badge and its controls are switched off.
 */
export function ComingSoonSection({ fields, children }: { fields: FieldList; children: ReactNode }) {
  const off = useSettingComingSoon(fields)
  if (!off) return <>{children}</>
  return (
    <div className="space-y-2" data-setting-row>
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <ComingSoonBadge />
        <span>{COMING_SOON_HELP}</span>
      </p>
      <ComingSoonControls off>{children}</ComingSoonControls>
    </div>
  )
}

export function GeneralSettingsCard({
  title,
  children,
  field,
}: {
  title: string
  children: ReactNode
  /** The settings column(s) the whole card edits; when any is Coming soon, the card's controls are switched off. */
  field?: FieldList
}) {
  return (
    <WithComingSoon
      field={field}
      view={comingSoon => (
        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-primary">
            <span>{title}</span>
            {comingSoon ? <ComingSoonBadge /> : null}
          </h3>
          {comingSoon ? <p className="mt-1 text-xs text-muted-foreground">{COMING_SOON_HELP}</p> : null}
          <div className="mt-4 space-y-4">
            {comingSoon ? (
              <ComingSoonControls off>
                <div className="space-y-4">{children}</div>
              </ComingSoonControls>
            ) : (
              children
            )}
          </div>
        </section>
      )}
    />
  )
}

export function SettingsRow({
  label,
  hint,
  children,
  helperText,
  field,
}: {
  label: ReactNode
  hint?: string
  children: ReactNode
  helperText?: string
  /** The settings column(s) this row edits; a Coming soon column shows the badge and switches the control off. */
  field?: FieldList
}) {
  return (
    <WithComingSoon
      field={field}
      view={comingSoon => (
        <div className="space-y-1 rounded-md" data-setting-row>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex min-w-0 flex-1 items-center gap-2 text-sm text-foreground">
              <span>{label}</span>
              {hint ? <SettingsHint text={hint} /> : null}
              {comingSoon ? <ComingSoonBadge /> : null}
            </span>
            <div className="shrink-0">
              <ComingSoonControls off={comingSoon}>{children}</ComingSoonControls>
            </div>
          </div>
          {helperText ? <p className="text-xs text-muted-foreground">{helperText}</p> : null}
          {comingSoon ? <p className="text-xs text-muted-foreground">{COMING_SOON_HELP}</p> : null}
        </div>
      )}
    />
  )
}

/** SET-2: a setting that is decided somewhere else now: what decides it, and a link there. */
export function SettingsMovedNote({
  title,
  children,
  tab,
  linkLabel,
}: {
  title: string
  children: ReactNode
  /** General settings tab that holds it. */
  tab?: 'care-policies'
  linkLabel?: string
}) {
  return (
    <div className="space-y-1 text-sm">
      <p className="font-medium text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground">
        {children}{' '}
        {tab ? (
          <Link to="/settings/general" search={{ tab }} className="font-medium text-primary underline">
            {linkLabel}
          </Link>
        ) : null}
      </p>
    </div>
  )
}
