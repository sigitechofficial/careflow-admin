import { Link } from '@tanstack/react-router'
import { CalendarX } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import { LeftCareVisitsCard } from '@/features/service-users/care-start/LeftCareVisitsCard'
import { useLeftCareVisits } from '@/features/service-users/care-start/useCareStart'
import type { IncidentDetail } from '@/features/incidents/types'

/**
 * SU-1 / I-2: a death incident about a service user. If their status still says they receive care,
 * point the office to Personal Details to record the date of death; once recorded, offer to take
 * them off the rota (Settings › Care policies › "When a person stops receiving care").
 */
export function IncidentDeathRotaCard({
  incident,
}: {
  incident: Pick<IncidentDetail, 'category' | 'primaryServiceUserId' | 'primaryPersonName'>
}) {
  const canReadPeople = useAuthStore((s) => s.can('service_users.read'))
  const serviceUserId = incident.category.key === 'DEATH' ? incident.primaryServiceUserId : null
  const { data } = useLeftCareVisits(serviceUserId, undefined, canReadPeople)
  if (!serviceUserId || !data) return null
  const name = incident.primaryPersonName ?? 'This person'

  if (data.leftCare) return <LeftCareVisitsCard serviceUserId={serviceUserId} name={name} />
  if (data.rule === 'LEAVE') return null
  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
      data-testid="incident-death-record-status"
      role="status"
    >
      <CalendarX className="h-4 w-4 shrink-0" aria-hidden />
      <span>
        {name}&apos;s status is still <strong>{data.statusName ?? 'not set'}</strong>
        {data.futureVisits ? `, with ${data.futureVisits} future visit${data.futureVisits === 1 ? '' : 's'} on the rota` : ''}. Record the
        date of death in Personal Details to take them off the rota.
      </span>
      <Link
        to="/service-users/$serviceUserId/profile"
        params={{ serviceUserId }}
        search={{ tab: 'personal' }}
        className="font-medium text-primary underline-offset-4 hover:underline"
      >
        Open Personal Details
      </Link>
    </div>
  )
}
