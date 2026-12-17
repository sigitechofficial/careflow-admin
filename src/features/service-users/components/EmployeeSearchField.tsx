import * as React from 'react'
import type { EmployeeListRow } from '@/features/employees/types'
import { useEmployees } from '@/features/employees/hooks/useEmployees'
import { CarerSuspendedTag } from '@/features/employees/components/CarerSuspendedTag'
import { Input } from '@/shared/ui/input'

const MIN_CHARS = 2

function employeeName(r: EmployeeListRow): string {
  return r.fullName ?? ([r.firstName, r.lastName].filter(Boolean).join(' ') || r.id)
}

/** Job title, staff number and branch: tells people with the same name apart. */
function employeeHint(r: EmployeeListRow): string {
  return [r.jobTitle?.name, r.employeeNumber, r.location?.name].filter(Boolean).join(' · ')
}

/**
 * Search for one employee (key worker, named nurse). Matches show while typing, also when someone is already
 * selected: picking replaces them. Only "Clear" removes the selection; emptying the box never does.
 */
export function EmployeeSearchField({
  label,
  labelNode,
  selectedId,
  selectedLabel,
  onChange,
}: {
  /** Name of the field for screen readers. */
  label: string
  labelNode: React.ReactNode
  selectedId: string
  selectedLabel: string
  /** The chosen employee; empty id and name when cleared. */
  onChange: (id: string, name: string) => void
}) {
  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const term = search.trim()

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebounced(term), 300)
    return () => window.clearTimeout(t)
  }, [term])

  const query = useEmployees({ search: debounced, limit: 15 }, debounced.length >= MIN_CHARS)
  const open = term.length >= MIN_CHARS
  // Never show the matches of an earlier search under the text typed now.
  const waiting = open && (debounced !== term || query.isPlaceholderData || query.isLoading)
  const hits = open && !waiting ? (query.data?.rows ?? []) : []

  return (
    <div className="space-y-2">
      {labelNode}
      <Input
        aria-label={label}
        placeholder={selectedId ? 'Type 2+ characters to choose someone else…' : 'Type 2+ characters to search…'}
        autoComplete="off"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => {
          // Enter in the search box must not save the whole form.
          if (e.key === 'Enter') e.preventDefault()
          if (e.key === 'Escape') setSearch('')
        }}
      />
      {waiting ? (
        <p className="text-xs text-muted-foreground" role="status">Searching…</p>
      ) : open && query.isError ? (
        <p className="text-xs text-destructive" role="alert">The search didn’t work. Try again.</p>
      ) : open && hits.length === 0 ? (
        <p className="text-xs text-muted-foreground" role="status">No employees match “{term}”.</p>
      ) : null}
      {hits.length > 0 ? (
        <ul className="max-h-48 overflow-auto rounded border bg-popover text-sm" aria-label={`${label}: matches`}>
          {hits.map((r) => {
            const hint = employeeHint(r)
            return (
              <li key={r.id}>
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left hover:bg-muted focus-visible:bg-muted"
                  onClick={() => {
                    onChange(r.id, employeeName(r))
                    setSearch('')
                  }}
                >
                  {employeeName(r)}
                  <CarerSuspendedTag employeeId={r.id} className="ml-1.5 align-middle" />
                  {hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
      {selectedId ? (
        <p className="text-xs text-muted-foreground">
          Selected: <span className="font-medium text-foreground">{selectedLabel || selectedId}</span>{' '}
          <CarerSuspendedTag employeeId={selectedId} className="mr-1.5 align-middle" />
          <button
            type="button"
            className="text-primary underline"
            onClick={() => {
              onChange('', '')
              setSearch('')
            }}
          >
            Clear
          </button>
        </p>
      ) : null}
    </div>
  )
}
