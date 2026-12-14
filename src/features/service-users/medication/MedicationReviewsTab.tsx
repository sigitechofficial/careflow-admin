import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import {
  createMedicationReview,
  listMedicationReviews,
  MEDICATION_REVIEWER_ROLE_LABELS,
  MEDICATION_REVIEWER_ROLES,
  type MedicationReviewerRole,
} from '@/features/service-users/api/medication-reviews.api'
import { useServiceUserMedications } from '@/features/service-users/hooks/useServiceUserMedications'
import { serviceUserKeys } from '@/features/service-users/keys'
import { ApiError } from '@/shared/api/api-client'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { FormField, Textarea } from '@/shared/ui/form-field'
import { Input } from '@/shared/ui/input'
import { DateInput } from '@/shared/ui/date-time-input'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { operationalTodayIso } from '@/shared/lib/operational-day.util'

const todayIso = () => operationalTodayIso()
// Dates follow Settings › General › Time zone & formats.
const day = (iso: string | null) => formatOrganisationDate(iso)

function nextReviewBadge(iso: string | null) {
  if (!iso) return null
  const days = Math.round((new Date(iso.slice(0, 10)).getTime() - new Date(todayIso()).getTime()) / 86_400_000)
  if (days < 0) return <Badge variant="destructive">Overdue</Badge>
  if (days <= 30) return <Badge variant="warning">Due soon</Badge>
  return null
}

/**
 * Meds › Medication reviews (JRY-146): structured reviews by a clinician, with findings, changes
 * and the next review date. The latest review's next date drives the review reminders.
 */
