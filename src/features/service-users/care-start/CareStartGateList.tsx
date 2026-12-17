import { Link } from '@tanstack/react-router'
import { AlertTriangle, CheckCircle2, MinusCircle, ShieldCheck, XCircle } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { formatOrganisationDay } from '@/shared/lib/organisation-display-format.store'
import { GATE_FIX_TAB, type CareStartGate } from './care-start.types'

/** One row per care-start gate: met / blocking / warning / off, the detail, a fix link and any override. */
export function CareStartGateList({ gates, serviceUserId, compact = false }: { gates: CareStartGate[]; serviceUserId?: string; compact?: boolean }) {
  return (
    <ul className="divide-y divide-border rounded-md border border-border" data-testid="care-start-gates">
      {gates.map((g) => {
        const blocking = !g.met && g.mode === 'BLOCK' && !g.override
        const warning = !g.met && g.mode === 'WARN'
        const Icon = g.mode === 'OFF' ? MinusCircle : g.met ? CheckCircle2 : g.override ? ShieldCheck : blocking ? XCircle : AlertTriangle
        const tab = g.fix ? GATE_FIX_TAB[g.fix.tab] : undefined
        return (
          <li key={g.code} className="flex items-start gap-3 px-3 py-2.5 text-sm" data-testid={`care-start-gate-${g.code}`}>
            <Icon
              className={cn(
                'mt-0.5 h-4 w-4 shrink-0',
                g.mode === 'OFF' && 'text-muted-foreground',
                g.met && g.mode !== 'OFF' && 'text-green-600',
                blocking && 'text-red-600',
                warning && 'text-amber-600',
                g.override && 'text-sky-600',
              )}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <p className="font-medium">
                {g.label}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {g.mode === 'BLOCK' ? 'Required' : g.mode === 'WARN' ? 'Recommended' : 'Not checked'}
                </span>
              </p>
              {!compact || !g.met ? <p className="text-muted-foreground">{g.detail}</p> : null}
              {g.override ? (
                <p className="mt-1 text-xs text-sky-800 dark:text-sky-300">
                  Manager override until {g.override.expiresAt ? formatOrganisationDay(g.override.expiresAt.slice(0, 10)) : '—'}: {g.override.reason}
                </p>
              ) : null}
            </div>
            {!g.met && g.fix?.tab === 'medication' && serviceUserId ? (
              <Link to="/service-users/$serviceUserId/medication" params={{ serviceUserId }} className="shrink-0 text-xs font-medium text-teal-700 hover:underline">
                {g.fix.label}
              </Link>
            ) : null}
            {!g.met && g.fix && serviceUserId && tab ? (
              g.fix.tab === 'care-plans' ? (
                <Link to="/service-users/$serviceUserId/care-plan" params={{ serviceUserId }} className="shrink-0 text-xs font-medium text-teal-700 hover:underline">
                  {g.fix.label}
                </Link>
              ) : (
                <Link
                  to="/service-users/$serviceUserId/profile"
                  params={{ serviceUserId }}
                  search={{ tab }}
                  className="shrink-0 text-xs font-medium text-teal-700 hover:underline"
                >
                  {g.fix.label}
                </Link>
              )
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
