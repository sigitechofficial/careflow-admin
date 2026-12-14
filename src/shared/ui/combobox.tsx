import * as React from "react"
import { Check, ChevronsUpDown, Loader2 } from "lucide-react"
import * as PopoverPrimitive from "@radix-ui/react-popover"
import { cn } from "@/shared/lib/utils"

export interface ComboboxOption {
  value: string
  label: string
  description?: string
  icon?: React.ReactNode
  disabled?: boolean
}

interface ComboboxProps {
  options: ComboboxOption[]
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  disabled?: boolean
  loading?: boolean
  onSearchChange?: (search: string) => void
  className?: string
  id?: string
  error?: boolean
  'aria-label'?: string
  'data-testid'?: string
  /** Shown before the selected value in the box, e.g. "Role:" (filter bars). */
  prefix?: React.ReactNode
  /** Extra classes for the open list, e.g. a minimum width wider than a small trigger. */
  contentClassName?: string
  /** When false, clicking the selected option again does not clear the value */
  allowDeselect?: boolean
}

export function Combobox({
  options,
  value,
  onChange,
  placeholder = "Select...",
  searchPlaceholder = "Search...",
  emptyText = "No results found.",
  disabled,
  loading,
  onSearchChange,
  className,
  id,
  error,
  'aria-label': ariaLabel,
  'data-testid': dataTestId,
  allowDeselect = true,
  prefix,
  contentClassName,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")

  const filtered = options.filter((o) => {
    const q = search.toLowerCase()
    return (
      o.label.toLowerCase().includes(q) ||
      o.value.toLowerCase().includes(q) ||
      o.description?.toLowerCase().includes(q)
    )
  })

  // Server-searched option lists may not contain the current value (filtered or paged out), so keep
  // the last matching option to avoid the trigger looking empty while a value is still set.
  const lastSelectedRef = React.useRef<ComboboxOption | undefined>(undefined)
  const matched = value ? options.find((o) => o.value === value) : undefined
  if (matched) lastSelectedRef.current = matched
  const selected =
    matched ?? (value && lastSelectedRef.current?.value === value ? lastSelectedRef.current : undefined)

  const handleSearch = (v: string) => {
    setSearch(v)
    onSearchChange?.(v)
  }

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (!next) {
      // Reset on every close (select, Escape, outside click) so the parent's search filter doesn't linger.
      setSearch('')
      onSearchChange?.('')
    }
  }

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange} modal={false}>
      <PopoverPrimitive.Trigger asChild>
        <button
          id={id}
          type="button"
          data-testid={dataTestId}
          aria-label={ariaLabel}
          disabled={disabled}
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          className={cn(
            'flex h-9 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm transition-colors',
            'ring-offset-background placeholder:text-muted-foreground',
            'hover:bg-accent/40 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-0',
            'data-[state=open]:border-ring data-[state=open]:ring-2 data-[state=open]:ring-ring data-[state=open]:ring-offset-0',
            'disabled:cursor-not-allowed disabled:opacity-50',
            !selected && 'text-muted-foreground',
            error && 'border-destructive focus:ring-destructive/30',
            className
          )}
        >
          <span className="flex items-center gap-2 truncate">
            {prefix ? <span className="shrink-0 text-muted-foreground">{prefix}</span> : null}
            {selected?.icon && <span className="shrink-0">{selected.icon}</span>}
            {selected ? selected.label : placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          className={cn(
            // Above dialog (z-50); dialog RemoveScroll blocks wheel unless we stopPropagation below.
            'z-[100] w-[var(--radix-popover-trigger-width)] rounded-lg border border-border bg-popover shadow-lg',
            'data-[state=open]:animate-in data-[state=closed]:animate-out',
            'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
            'data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
            contentClassName,
          )}
          align="start"
          sideOffset={4}
          collisionPadding={8}
          onOpenAutoFocus={(e) => {
            // Keep focus on search input without fighting the dialog focus trap.
            e.preventDefault()
            const input = (e.currentTarget as HTMLElement | null)?.querySelector('input')
            input?.focus({ preventScroll: true })
          }}
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
        >
          <div className="border-b border-border p-2">
            <div className="relative">
              <input
                autoFocus
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className={cn(
                  'flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm',
                  'placeholder:text-muted-foreground',
                  'outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0',
                  loading && 'pr-9',
                )}
              />
              {loading ? (
                <Loader2 className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
              ) : null}
            </div>
          </div>

          <div
            className="max-h-60 overflow-y-auto overscroll-contain p-1"
            role="listbox"
            onWheel={(e) => e.stopPropagation()}
          >
            {filtered.length === 0 ? (
              <div className="py-4 text-center text-sm text-muted-foreground">{emptyText}</div>
            ) : (
              filtered.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={opt.value === value}
                  disabled={opt.disabled}
                  onClick={() => {
                    if (allowDeselect && opt.value === value) {
                      onChange?.('')
                    } else {
                      onChange?.(opt.value)
                    }
                    handleOpenChange(false)
                  }}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors',
                    'hover:bg-accent hover:text-accent-foreground',
                    'disabled:cursor-not-allowed disabled:opacity-50',
                    opt.value === value && 'bg-accent/50',
                  )}
                >
                  {opt.icon && <span className="shrink-0 text-muted-foreground">{opt.icon}</span>}
                  <span className="flex min-w-0 flex-1 flex-col items-start text-left">
                    <span>{opt.label}</span>
                    {opt.description && (
                      <span className="text-xs text-muted-foreground">{opt.description}</span>
                    )}
                  </span>
                  <Check
                    className={cn(
                      'h-4 w-4 shrink-0 text-primary',
                      opt.value === value ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                </button>
              ))
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}
