import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { ListChecks } from 'lucide-react'
import { PageHeader } from '@/shared/ui/page-elements'
import { LoadingSpinner } from '@/shared/ui/page-elements'
import { useGlobalLocationScope } from '@/features/locations/hooks/useGlobalLocationScope'
import { ONBOARDING_STAGES } from './onboarding.api'
import { useOnboardingQueue } from './useOnboarding'

/**
 * RP-16: the Onboarding queue — everyone between conversion and an established care start, what holds
 * them (the first required step not done, or a conversion step not made), for how long, and who owns
 * it (the enquiry owner). Limited to the user's branches by the API; the header branch picker narrows
 * it to one branch; stage and owner filters narrow it further.
 */
export default function OnboardingQueuePage() {
  const { locationId } = useGlobalLocationScope()
  const [stage, setStage] = React.useState('')
  const [ownerId, setOwnerId] = React.useState('')
  const q = useOnboardingQueue({ locationId: locationId ?? undefined, stage: stage || undefined, ownerId: ownerId || undefined })
  const rows = q.data?.rows ?? []
  const byStage = q.data?.byStage ?? {}
  const owners = React.useMemo(() => {
    const m = new Map<string, string>()
    for (const r of rows) if (r.owner.id) m.set(r.owner.id, r.owner.name ?? 'Unnamed')
    return [...m.entries()]
  }, [rows])

  return (
    <div className="space-y-4" data-testid="onboarding-queue-page">
      <PageHeader
        title="Onboarding"
        description="People between conversion and the start of their care: what holds each one, for how long, and who owns it."
        icon={<ListChecks className="h-4 w-4 text-muted-foreground" aria-hidden />}
      />
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Stage</span>
          <select className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Stage">
            <option value="">All stages</option>
            {ONBOARDING_STAGES.map((s) => (
              <option key={s.code} value={s.code}>
                {s.label} ({byStage[s.code] ?? 0})
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Owner</span>
          <select className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} aria-label="Owner">
            <option value="">Everyone</option>
            {owners.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <p className="pb-2 text-xs text-muted-foreground">Branch: use the branch picker at the top of the page.</p>
      </div>
      {q.isLoading ? (
        <LoadingSpinner />
      ) : rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Nobody is waiting to start care{stage ? ' at this stage' : ''}.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left text-muted-foreground">
                <th className="px-3 py-2 font-medium">Person</th>
                <th className="px-3 py-2 font-medium">Branch</th>
                <th className="px-3 py-2 font-medium">Stage</th>
                <th className="px-3 py-2 font-medium">Blocked on</th>
                <th className="px-3 py-2 font-medium">Days</th>
                <th className="px-3 py-2 font-medium">Owner</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.serviceUserId} className="border-b border-border last:border-0" data-testid={`onboarding-row-${r.serviceUserId}`}>
                  <td className="px-3 py-2 font-medium">
                    <Link to="/service-users/$serviceUserId/view" params={{ serviceUserId: r.serviceUserId }} className="text-teal-700 hover:underline">
                      {r.name || 'Unnamed'}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {r.status.name ?? 'No status'}
                      {r.enquiry ? ` · ${r.enquiry.referenceNumber}` : ''}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{r.branch.name ?? '—'}</td>
                  <td className="px-3 py-2">{r.stageLabel}</td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {r.blockers.map((b) => (
                      <span key={b} className="block">
                        {b}
                      </span>
                    ))}
                  </td>
                  <td className={`px-3 py-2 ${r.daysInStage >= 7 ? 'font-semibold text-red-700' : ''}`}>{r.daysInStage}</td>
                  <td className="px-3 py-2 text-muted-foreground">{r.owner.name ?? 'Unassigned'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
