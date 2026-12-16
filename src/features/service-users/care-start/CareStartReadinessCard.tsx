import * as React from 'react'
import { ClipboardCheck, Loader2, RotateCcw, UserCheck } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import { useServiceUserLookups } from '@/features/service-users/hooks/useServiceUserLookups'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { DateInput } from '@/shared/ui/date-time-input'
import { Textarea } from '@/shared/ui/form-field'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { CareStartGateList } from './CareStartGateList'
import { CareStartBlockedDialog } from './CareStartBlockedDialog'
import { careStartRefusal, type CareStartRefusal } from './care-start.types'
import {
  useActivateServiceUser,
  useCareStartReadiness,
  useReadmitServiceUser,
  useRecordCareAgreement,
} from './useCareStart'
import { CareStartAnswers } from './CareStartAnswers'
import { CARE_START_QUESTIONS } from './care-start-questions'

/**
 * RP-12: what must be true before this person's care starts, from the one server readiness model.
 * Pre-admission people get "Make active" (refused with the unmet checks, or overridden by a manager
 * with a reason); a discharged person gets "Re-admit"; a private client's signed agreement is
 * recorded here.
 */
export function CareStartReadinessCard({ serviceUserId, name }: { serviceUserId: string; name: string }) {
  const readiness = useCareStartReadiness(serviceUserId)
  const lookups = useServiceUserLookups()
  const can = useAuthStore((s) => s.can)
  const status = useActivateServiceUser(serviceUserId)
  const readmit = useReadmitServiceUser(serviceUserId)
  const agreement = useRecordCareAgreement(serviceUserId)
  const [refusal, setRefusal] = React.useState<CareStartRefusal | null>(null)
  const [readmitOpen, setReadmitOpen] = React.useState(false)
  const [readmitReason, setReadmitReason] = React.useState('')
  const [agreementOpen, setAgreementOpen] = React.useState(false)
  const [agreementRef, setAgreementRef] = React.useState('')
  const [agreementDate, setAgreementDate] = React.useState('')

  const r = readiness.data
  if (!r) return null
  const code = r.status.code
  const activeId = lookups.data?.statuses.find((s) => s.code === 'ACTIVE')?.id
  // RP-63: starting care and re-admission are managers' care-start decisions (service_users.care_start.activate).
  const canStartCare = can('service_users.care_start.activate')
  const canMakeActive = code !== 'ACTIVE' && !r.terminal && canStartCare && Boolean(activeId)
  const agreementGate = r.gates.find((g) => g.code === 'AGREEMENT')
  const answerGates = can('service_users.update') && !r.terminal ? r.gates.filter((g) => g.code in CARE_START_QUESTIONS) : []
  const shown = r.gates.filter((g) => g.mode !== 'OFF')
  const established = code === 'ACTIVE' && r.blocking.length === 0 && r.warnings.length === 0

  const makeActive = (overrideReason?: string) =>
    status.mutate(
      { ...(overrideReason ? { overrideReason } : {}) },
      {
        onSuccess: () => {
          setRefusal(null)
          toastSuccess(`${name} is now active`, overrideReason ? 'Started with a manager override (recorded in the audit log).' : undefined)
        },
        onError: (e) => {
          const refused = careStartRefusal(e)
          if (refused) setRefusal(refused)
          else toastApiError(e, 'Could not make this person active')
        },
      },
    )

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm" data-testid="care-start-readiness-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden />
            Ready to start care
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {r.terminal
              ? `${r.status.name ?? 'This person'}: care has ended. Re-admit them to start a new admission.`
              : code === 'ACTIVE'
                ? r.blocking.length
                  ? r.establishedBeforePolicy
                    ? 'Care started before these checks were required. Their visits continue; complete the missing checks.'
                    : 'Active, but required checks are not met: new care packages and visits are held until they are.'
                  : 'Active and ready.'
                : r.ready
                  ? 'All required checks are met. They can be made active.'
                  : `${r.blocking.length} required check${r.blocking.length === 1 ? '' : 's'} not met before care can start.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canMakeActive ? (
            <Button size="sm" onClick={() => makeActive()} disabled={status.isPending} data-testid="care-start-make-active">
              {status.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden /> : <UserCheck className="mr-1.5 h-3.5 w-3.5" aria-hidden />}
              Make active
            </Button>
          ) : null}
          {code === 'DISCHARGED' && canStartCare ? (
            <Button size="sm" variant="outline" onClick={() => setReadmitOpen((v) => !v)}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden />
              Re-admit
            </Button>
          ) : null}
          {agreementGate && !agreementGate.met && can('service_users.update') ? (
            <Button size="sm" variant="outline" onClick={() => setAgreementOpen((v) => !v)}>
              Record signed agreement
            </Button>
          ) : null}
        </div>
      </div>

      {!r.terminal && !established ? (
        <div className="mt-4">
          <CareStartGateList gates={shown} serviceUserId={serviceUserId} compact />
        </div>
      ) : null}

      {answerGates.length ? <CareStartAnswers gates={answerGates} serviceUserId={serviceUserId} /> : null}

      {readmitOpen ? (
        <div className="mt-4 space-y-2 rounded-md border border-border p-3">
          <label htmlFor="readmit-reason" className="text-sm font-medium">
            Why is {name} being re-admitted?
          </label>
          <Textarea id="readmit-reason" rows={2} value={readmitReason} onChange={(e) => setReadmitReason(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setReadmitOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={readmitReason.trim().length < 10 || readmit.isPending}
              onClick={() =>
                readmit.mutate(
                  { reason: readmitReason.trim() },
                  {
                    onSuccess: () => {
                      setReadmitOpen(false)
                      setReadmitReason('')
                      toastSuccess(`${name} re-admitted as Pre-admission`)
                    },
                    onError: (e) => toastApiError(e, 'Could not re-admit'),
                  },
                )
              }
            >
              Re-admit as Pre-admission
            </Button>
          </div>
        </div>
      ) : null}

      {agreementOpen ? (
        <div className="mt-4 grid gap-2 rounded-md border border-border p-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
          <label className="text-sm">
            <span className="mb-1 block font-medium">Signed on</span>
            <DateInput value={agreementDate} onChange={(e) => setAgreementDate(e.target.value)} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Reference or where it is kept</span>
            <Input value={agreementRef} onChange={(e) => setAgreementRef(e.target.value)} placeholder="e.g. Documents › Care agreement" />
          </label>
          <Button
            size="sm"
            disabled={agreement.isPending}
            onClick={() =>
              agreement.mutate(
                { ...(agreementDate ? { signedOn: agreementDate } : {}), ...(agreementRef.trim() ? { reference: agreementRef.trim() } : {}) },
                {
                  onSuccess: () => {
                    setAgreementOpen(false)
                    toastSuccess('Signed care agreement recorded')
                  },
                  onError: (e) => toastApiError(e, 'Could not record the agreement'),
                },
              )
            }
          >
            Save
          </Button>
        </div>
      ) : null}

      <CareStartBlockedDialog
        refusal={refusal}
        serviceUserId={serviceUserId}
        action={`make ${name} active`}
        minReasonLength={r.overrideReasonMinLength}
        pending={status.isPending}
        onOverride={(reason) => makeActive(reason)}
        onClose={() => setRefusal(null)}
      />
    </section>
  )
}