export function MedicationReviewsTab({ serviceUserId, canEdit }: { serviceUserId: string; canEdit: boolean }) {
  const qc = useQueryClient()
  const key = [...serviceUserKeys.all(), 'medication-reviews', serviceUserId] as const
  const reviews = useQuery({ queryKey: key, queryFn: () => listMedicationReviews(serviceUserId), enabled: Boolean(serviceUserId) })
  const meds = useServiceUserMedications(serviceUserId)
  const medName = React.useMemo(
    () => new Map((meds.data?.rows ?? []).map(m => [m.id, m.medicationName])),
    [meds.data],
  )

  const [open, setOpen] = React.useState(false)
  const [role, setRole] = React.useState<MedicationReviewerRole | ''>('')
  const [name, setName] = React.useState('')
  const [reviewDate, setReviewDate] = React.useState(todayIso())
  const [purpose, setPurpose] = React.useState('')
  const [outcome, setOutcome] = React.useState('')
  const [changesMade, setChangesMade] = React.useState('')
  const [medicationIds, setMedicationIds] = React.useState<string[]>([])
  const [nextReviewDate, setNextReviewDate] = React.useState('')
  const [tried, setTried] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const reset = () => {
    setRole('')
    setName('')
    setReviewDate(todayIso())
    setPurpose('')
    setOutcome('')
    setChangesMade('')
    setMedicationIds([])
    setNextReviewDate('')
    setTried(false)
    setError(null)
  }

  const save = useMutation({
    mutationFn: () =>
      createMedicationReview(serviceUserId, {
        reviewerRole: role as MedicationReviewerRole,
        reviewerName: name.trim(),
        reviewDate,
        purpose: purpose.trim() || undefined,
        outcome: outcome.trim() || undefined,
        changesMade: changesMade.trim() || undefined,
        medicationIds,
        nextReviewDate: nextReviewDate || undefined,
      }),
    onSuccess: async () => {
      toastSuccess('Medication review recorded')
      setOpen(false)
      reset()
      await qc.invalidateQueries({ queryKey: key })
    },
    onError: e => {
      setError(e instanceof ApiError ? e.message : 'Could not save the review')
      toastApiError(e, 'Could not save the review')
    },
  })

  const submit = () => {
    setTried(true)
    if (!role || !name.trim() || !reviewDate) return
    if (nextReviewDate && nextReviewDate <= todayIso()) {
      setError('The next review must be in the future')
      return
    }
    setError(null)
    save.mutate()
  }

  const rows = reviews.data ?? []
  const latest = rows[0]

  return (
    <div className="space-y-4" data-testid="medication-reviews-tab">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm">
          {latest ? (
            <span className="flex items-center gap-2">
              Next review: <span className="font-medium">{day(latest.nextReviewDate)}</span> {nextReviewBadge(latest.nextReviewDate)}
            </span>
          ) : (
            <span className="text-muted-foreground">No medication review recorded yet.</span>
          )}
        </div>
        {canEdit ? (
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="mr-1 h-4 w-4" /> Record review
          </Button>
        ) : null}
      </div>

      {reviews.isLoading ? <p className="text-sm text-muted-foreground">Loading reviews…</p> : null}
      {rows.length ? (
        <ul className="divide-y divide-border rounded-md border border-border">
          {rows.map(r => (
            <li key={r.id} className="space-y-1 p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">
                  {day(r.reviewDate)} · {r.reviewerRole ? MEDICATION_REVIEWER_ROLE_LABELS[r.reviewerRole] : 'Reviewer not recorded'}
                  {r.reviewerName ? ` ${r.reviewerName}` : ''}
                </span>
                <span className="text-xs text-muted-foreground">Next review {day(r.nextReviewDate)}</span>
              </div>
              {r.purpose ? <p className="text-muted-foreground">{r.purpose}</p> : null}
              {r.outcome ? <p><span className="font-medium">Findings:</span> {r.outcome}</p> : null}
              {r.changesMade ? <p><span className="font-medium">Changes:</span> {r.changesMade}</p> : null}
              {r.medicationIds.length ? (
                <p className="text-xs text-muted-foreground">
                  Medicines: {r.medicationIds.map(id => medName.get(id) ?? 'medicine no longer listed').join(', ')}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <Dialog open={open} onOpenChange={o => { setOpen(o); if (!o) reset() }}>
        <DialogContent className="max-w-lg" data-testid="medication-review-dialog">
          <DialogHeader>
            <DialogTitle>Record medication review</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_1fr]">
              <FormField label="Reviewer" htmlFor="med-review-role" required error={tried && !role ? 'Choose who' : undefined}>
                <Select value={role} onValueChange={v => setRole(v as MedicationReviewerRole)}>
                  <SelectTrigger id="med-review-role" aria-label="Reviewer">
                    <SelectValue placeholder="Choose" />
                  </SelectTrigger>
                  <SelectContent>
                    {MEDICATION_REVIEWER_ROLES.map(r => (
                      <SelectItem key={r} value={r}>
                        {MEDICATION_REVIEWER_ROLE_LABELS[r]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField label="Name" htmlFor="med-review-name" required error={tried && !name.trim() ? 'Give their name' : undefined}>
                <Input id="med-review-name" maxLength={200} value={name} onChange={e => setName(e.target.value)} />
              </FormField>
            </div>
            <FormField label="Review date" htmlFor="med-review-date" required>
              <DateInput id="med-review-date" max={todayIso()} value={reviewDate} onChange={e => setReviewDate(e.target.value)} />
            </FormField>
            <FormField label="Purpose" htmlFor="med-review-purpose">
              <Input id="med-review-purpose" maxLength={500} value={purpose} onChange={e => setPurpose(e.target.value)} />
            </FormField>
            <FormField label="Findings" htmlFor="med-review-outcome">
              <Textarea id="med-review-outcome" rows={2} maxLength={2000} value={outcome} onChange={e => setOutcome(e.target.value)} />
            </FormField>
            <FormField label="Changes made" htmlFor="med-review-changes" hint="Make the changes on each medicine as well (stop, start, dose); this records why.">
              <Textarea id="med-review-changes" rows={2} maxLength={4000} value={changesMade} onChange={e => setChangesMade(e.target.value)} />
            </FormField>
            {(meds.data?.rows ?? []).length ? (
              <fieldset className="space-y-1" aria-label="Medicines reviewed">
                <p className="text-sm font-medium">Medicines this concerned</p>
                <div className="grid max-h-36 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
                  {(meds.data?.rows ?? []).map(m => (
                    <label key={m.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={medicationIds.includes(m.id)}
                        onChange={e =>
                          setMedicationIds(ids => (e.target.checked ? [...ids, m.id] : ids.filter(x => x !== m.id)))
                        }
                      />
                      {m.medicationName}
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}
            <FormField label="Next review" htmlFor="med-review-next" hint="Leave blank to use the interval in Settings › Reviews & reminders.">
              <DateInput id="med-review-next" min={todayIso()} value={nextReviewDate} onChange={e => setNextReviewDate(e.target.value)} />
            </FormField>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button loading={save.isPending} onClick={submit}>
              Save review
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
