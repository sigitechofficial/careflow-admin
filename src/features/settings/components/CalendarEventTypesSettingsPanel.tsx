import * as React from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import {
  useAllCalendarEventTypes,
  useCalendarEventTypeMutations,
} from '@/features/service-users/calendar/hooks/useCalendarEventTypesAdmin'
import type { CalendarEventTypeRow } from '@/features/service-users/calendar/types/service-user-calendar.types'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Checkbox } from '@/shared/ui/toggle-controls'
import { extractApiErrorMessage } from '@/shared/lib/toast'
import { cn } from '@/shared/lib/utils'

const DEFAULT_COLOUR = '#0D9488'

/** A unique code for a new type, from its name (the office never types codes). */
export function codeForTypeName(name: string, taken: readonly string[]): string {
  const base =
    name
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 90) || 'TYPE'
  const used = new Set(taken.map(c => c.toUpperCase()))
  if (!used.has(base)) return base
  let n = 2
  while (used.has(`${base}_${n}`)) n += 1
  return `${base}_${n}`
}

function saveError(e: unknown, fallback: string): string {
  const m = extractApiErrorMessage(e, fallback)
  if (/already exists/i.test(m)) return 'There is already a type with this name.'
  return m
}

function ShowToCarersTick({
  id,
  checked,
  disabled,
  onChange,
}: {
  id: string
  checked: boolean
  disabled?: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(c: boolean | 'indeterminate') => onChange(c === true)}
      />
      <label htmlFor={id} className="text-sm">
        Show to carers
      </label>
    </span>
  )
}

/**
 * Settings › Calendar event types (SU events A-E3): the types offered when adding an event to a person's
 * calendar, their colour, order, and whether carers see events of the type in the Care app.
 */
