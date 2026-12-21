import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { BookOpen, ChevronDown } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import { useApplicablePolicies } from '@/features/policies/hooks/usePolicies'
import { useIncidentTypeSuggestions, type IncidentTypeSuggestion } from '@/features/policies/api/policy-library.api'
import { POLICY_PATHS } from '@/features/policies/policy-routes'
import type { ApplicablePoliciesParams } from '@/features/policies/types/policy.types'
import { cn } from '@/shared/lib/utils'

type Props = ApplicablePoliciesParams & {
  className?: string
  enabled?: boolean
  /** One-line bar that opens to the list, so the page content starts higher (1 Dec 2026). Off by default. */
  collapsible?: boolean
  /** On an incident: its type, so people who manage policies see what is missing for that type (I-3). */
  incidentType?: { key: string; label: string }
}

const SUGGESTION_NOTE: Record<IncidentTypeSuggestion['state'], string> = {
  NOT_ADOPTED: 'ready-made, not adopted yet',
  NOT_PUBLISHED: 'in your library, not published yet',
  NOT_LINKED: 'published, not linked to this type of incident',
}

/** "Nothing is linked to Death incidents yet", with the ready-made policies that would fill the gap. */
function IncidentTypeGap({ label, suggestions }: { label: string; suggestions: IncidentTypeSuggestion[] }) {
  return (
    <div className="space-y-1 text-xs text-muted-foreground" data-testid="policy-incident-type-gap">
      <p>No published policy is linked to “{label}” incidents yet. Policies written for them:</p>
      <ul className="space-y-0.5">
        {suggestions.map(s => (
          <li key={s.libraryId}>
            {s.policyId ? (
              <Link
                to={POLICY_PATHS.detail}
                params={{ policyId: s.policyId }}
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                {s.title}
              </Link>
            ) : (
              <Link
                to={POLICY_PATHS.readyMade}
                search={{ open: s.libraryId } as never}
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                {s.title}
              </Link>
            )}{' '}
            ({SUGGESTION_NOTE[s.state]})
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Policies and guidance linked to the page's area (and record). Nothing is shown while loading or
 * when nothing is linked, so it never takes space for nothing; people who manage policies get a
 * one-line prompt to link one instead.
 */
export function PolicyContextPanel({
  className,
  enabled = true,
  collapsible = false,
  incidentType,
  page: _page,
  limit: _limit,
  ...params
}: Props) {
  const can = useAuthStore(s => s.can)
  const canRead = can('policies.read')
  const canManage = can('policies.create') || can('policies.update')
  const query = useApplicablePolicies(params, enabled && canRead && Boolean(params.moduleType))
  const suggestionsQuery = useIncidentTypeSuggestions(incidentType?.key, enabled && canRead && canManage)
  const suggestions = suggestionsQuery.data ?? []
  const [open, setOpen] = React.useState(false)

  if (!canRead || !enabled || query.isLoading) return null

  const rows = query.data?.rows ?? []
  if (rows.length === 0 || query.isError) {
    if (!canManage) return null
    if (!query.isError && incidentType && suggestions.length > 0) {
      return (
        <div className={className}>
          <IncidentTypeGap label={incidentType.label} suggestions={suggestions} />
        </div>
      )
    }
    return (
      <p
        className={cn('flex flex-wrap items-center gap-2 text-xs text-muted-foreground', className)}
        data-testid="policy-context-panel-empty"
      >
        <BookOpen className="h-3.5 w-3.5" aria-hidden />
        {query.isError ? 'Policies could not be loaded.' : 'No policies are linked to this area yet.'}
        <Link to={POLICY_PATHS.library} className="font-medium text-primary underline-offset-2 hover:underline">
          {query.isError ? 'Open the policy library' : 'Link one from the policy library'}
        </Link>
      </p>
    )
  }

  const list = (
    <ul className="space-y-2">
        {rows.map(policy => (
          <li
            key={policy.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/80 px-3 py-2"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{policy.title}</p>
              <p className="text-xs text-muted-foreground">{policy.reference}</p>
            </div>
            <Link
              to={POLICY_PATHS.detail}
              params={{ policyId: policy.id }}
              className="shrink-0 text-sm font-medium text-teal-800 underline-offset-2 hover:underline dark:text-teal-200"
            >
              View Policy
            </Link>
          </li>
        ))}
    </ul>
  )

  if (collapsible) {
    return (
      <section
        className={cn('rounded-lg border border-border bg-card shadow-sm', className)}
        data-testid="policy-context-panel"
      >
        <button
          type="button"
          onClick={() => setOpen(v => !v)}
          aria-expanded={open}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-muted/40"
        >
          <BookOpen className="h-4 w-4 text-muted-foreground" aria-hidden />
          <span className="text-sm font-semibold">Policies & Guidance</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{rows.length}</span>
          <span className="ml-auto text-xs text-muted-foreground">{open ? 'Hide' : 'Show'}</span>
          <ChevronDown
            className={cn('h-4 w-4 text-muted-foreground transition-transform', open && 'rotate-180')}
            aria-hidden
          />
        </button>
        {open ? <div className="px-3 pb-3">{list}</div> : null}
      </section>
    )
  }

  return (
    <section
      className={cn('rounded-lg border border-border bg-card p-4 shadow-sm', className)}
      data-testid="policy-context-panel"
    >
      <div className="mb-3 flex items-center gap-2">
        <BookOpen className="h-4 w-4 text-muted-foreground" aria-hidden />
        <h2 className="text-sm font-semibold">Policies & Guidance</h2>
      </div>
      {list}
      {incidentType && suggestions.length > 0 ? (
        <div className="mt-3">
          <IncidentTypeGap label={incidentType.label} suggestions={suggestions} />
        </div>
      ) : null}
    </section>
  )
}
