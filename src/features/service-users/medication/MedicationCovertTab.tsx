import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import {
  createCovertAgreement,
  endCovertAgreement,
  listCovertAgreements,
  type CovertAgreement,
} from '@/features/service-users/api/medicines-governance.api'
import { useServiceUserMedications } from '@/features/service-users/hooks/useServiceUserMedications'
import { serviceUserKeys } from '@/features/service-users/keys'
import { medicationKeys } from '@/features/emar/hooks/useEmar'
import { ApiError } from '@/shared/api/api-client'
import { operationalTodayIso } from '@/shared/lib/operational-day.util'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import { toastSuccess } from '@/shared/lib/toast'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { DateInput } from '@/shared/ui/date-time-input'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { FormField, Textarea } from '@/shared/ui/form-field'
import { Input } from '@/shared/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'

const BLANK = {
  medicationId: '',
  decisionDate: '',
  reviewDate: '',
  bestInterestsReason: '',
  peopleInvolved: '',
  prescriberName: '',
  pharmacistName: '',
  howGiven: '',
}
type Form = typeof BLANK

/** What is missing or wrong, per field (the API checks the same). */
export function covertFormErrors(f: Form, today: string): Partial<Record<keyof Form, string>> {
  const e: Partial<Record<keyof Form, string>> = {}
  if (!f.medicationId) e.medicationId = 'Choose the medicine'
  if (!f.decisionDate) e.decisionDate = 'Enter the date of the decision'
  else if (f.decisionDate > today) e.decisionDate = 'This cannot be in the future'
  if (!f.reviewDate) e.reviewDate = 'Enter the review date'
  else if (f.reviewDate < today) e.reviewDate = 'This cannot be in the past'
  else if (f.decisionDate && f.reviewDate <= f.decisionDate) e.reviewDate = 'This must be after the decision'
  if (f.bestInterestsReason.trim().length < 10) e.bestInterestsReason = 'Say why, in at least 10 characters'
  if (f.peopleInvolved.trim().length < 2) e.peopleInvolved = 'Say who agreed it'
  if (f.prescriberName.trim().length < 2) e.prescriberName = 'Give the prescriber’s name'
  if (f.howGiven.trim().length < 5) e.howGiven = 'Say how it is given'
  return e
}

