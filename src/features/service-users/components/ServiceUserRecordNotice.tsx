import { Archive, ClipboardCheck } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import { useKeepServiceUserRecord } from '@/features/service-users/care-start/useCareStart'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/button'

type Props = {
  serviceUserId: string
  name: string
  archivedAt?: string | null
  recordReviewDueAt?: string | null
}

/** The record of a person who left care: archived (restore it), or due a review (keep it). */
export function ServiceUserRecordNotice({ serviceUserId, name, archivedAt, recordReviewDueAt }: Props) {
  const canKeep = useAuthStore((s) => s.can('service_users.status.update'))
  const keep = useKeepServiceUserRecord(serviceUserId)
  if (!archivedAt && !recordReviewDueAt) return null
  const Icon = archivedAt ? Archive : ClipboardCheck

  async function onKeep() {
    try {
      await keep.mutateAsync()
      toastSuccess(archivedAt ? `${name}'s record is restored` : `${name}'s record is kept`)
    } catch (e) {
      toastApiError(e, archivedAt ? 'Could not restore the record' : 'Could not keep the record')
    }
  }

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
      data-testid="service-user-record-notice"
    >
      <p className="flex items-start gap-2">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>
          {archivedAt ? (
            <>
              <strong>Archived on {formatOrganisationDate(archivedAt)}.</strong> They left care, so they are only in the
              Archived list. Nothing was deleted.
            </>
          ) : (
            <>
              <strong>Record to review.</strong> They have left care. Keep the record only if it is still needed.
            </>
          )}
        </span>
      </p>
      {canKeep ? (
        <Button type="button" size="sm" variant="outline" disabled={keep.isPending} onClick={() => void onKeep()}>
          {archivedAt ? 'Restore record' : 'Keep record'}
        </Button>
      ) : null}
    </div>
  )
}
