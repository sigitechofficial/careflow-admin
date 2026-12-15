import * as React from 'react'
import { Link2, Loader2, UserSearch } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { formatOrganisationIsoDate } from '@/shared/lib/organisation-display-format.store'
import { useAuthStore } from '@/features/auth/store'
import { useEnquiryPossiblePeople, useLinkEnquiryServiceUser } from '@/features/crm/hooks/useCrm'
import {
  duplicatePersonRefusal,
  type DuplicatePersonMatch,
  type DuplicatePersonRefusal,
} from '@/features/service-users/utils/duplicate-person'
import { DuplicateMatchReason } from '@/features/service-users/components/DuplicateMatchReason'

/**
 * A4: a new enquiry or referral for someone already on the system. Every path that makes a person
 * from an enquiry runs the same duplicate check as Add service user; when it finds a likely match
 * staff either link the enquiry to that person or confirm it is a different person.
 */

function MatchDetails({ m }: { m: DuplicatePersonMatch }) {
  const bits = [m.dateOfBirth && `born ${formatOrganisationIsoDate(m.dateOfBirth)}`, m.postcode, m.status].filter(Boolean)
  return (
    <span>
      <a className="font-medium text-teal-700 hover:underline" href={`/service-users/${m.id}/view`} target="_blank" rel="noreferrer">
        {m.name}
      </a>
      {bits.length ? <span className="text-muted-foreground"> · {bits.join(' · ')}</span> : null}
      <DuplicateMatchReason m={m} />
    </span>
  )
}

function OtherBranches({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <p className="text-xs text-muted-foreground">
      {count} matching record{count === 1 ? '' : 's'} in another branch (ask a colleague with access to that branch).
    </p>
  )
}

/** Whether this user may link an enquiry to an existing person (same rights as making one). */
function useCanLink() {
  const can = useAuthStore(s => s.can)
  return can('crm.manage') && can('service_users.create')
}

/**
 * The refusal prompt. `handle(error, retry)` opens it for a DUPLICATE_SERVICE_USER refusal and returns
 * true; `retry(confirmDuplicate)` repeats the request. After a link the request is repeated without
 * confirming: the enquiry now has its person, so the server uses them.
 */
export function useEnquiryDuplicatePrompt(enquiryId: string) {
  const [state, setState] = React.useState<{ refusal: DuplicatePersonRefusal; retry: (confirmDuplicate: boolean) => void } | null>(null)
  const link = useLinkEnquiryServiceUser(enquiryId)
  const canLink = useCanLink()

  const handle = React.useCallback((error: unknown, retry: (confirmDuplicate: boolean) => void) => {
    const refusal = duplicatePersonRefusal(error)
    if (!refusal) return false
    setState({ refusal, retry })
    return true
  }, [])

  const close = () => !link.isPending && setState(null)
  const onLink = (m: DuplicatePersonMatch) => {
    if (!state) return
    const { retry } = state
    link.mutate(m.id, {
      onSuccess: () => {
        toastSuccess(`Enquiry linked to ${m.name}`)
        setState(null)
        retry(false)
      },
      onError: e => toastApiError(e, 'Could not link the enquiry'),
    })
  }
  const onCreateAnyway = () => {
    if (!state) return
    const { retry } = state
    setState(null)
    retry(true)
  }

  const prompt = (
    <Dialog open={Boolean(state)} onOpenChange={o => !o && close()}>
      <DialogContent data-testid="crm-duplicate-person-dialog">
        <DialogHeader>
          <DialogTitle>Is this someone already on the system?</DialogTitle>
          <DialogDescription>{state?.refusal.message}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3 text-sm">
          <ul className="space-y-2">
            {state?.refusal.matches.map(m => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2">
                <MatchDetails m={m} />
                {canLink ? (
                  <Button type="button" size="sm" variant="outline" disabled={link.isPending} onClick={() => onLink(m)}>
                    {link.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden /> : <Link2 className="mr-1.5 h-3.5 w-3.5" aria-hidden />}
                    Link to this person
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
          <OtherBranches count={state?.refusal.otherBranchMatches ?? 0} />
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="ghost" disabled={link.isPending} onClick={close}>
            Cancel
          </Button>
          {state?.refusal.canConfirm !== false ? (
            <Button type="button" variant="outline" disabled={link.isPending} onClick={onCreateAnyway}>
              This is a different person — create anyway
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  return { handle, prompt, open: Boolean(state) }
}

/** On the enquiry page: the existing people this enquiry is likely about, until it is linked to one. */
export function EnquiryPossiblePeople({ enquiryId, linked }: { enquiryId: string; linked: boolean }) {
  const { data } = useEnquiryPossiblePeople(enquiryId, !linked)
  const link = useLinkEnquiryServiceUser(enquiryId)
  const canLink = useCanLink()
  if (linked || !data || (!data.matches.length && !data.otherBranchMatches)) return null
  return (
    <div
      className="mt-3 space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/30"
      data-testid="crm-enquiry-possible-people"
    >
      <div className="flex items-center gap-2">
        <UserSearch className="h-4 w-4 text-amber-700" aria-hidden />
        <p className="font-medium">Possible existing person</p>
      </div>
      <p className="text-xs text-muted-foreground">
        Same name and {data.basis ?? 'details'} as someone already on the system. Link this enquiry to them so no second
        record is made.
      </p>
      <ul className="space-y-2">
        {data.matches.map(m => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-2">
            <MatchDetails m={m} />
            {canLink ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={link.isPending}
                onClick={() =>
                  link.mutate(m.id, {
                    onSuccess: () => toastSuccess(`Enquiry linked to ${m.name}`),
                    onError: e => toastApiError(e, 'Could not link the enquiry'),
                  })
                }
              >
                <Link2 className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                Link to this person
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      <OtherBranches count={data.otherBranchMatches} />
    </div>
  )
}
