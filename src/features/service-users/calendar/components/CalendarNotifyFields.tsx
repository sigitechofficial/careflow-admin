import { Link } from '@tanstack/react-router'
import { useAuthStore } from '@/features/auth/store'
import { Checkbox } from '@/shared/ui/toggle-controls'
import type { CalendarNotifyOptions, CalendarNotifyStaff } from '../types/service-user-calendar.types'

type NotifyValues = { notifyKeyWorker: boolean; notifyNamedNurse: boolean; notifyManager: boolean }
/** `addField`: the Personal Details box to open when nobody is set yet. */
type Reach = { text: string; nobody: boolean; addField?: string }

const PERSONAL_DETAILS_FIELD = {
  'key worker': 'Key Worker (search employees)',
  'named nurse': 'Named Nurse (search employees)',
} as const

function staffReach(who: CalendarNotifyStaff | null, role: 'key worker' | 'named nurse', careAppNotices: boolean): Reach {
  if (!who) return { text: `No ${role} is set for this person.`, nobody: true, addField: PERSONAL_DETAILS_FIELD[role] }
  if (who.isYou) return { text: `${who.name} (you): you get the reminder, but not a notice about your own event.`, nobody: false }
  if (who.careApp && who.website) return { text: `${who.name}: Care app and website`, nobody: false }
  if (who.careApp) return { text: `${who.name}: Care app`, nobody: false }
  if (who.website) return { text: `${who.name}: website only`, nobody: false }
  return {
    text: careAppNotices
      ? `${who.name} can’t be told: no Care app or website sign-in.`
      : `${who.name} can’t be told: no website sign-in, and Care app notices are off in Care policies.`,
    nobody: true,
  }
}

function managerReach(managers: CalendarNotifyOptions['managers']): Reach {
  const others = managers.filter(m => !m.isYou).map(m => m.name)
  if (managers.length === 0) return { text: 'No manager covers this person’s branch.', nobody: true }
  if (others.length === 0) return { text: 'Only you: you get the reminder, but not a notice about your own event.', nobody: false }
  const shown = others.slice(0, 3).join(', ')
  const more = others.length - 3
  return { text: `${shown}${more > 0 ? ` and ${more} more` : ''}: website`, nobody: false }
}

/** CAL-2: the Notify boxes, each saying who will be told and where, before the event is saved. */
export function CalendarNotifyFields({
  values,
  onChange,
  options,
  readOnly,
  hasReminder,
  serviceUserId,
}: {
  values: NotifyValues
  onChange: (patch: Partial<NotifyValues>) => void
  /** Undefined while loading, when no person is picked yet, or when it could not be loaded. */
  options?: CalendarNotifyOptions
  readOnly?: boolean
  hasReminder?: boolean
  /** Whose Personal Details the "Add one" link opens. */
  serviceUserId?: string
}) {
  const canEditPerson = useAuthStore(s => s.can('service_users.update'))
  const rows: Array<{ key: keyof NotifyValues; label: string; reach: Reach | null }> = [
    { key: 'notifyKeyWorker', label: 'Key worker', reach: options ? staffReach(options.keyWorker, 'key worker', options.careAppNotices) : null },
    { key: 'notifyNamedNurse', label: 'Named nurse', reach: options ? staffReach(options.namedNurse, 'named nurse', options.careAppNotices) : null },
    { key: 'notifyManager', label: 'Managers', reach: options ? managerReach(options.managers) : null },
  ]
  const nobodyTicked = rows.every(r => !values[r.key])

  return (
    <fieldset className="flex flex-col gap-2 sm:col-span-2" data-testid="calendar-notify-fields">
      <legend className="mb-2 text-sm font-medium">Notify</legend>
      {rows.map(({ key, label, reach }) => {
        const id = `cal-${key}`
        const ticked = values[key]
        return (
          <div key={key} className="flex items-start gap-2">
            <Checkbox
              id={id}
              className="mt-0.5"
              checked={ticked}
              // Nobody to tell: it can be unticked, not ticked.
              disabled={readOnly || (Boolean(reach?.nobody) && !ticked)}
              aria-describedby={reach ? `${id}-who` : undefined}
              onCheckedChange={(c: boolean | 'indeterminate') => onChange({ [key]: c === true })}
            />
            <div className="min-w-0 text-sm">
              <label htmlFor={id}>{label}</label>
              {reach ? (
                <p
                  id={`${id}-who`}
                  className={reach.nobody ? 'text-xs text-amber-700 dark:text-amber-400' : 'text-xs text-muted-foreground'}
                >
                  {reach.text}
                  {reach.addField ? ' ' : null}
                  {reach.addField && serviceUserId && canEditPerson ? (
                    // A new tab, so the event being typed is kept.
                    <Link
                      to="/service-users/$serviceUserId/profile"
                      params={{ serviceUserId }}
                      search={{ tab: 'personal', focus: reach.addField }}
                      target="_blank"
                      rel="noopener"
                      className="font-medium underline underline-offset-2 hover:no-underline"
                    >
                      Add one in Personal Details
                      <span className="sr-only"> (opens in a new tab)</span>
                    </Link>
                  ) : reach.addField ? (
                    'Add one in Personal Details.'
                  ) : null}
                </p>
              ) : null}
            </div>
          </div>
        )
      })}
      {hasReminder && nobodyTicked && !readOnly ? (
        <p className="text-xs text-amber-700 dark:text-amber-400" role="status">
          Tick who should get the reminder. Nobody is ticked yet.
        </p>
      ) : null}
    </fieldset>
  )
}