export function CalendarEventTypesSettingsPanel() {
  const canRead = useAuthStore(s => s.can('service_users.calendar_event_types.read'))
  const canCreate = useAuthStore(s => s.can('service_users.calendar_event_types.create'))
  const canUpdate = useAuthStore(s => s.can('service_users.calendar_event_types.update'))
  const listQuery = useAllCalendarEventTypes()
  const { create, update } = useCalendarEventTypeMutations()
  const rows = React.useMemo(
    () => [...(listQuery.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [listQuery.data],
  )
  const saving = create.isPending || update.isPending

  const [name, setName] = React.useState('')
  const [colour, setColour] = React.useState(DEFAULT_COLOUR)
  const [showToCarers, setShowToCarers] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [editName, setEditName] = React.useState('')
  const [editColour, setEditColour] = React.useState(DEFAULT_COLOUR)
  const [editShow, setEditShow] = React.useState(false)
  const [actionError, setActionError] = React.useState<string | null>(null)

  if (!canRead) {
    return <p className="text-sm text-muted-foreground">You don’t have access to calendar event types.</p>
  }

  const onAdd = async () => {
    const n = name.trim()
    if (!n || !canCreate) return
    setActionError(null)
    try {
      await create.mutateAsync({
        name: n,
        code: codeForTypeName(n, rows.map(r => r.code)),
        color: colour,
        showToCarers,
        sortOrder: (rows.at(-1)?.sortOrder ?? 0) + 10,
      })
      setName('')
      setColour(DEFAULT_COLOUR)
      setShowToCarers(false)
    } catch (e) {
      setActionError(saveError(e, 'The type could not be added. Please try again.'))
    }
  }

  const startEdit = (row: CalendarEventTypeRow) => {
    setEditingId(row.id)
    setEditName(row.name)
    setEditColour(row.color || DEFAULT_COLOUR)
    setEditShow(row.showToCarers)
  }

  const patch = async (id: string, payload: Parameters<typeof update.mutateAsync>[0]['payload']) => {
    setActionError(null)
    try {
      await update.mutateAsync({ id, payload })
      return true
    } catch (e) {
      setActionError(saveError(e, 'The change could not be saved. Please try again.'))
      return false
    }
  }

  const onSaveEdit = async () => {
    if (!editingId || !editName.trim()) return
    if (await patch(editingId, { name: editName.trim(), color: editColour, showToCarers: editShow })) {
      setEditingId(null)
    }
  }

  /** Swap places with the neighbour (the order the type list is offered in). */
  const move = async (index: number, delta: -1 | 1) => {
    const a = rows[index]
    const b = rows[index + delta]
    if (!a || !b) return
    const aOrder = a.sortOrder === b.sortOrder ? b.sortOrder + delta : b.sortOrder
    if (await patch(a.id, { sortOrder: aOrder })) await patch(b.id, { sortOrder: a.sortOrder })
  }

  return (
    <div className="space-y-4" data-testid="calendar-event-types-panel">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Calendar event types</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The types offered when adding an event to a person’s calendar (for example a GP appointment or a
          family visit). Tick <strong>Show to carers</strong> for types carers should see in the Care app,
          on visits that day and under “Coming up”. Each event can still be shown or hidden on its own.
          A switched-off type is no longer offered for new events; events that already use it keep it.
        </p>
      </div>

      {actionError || listQuery.error ? (
        <p className="text-sm text-destructive" role="alert">
          {actionError ?? 'Calendar event types could not be loaded.'}
        </p>
      ) : null}

      {canCreate ? (
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1 space-y-1">
            <label htmlFor="cet-new-name" className="text-xs text-muted-foreground">
              Name
            </label>
            <Input
              id="cet-new-name"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Dentist appointment"
              maxLength={100}
              disabled={saving}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="cet-new-colour" className="text-xs text-muted-foreground">
              Colour
            </label>
            <input
              id="cet-new-colour"
              type="color"
              value={colour}
              onChange={e => setColour(e.target.value)}
              disabled={saving}
              className="block h-9 w-12 cursor-pointer rounded-md border border-input bg-background p-1"
            />
          </div>
          <div className="pb-2">
            <ShowToCarersTick id="cet-new-show" checked={showToCarers} disabled={saving} onChange={setShowToCarers} />
          </div>
          <Button type="button" size="sm" disabled={saving || !name.trim()} onClick={() => void onAdd()}>
            <Plus className="mr-1 h-4 w-4" />
            Add type
          </Button>
        </div>
      ) : null}

      {listQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left">
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Carers</th>
                <th className="px-3 py-2 font-medium">In use</th>
                {canUpdate ? <th className="w-48 px-3 py-2 font-medium">Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={canUpdate ? 4 : 3} className="px-3 py-8 text-center text-muted-foreground">
                    No calendar event types yet.
                  </td>
                </tr>
              ) : (
                rows.map((row, i) =>
                  editingId === row.id ? (
                    <tr key={row.id} className="border-b border-border last:border-0">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            aria-label="Colour"
                            value={editColour}
                            onChange={e => setEditColour(e.target.value)}
                            className="h-8 w-10 cursor-pointer rounded-md border border-input bg-background p-1"
                          />
                          <Input
                            aria-label="Name"
                            value={editName}
                            onChange={e => setEditName(e.target.value)}
                            maxLength={100}
                            className="h-8"
                            autoFocus
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <ShowToCarersTick id={`cet-edit-${row.id}`} checked={editShow} onChange={setEditShow} />
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">{row.isActive ? 'On' : 'Switched off'}</td>
                      <td className="px-3 py-2">
                        <div className="flex gap-1">
                          <Button type="button" size="sm" variant="outline" disabled={saving || !editName.trim()} onClick={() => void onSaveEdit()}>
                            Save
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                            Cancel
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <tr
                      key={row.id}
                      className={cn('border-b border-border last:border-0', !row.isActive && 'text-muted-foreground')}
                      data-testid={`calendar-event-type-${row.code}`}
                    >
                      <td className="px-3 py-2">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full border border-border"
                            style={{ backgroundColor: row.color ?? undefined }}
                            aria-hidden
                          />
                          {row.name}
                        </span>
                      </td>
                      <td className="px-3 py-2">{row.showToCarers ? 'Shown to carers' : 'Hidden from carers'}</td>
                      <td className="px-3 py-2">{row.isActive ? 'On' : 'Switched off'}</td>
                      {canUpdate ? (
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              title="Move up"
                              aria-label={`Move ${row.name} up`}
                              disabled={saving || i === 0}
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
                              onClick={() => void move(i, -1)}
                            >
                              <ArrowUp className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="Move down"
                              aria-label={`Move ${row.name} down`}
                              disabled={saving || i === rows.length - 1}
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
                              onClick={() => void move(i, 1)}
                            >
                              <ArrowDown className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="Edit"
                              aria-label={`Edit ${row.name}`}
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                              onClick={() => startEdit(row)}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={saving}
                              onClick={() => void patch(row.id, { isActive: !row.isActive })}
                            >
                              {row.isActive ? 'Switch off' : 'Switch on'}
                            </Button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ),
                )
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
