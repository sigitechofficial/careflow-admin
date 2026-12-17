import * as React from 'react'
import { Button } from '@/shared/ui/button'
import { Textarea } from '@/shared/ui/form-field'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { CARE_START_QUESTIONS } from './care-start-questions'
import type { CareStartGate } from './care-start.types'
import { useRecordCareStartAnswer } from './useCareStart'

/** SET-2: records the answers the Mental Health Act, restraint and medicine list checks ask for. */
export function CareStartAnswers({ gates, serviceUserId }: { gates: CareStartGate[]; serviceUserId: string }) {
  // A person with a medicine list needs no "takes none" record.
  const shown = gates.filter((g) => CARE_START_QUESTIONS[g.code] && (g.code !== 'MEDICINE_LIST' || !g.met))
  if (!shown.length) return null
  return (
    <ul className="mt-4 divide-y divide-border rounded-md border border-border" data-testid="care-start-answers">
      {shown.map((g) => (
        <AnswerRow key={g.code} gate={g} serviceUserId={serviceUserId} />
      ))}
    </ul>
  )
}

function AnswerRow({ gate, serviceUserId }: { gate: CareStartGate; serviceUserId: string }) {
  const q = CARE_START_QUESTIONS[gate.code]!
  const record = useRecordCareStartAnswer(serviceUserId)
  const [changing, setChanging] = React.useState(false)
  const [saidYes, setSaidYes] = React.useState(false)
  const [details, setDetails] = React.useState('')
  const detailsId = React.useId()

  const save = (answer: boolean) =>
    record.mutate(
      { topic: q.topic, answer, ...(answer ? { details: details.trim() } : {}) },
      {
        onSuccess: () => {
          setChanging(false)
          setSaidYes(false)
          setDetails('')
          toastSuccess('Recorded')
        },
        onError: (e) => toastApiError(e, 'Could not record this'),
      },
    )

  if (gate.met && !changing) {
    return (
      <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
        <span className="min-w-0 break-words">{gate.detail}</span>
        <Button size="sm" variant="ghost" onClick={() => setChanging(true)}>
          Change
        </Button>
      </li>
    )
  }

  return (
    <li className="space-y-2 px-3 py-2.5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 flex-1">{q.question}</span>
        <span className="flex gap-2">
          <Button size="sm" variant="outline" disabled={record.isPending} onClick={() => save(false)}>
            {q.no}
          </Button>
          {q.yes ? (
            <Button size="sm" variant="outline" aria-expanded={saidYes} disabled={record.isPending} onClick={() => setSaidYes(true)}>
              {q.yes}
            </Button>
          ) : null}
          {changing ? (
            <Button size="sm" variant="ghost" onClick={() => setChanging(false)}>
              Cancel
            </Button>
          ) : null}
        </span>
      </div>
      {saidYes ? (
        <div className="space-y-2">
          <label htmlFor={detailsId} className="block font-medium">
            {q.detailsLabel}
          </label>
          <Textarea id={detailsId} rows={2} maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} />
          <div className="flex justify-end">
            <Button size="sm" disabled={!details.trim() || record.isPending} onClick={() => save(true)}>
              Save
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  )
}
