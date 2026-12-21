import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/data-table'
import { useGlobalLocationScope } from '@/features/locations/hooks/useGlobalLocationScope'
import { useMarCompletion, type MarCompletion } from '@/features/emar/hooks/useEmar'
import {
  EmptyRows,
  FilterChip,
  MedicationPageHeader,
  ServiceUserMedicationLink,
  serviceUserName,
} from '@/features/emar/components/MedicationPageParts'

/** What the completion figure leaves out, in plain words; empty when nothing was. */
export function completionNotCounted(d: MarCompletion): string[] {
  const n = (v: number, one: string, many: string) => (v ? [`${v} ${v === 1 ? one : many}`] : [])
  return [
    ...n(d.notOnVisit, 'dose no visit covered', 'doses no visit covered'),
    ...n(d.familyOrSelf, 'dose given by family or the person', 'doses given by family or the person'),
    ...n(d.noSetTimeMedicines, 'medicine with no set time', 'medicines with no set time'),
    ...n(
      d.unclearMedicines,
      'medicine paused or stopped with no date on record',
      'medicines paused or stopped with no date on record',
    ),
  ]
}

/** M-2: due doses against what is on the MAR, and who has the gaps. */
export default function MarCompletionPage() {
  const [days, setDays] = React.useState(30)
  const { locationId } = useGlobalLocationScope()
  const q = useMarCompletion(locationId, days)
  const d = q.data
  const notCounted = d ? completionNotCounted(d) : []

  return (
    <div className="space-y-5" data-testid="mar-completion-page">
      <MedicationPageHeader
        title="MAR completion"
        description="Doses due on visits compared with what is on the MAR. Doses with no record, and missed doses, count against it."
        illustration="spiral-notepad"
      />
      <div className="flex flex-wrap items-center gap-2">
        {[7, 30, 90].map((v) => (
          <FilterChip key={v} active={days === v} onClick={() => setDays(v)}>
            Last {v} days
          </FilterChip>
        ))}
        {q.isFetching ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Loading" /> : null}
      </div>
      {d ? (
        <div className="rounded-xl border border-border bg-card px-5 py-4 text-sm shadow-sm">
          <p className="font-medium text-foreground">
            {d.percent === null
              ? 'No doses were due on visits in this period.'
              : `${d.percent}% complete: ${d.given + d.notGiven} of ${d.due} due doses recorded.`}
          </p>
          {d.due ? (
            <p className="text-muted-foreground">
              {d.given} given, {d.notGiven} refused, held or not given with a reason, {d.missed} missed, {d.noRecord} with no record.
            </p>
          ) : null}
          {notCounted.length ? <p className="mt-1 text-muted-foreground">Not counted: {notCounted.join(', ')}.</p> : null}
        </div>
      ) : null}
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Service user</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Complete</TableHead>
              <TableHead>Due</TableHead>
              <TableHead>No record</TableHead>
              <TableHead>Missed</TableHead>
              <TableHead>No visit</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isLoading ? (
              <EmptyRows colSpan={8} text="Loading…" />
            ) : q.isError ? (
              <EmptyRows colSpan={8} text="The list could not be loaded. Refresh the page to try again." />
            ) : !d?.people.length ? (
              <EmptyRows colSpan={8} text="No gaps on the MAR in this period." />
            ) : (
              d.people.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <ServiceUserMedicationLink id={p.id}>{serviceUserName(p)}</ServiceUserMedicationLink>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.branch ?? '—'}</TableCell>
                  <TableCell className="tabular-nums">{p.percent === null ? '—' : `${p.percent}%`}</TableCell>
                  <TableCell className="tabular-nums">{p.due}</TableCell>
                  <TableCell className="tabular-nums">{p.noRecord}</TableCell>
                  <TableCell className="tabular-nums">{p.missed}</TableCell>
                  <TableCell className="tabular-nums">{p.notOnVisit}</TableCell>
                  <TableCell className="text-right">
                    <Button asChild size="sm" variant="outline">
                      <Link to="/service-users/$serviceUserId/medication" params={{ serviceUserId: p.id }} search={{ view: 'calendar' }}>
                        Open MAR
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
