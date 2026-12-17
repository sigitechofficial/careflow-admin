import { Eye } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

/** A-E4: the event is shown to carers in the Care app (its type's setting, or the event's own choice). */
export function CarersSeeThisMarker({ iconOnly, className }: { iconOnly?: boolean; className?: string }) {
  if (iconOnly) {
    return (
      <span title="Carers see this" data-testid="carers-see-this" className={cn('mr-0.5 inline-flex align-[-1px]', className)}>
        <Eye className="h-2.5 w-2.5" aria-hidden />
        <span className="sr-only">Carers see this</span>
      </span>
    )
  }
  return (
    <span
      data-testid="carers-see-this"
      title="Shown to carers in the Care app on visits"
      className={cn(
        'inline-flex items-center gap-1 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-medium text-teal-800 dark:bg-teal-950 dark:text-teal-200',
        className,
      )}
    >
      <Eye className="h-3 w-3 shrink-0" aria-hidden />
      Carers see this
    </span>
  )
}