/** Meds › Covert medicines (M-2): the decision behind each medicine given covertly, and when it is reviewed. */
export function MedicationCovertTab({ serviceUserId, canEdit }: { serviceUserId: string; canEdit: boolean }) {
  const qc = useQueryClient()
  const today = operationalTodayIso()
  const key = [...serviceUserKeys.detail(serviceUserId), 'covert-agreements'] as const
  const q = useQuery({ queryKey: key, queryFn: () => listCovertAgreements(serviceUserId) })
  const meds = useServiceUserMedications(serviceUserId)
  const [form, setForm] = React.useState<Form | null>(null)
  const [ending, setEnding] = React.useState<CovertAgreement | null>(null)
  const [reason, setReason] = React.useState('')
  const [tried, setTried] = React.useState(false)
  const errors = form && tried ? covertFormErrors(form, today) : {}
  const set = (k: keyof Form) => (e: { target: { value: string } }) =>
    setForm((f) => (f ? { ...f, [k]: e.target.value } : f))

  const done = async (message: string) => {
    toastSuccess(message)
    setForm(null)
    setEnding(null)
    setReason('')
    setTried(false)
    await Promise.all([
      qc.invalidateQueries({ queryKey: key }),
      qc.invalidateQueries({ queryKey: medicationKeys.all }),
    ])
  }
  const save = useMutation({
    mutationFn: (f: Form) =>
      createCovertAgreement(serviceUserId, { ...f, pharmacistName: f.pharmacistName.trim() || undefined }),
    onSuccess: () => done('Covert agreement recorded'),
  })
  const end = useMutation({
    mutationFn: (a: CovertAgreement) => endCovertAgreement(serviceUserId, a.id, reason.trim()),
    onSuccess: () => done('Covert agreement ended'),
  })
  const problem = (e: unknown) =>
    e ? (
      <p className="text-sm text-destructive" role="alert">
        {e instanceof ApiError ? e.message : 'It could not be saved. Try again.'}
      </p>
    ) : null

  /** A review starts from the agreement in force, with new dates to fill in. */
  const open = (from?: CovertAgreement) => {
    save.reset()
    setTried(false)
    setForm(
      from
        ? {
            ...BLANK,
            medicationId: from.serviceUserMedicationId,
            bestInterestsReason: from.bestInterestsReason,
            peopleInvolved: from.peopleInvolved,
            prescriberName: from.prescriberName,
            pharmacistName: from.pharmacistName ?? '',
            howGiven: from.howGiven,
          }
        : BLANK,
    )
  }
  const rows = q.data ?? []

  return (
    <div className="space-y-4" data-testid="medication-covert-tab">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-2xl text-sm text-muted-foreground">
          A medicine may only be hidden in food or drink after a best-interests decision. Record each decision here. A
          review is a new decision; earlier ones are kept.
        </p>
        {canEdit ? (
          <Button size="sm" onClick={() => open()}>
            <Plus className="mr-1 h-4 w-4" /> Record decision
          </Button>
        ) : null}
      </div>
      {q.isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
      {q.isError ? (
        <p className="text-sm text-destructive">The agreements could not be loaded. Refresh the page to try again.</p>
      ) : null}
      {q.data && !rows.length ? (
        <p className="text-sm text-muted-foreground">No covert medication agreements recorded.</p>
      ) : null}
      {rows.length ? (
        <ul className="divide-y divide-border rounded-md border border-border">
          {rows.map((a) => (
            <li key={a.id} className="space-y-1 p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium">
                  {[a.medication.medicationName, a.medication.strength].filter(Boolean).join(' ')}
                  {a.endedAt ? (
                    <Badge variant="secondary">Ended</Badge>
                  ) : a.reviewDate.slice(0, 10) < today ? (
                    <Badge variant="destructive">Review overdue</Badge>
                  ) : (
                    <Badge variant="success">In force</Badge>
                  )}
                </span>
                {canEdit && !a.endedAt ? (
                  <span className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => open(a)}>
                      Record review
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        end.reset()
                        setReason('')
                        setEnding(a)
                      }}
                    >
                      End
                    </Button>
                  </span>
                ) : null}
              </div>
              <p className="text-muted-foreground">
                Decided {formatOrganisationDate(a.decisionDate)} · Review {formatOrganisationDate(a.reviewDate)} ·
                Prescriber {a.prescriberName}
                {a.pharmacistName ? ` · Pharmacist ${a.pharmacistName}` : ''}
              </p>
              <p>
                <span className="font-medium">Why:</span> {a.bestInterestsReason}
              </p>
              <p>
                <span className="font-medium">Agreed by:</span> {a.peopleInvolved}
              </p>
              <p>
                <span className="font-medium">How given:</span> {a.howGiven}
              </p>
              {a.endedAt ? (
                <p className="text-muted-foreground">
                  Ended {formatOrganisationDate(a.endedAt)}: {a.endedReason}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <Dialog
        open={Boolean(form)}
        onOpenChange={(o) => {
          if (!o) setForm(null)
        }}
      >
        <DialogContent className="max-w-lg" data-testid="covert-dialog">
          <DialogHeader>
            <DialogTitle>Record covert medication decision</DialogTitle>
          </DialogHeader>
          {form ? (
            <DialogBody className="space-y-3">
              <FormField label="Medicine" htmlFor="covert-medicine" required error={errors.medicationId}>
                <Select value={form.medicationId} onValueChange={(v) => setForm({ ...form, medicationId: v })}>
                  <SelectTrigger id="covert-medicine" aria-label="Medicine">
                    <SelectValue placeholder="Choose" />
                  </SelectTrigger>
                  <SelectContent>
                    {(meds.data?.rows ?? []).map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.medicationName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label="Decision date" htmlFor="covert-decision" required error={errors.decisionDate}>
                  <DateInput id="covert-decision" max={today} value={form.decisionDate} onChange={set('decisionDate')} />
                </FormField>
                <FormField label="Review date" htmlFor="covert-review" required error={errors.reviewDate}>
                  <DateInput id="covert-review" min={today} value={form.reviewDate} onChange={set('reviewDate')} />
                </FormField>
              </div>
              <FormField
                label="Why it is in their best interests"
                htmlFor="covert-why"
                required
                error={errors.bestInterestsReason}
                hint="Include what was found about their capacity to decide."
              >
                <Textarea
                  id="covert-why"
                  rows={3}
                  maxLength={2000}
                  value={form.bestInterestsReason}
                  onChange={set('bestInterestsReason')}
                />
              </FormField>
              <FormField label="Who agreed it" htmlFor="covert-people" required error={errors.peopleInvolved}>
                <Input
                  id="covert-people"
                  maxLength={1000}
                  placeholder="GP, family or attorney, care manager"
                  value={form.peopleInvolved}
                  onChange={set('peopleInvolved')}
                />
              </FormField>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label="Prescriber" htmlFor="covert-prescriber" required error={errors.prescriberName}>
                  <Input
                    id="covert-prescriber"
                    maxLength={200}
                    value={form.prescriberName}
                    onChange={set('prescriberName')}
                  />
                </FormField>
                <FormField label="Pharmacist who advised" htmlFor="covert-pharmacist">
                  <Input
                    id="covert-pharmacist"
                    maxLength={200}
                    value={form.pharmacistName}
                    onChange={set('pharmacistName')}
                  />
                </FormField>
              </div>
              <FormField label="How it is given" htmlFor="covert-how" required error={errors.howGiven}>
                <Textarea id="covert-how" rows={2} maxLength={1000} value={form.howGiven} onChange={set('howGiven')} />
              </FormField>
              {problem(save.error)}
            </DialogBody>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>
              Cancel
            </Button>
            <Button
              loading={save.isPending}
              onClick={() => {
                setTried(true)
                if (form && !Object.keys(covertFormErrors(form, today)).length) save.mutate(form)
              }}
            >
              Save decision
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(ending)}
        onOpenChange={(o) => {
          if (!o) setEnding(null)
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>End covert agreement</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <FormField
              label="Why it has ended"
              htmlFor="covert-end"
              required
              hint="For example: they now take it openly."
            >
              <Textarea
                id="covert-end"
                rows={2}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </FormField>
            {problem(end.error)}
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEnding(null)}>
              Cancel
            </Button>
            <Button
              disabled={reason.trim().length < 5}
              loading={end.isPending}
              onClick={() => ending && end.mutate(ending)}
            >
              End agreement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
