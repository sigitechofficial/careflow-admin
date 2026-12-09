import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  getMedicationStatusImpact,
  listMedicationStatusChanges,
  type MedicationRecordStatusValue,
  type MedicationStatusChangeDetails,
} from '@/features/service-users/api'
import { serviceUserKeys } from '@/features/service-users/keys'
import { Button } from '@/shared/ui/button'
import { FormField, Textarea } from '@/shared/ui/form-field'
import { Input } from '@/shared/ui/input'
import { formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'

const ACTION: Record<MedicationRecordStatusValue, { title: string; confirm: string }> = {
  ACTIVE: { title: 'Restart medicine', confirm: 'Restart' },
  PAUSED: { title: 'Pause medicine', confirm: 'Pause' },
  ENDED: { title: 'Stop medicine', confirm: 'Stop medicine' },
  CANCELLED: { title: 'Cancel prescription', confirm: 'Cancel prescription' },
}

const AUTHORISER_LABELS: Record<string, string> = {
  GP: 'GP',
  PHARMACIST: 'Pharmacist',
  HOSPITAL: 'Hospital',
  NURSE_PRESCRIBER: 'Nurse prescriber',
  OTHER_PRESCRIBER: 'Other prescriber',
}

/** Reasons that are not a prescribing decision, so no prescriber is named (matches the API). */
const NO_AUTHORISER_NEEDED = new Set(['ENTERED_IN_ERROR', 'PERSON_DECLINED'])

/** Local date-time for a datetime-local input. */
function localInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/**
 * Pausing, stopping, cancelling or restarting a medicine is a clinical action (JRY-145): the
 * dialog shows what it affects and asks for the reason, who authorised it, the source and when
 * it took effect. The API enforces the same rules (setting marStatusChangeDetailsRequired).
 */
export function MedicationStatusChangeDialog({
  open,
  onOpenChange,
  serviceUserId,
  medicationId,
  medicationName,
  toStatus,
  pending,
  error,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  serviceUserId: string
  medicationId: string
  medicationName: string
  toStatus: MedicationRecordStatusValue
  pending: boolean
  error: string | null
  onConfirm: (details: MedicationStatusChangeDetails) => void
}) {
  const impact = useQuery({
    queryKey: [...serviceUserKeys.all(), 'medication-status-impact', serviceUserId, medicationId] as const,
    queryFn: () => getMedicationStatusImpact(serviceUserId, medicationId),
    enabled: open,
  })
  const history = useQuery({
    queryKey: [...serviceUserKeys.all(), 'medication-status-changes', serviceUserId, medicationId] as const,
    queryFn: () => listMedicationStatusChanges(serviceUserId, medicationId),
    enabled: open,
  })

  const [reasonCode, setReasonCode] = React.useState('')
  const [reasonNotes, setReasonNotes] = React.useState('')
  const [role, setRole] = React.useState('')
  const [name, setName] = React.useState('')
  const [source, setSource] = React.useState('')
  const [effective, setEffective] = React.useState(() => localInputValue(new Date()))
  const [tried, setTried] = React.useState(false)

  React.useEffect(() => {
    if (!open) return
    setReasonCode('')
    setReasonNotes('')
    setRole('')
    setName('')
    setSource('')
    setEffective(localInputValue(new Date()))
    setTried(false)
  }, [open])

  const needsPrescriber = !NO_AUTHORISER_NEEDED.has(reasonCode)
  const problems = [
    !reasonCode ? 'Choose a reason' : null,
    reasonCode === 'OTHER' && reasonNotes.trim().length < 10 ? 'Describe the reason (at least 10 characters)' : null,
    needsPrescriber && (!role || !name.trim()) ? 'Say who authorised it' : null,
  ].filter((p): p is string => !!p)

  const submit = () => {
    setTried(true)
    if (problems.length) return
    onConfirm({
      reasonCode,
      reasonNotes: reasonNotes.trim() || undefined,
      authorisedByRole: needsPrescriber ? role : undefined,
      authorisedByName: needsPrescriber ? name.trim() : undefined,
      sourceReference: source.trim() || undefined,
      effectiveAt: new Date(effective).toISOString(),
    })
  }

  const data = impact.data
  const action = ACTION[toStatus]
  const stopping = toStatus === 'ENDED' || toStatus === 'PAUSED' || toStatus === 'CANCELLED'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" data-testid="medication-status-change-dialog">
        <DialogHeader>
          <DialogTitle>{action.title}</DialogTitle>
          <DialogDescription>{medicationName}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          {stopping ? (
            <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-sm" aria-live="polite">
              {impact.isLoading ? (
                <span className="text-muted-foreground">Checking what this affects…</span>
              ) : data ? (
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    {data.upcomingVisitDoseCount
                      ? `${data.upcomingVisitDoseCount} dose(s) on visits in the next 7 days will no longer show to carers.`
                      : 'No doses on visits in the next 7 days.'}
                  </li>
                  {data.pack ? <li>It is in the blister pack “{data.pack.name}”. Tell the pharmacy.</li> : null}
                  {data.recordedToday ? (
                    <li>{data.recordedToday} dose(s) already recorded today stay on the MAR and on that visit.</li>
                  ) : null}
                </ul>
              ) : impact.isError ? (
                <span className="text-destructive">Could not check what this affects.</span>
              ) : null}
            </div>
          ) : null}

          <FormField label="Reason" htmlFor="status-change-reason" required error={tried && !reasonCode ? 'Choose a reason' : undefined}>
            <Select value={reasonCode} onValueChange={setReasonCode}>
              <SelectTrigger id="status-change-reason" aria-label="Reason">
                <SelectValue placeholder="Choose a reason" />
              </SelectTrigger>
              <SelectContent>
                {(data?.reasons ?? []).map(r => (
                  <SelectItem key={r.code} value={r.code}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            label="Notes"
            htmlFor="status-change-notes"
            required={reasonCode === 'OTHER'}
            error={tried && reasonCode === 'OTHER' && reasonNotes.trim().length < 10 ? 'Describe the reason (at least 10 characters)' : undefined}
          >
            <Textarea id="status-change-notes" rows={2} maxLength={1000} value={reasonNotes} onChange={e => setReasonNotes(e.target.value)} />
          </FormField>

          {needsPrescriber ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_1fr]">
              <FormField label="Authorised by" htmlFor="status-change-role" required error={tried && !role ? 'Choose who' : undefined}>
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger id="status-change-role" aria-label="Authorised by">
                    <SelectValue placeholder="Choose" />
                  </SelectTrigger>
                  <SelectContent>
                    {(data?.authorisers ?? Object.keys(AUTHORISER_LABELS)).map(a => (
                      <SelectItem key={a} value={a}>
                        {AUTHORISER_LABELS[a] ?? a}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField label="Name" htmlFor="status-change-name" required error={tried && !name.trim() ? 'Give their name' : undefined}>
                <Input id="status-change-name" maxLength={200} value={name} onChange={e => setName(e.target.value)} />
              </FormField>
            </div>
          ) : null}

          <FormField label="Source" htmlFor="status-change-source" hint="For example: GP letter 8 Dec, discharge summary, phone call with the pharmacist.">
            <Input id="status-change-source" maxLength={300} value={source} onChange={e => setSource(e.target.value)} />
          </FormField>

          <FormField label="Took effect" htmlFor="status-change-effective" hint="Now, or up to 7 days ago. To stop a medicine later, set its end date instead.">
            <Input
              id="status-change-effective"
              type="datetime-local"
              value={effective}
              max={localInputValue(new Date())}
              onChange={e => setEffective(e.target.value)}
            />
          </FormField>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          {history.data?.length ? (
            <div className="space-y-1 border-t border-border pt-3 text-xs text-muted-foreground" data-testid="medication-status-history">
              <p className="font-medium text-foreground">Earlier changes</p>
              {history.data.slice(0, 5).map(h => (
                <p key={h.id}>
                  {formatOrganisationDateTime(h.effectiveAt)}: {h.fromStatus.toLowerCase()} → {h.toStatus.toLowerCase()}
                  {h.reasonLabel ? `, ${h.reasonLabel}` : ''}
                  {h.authorisedByName ? ` (${AUTHORISER_LABELS[h.authorisedByRole ?? ''] ?? h.authorisedByRole} ${h.authorisedByName})` : ''}
                </p>
              ))}
            </div>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Back
          </Button>
          <Button variant={toStatus === 'ACTIVE' ? 'default' : 'destructive'} loading={pending} onClick={submit}>
            {action.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
