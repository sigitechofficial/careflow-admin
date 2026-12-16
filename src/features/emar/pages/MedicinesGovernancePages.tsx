import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { FormField } from '@/shared/ui/form-field'
import { Input } from '@/shared/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/data-table'
import { ApiError } from '@/shared/api/api-client'
import { toastSuccess } from '@/shared/lib/toast'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import { useAuthStore } from '@/features/auth/store'
import { useGlobalLocationScope } from '@/features/locations/hooks/useGlobalLocationScope'
import { recordStockCount } from '@/features/service-users/api/medicines-governance.api'
import {
  medicationKeys,
  useControlledDrugs,
  useCovertAgreements,
  usePharmacyOrders,
  type ControlledDrug,
} from '@/features/emar/hooks/useEmar'
import {
  EmptyRows,
  MedicationPageHeader,
  ServiceUserMedicationLink,
  serviceUserName,
} from '@/features/emar/components/MedicationPageParts'

type ListItem = {
  id: string
  serviceUserId: string
  firstName: string | null
  lastName: string | null
  branch: string | null
}

/** One list: header, person and branch columns, and the loading, error and empty lines all three pages share. */
function ListPage<T extends ListItem>({
  testId,
  title,
  description,
  illustration,
  columns,
  q,
  empty,
  row,
  children,
}: {
  testId: string
  title: string
  description: string
  illustration: string
  /** After Service user and Branch, and before Action. */
  columns: string[]
  q: { data?: { items: T[] }; isLoading: boolean; isError: boolean }
  empty: string
  row: (item: T) => React.ReactNode
  children?: React.ReactNode
}) {
  const span = columns.length + 3
  return (
    <div className="space-y-5" data-testid={testId}>
      <MedicationPageHeader title={title} description={description} illustration={illustration} />
      {children}
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Service user</TableHead>
              <TableHead>Branch</TableHead>
              {columns.map((c) => (
                <TableHead key={c}>{c}</TableHead>
              ))}
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isLoading ? (
              <EmptyRows colSpan={span} text="Loading…" />
            ) : q.isError ? (
              <EmptyRows colSpan={span} text="The list could not be loaded. Refresh the page to try again." />
            ) : !q.data?.items.length ? (
              <EmptyRows colSpan={span} text={empty} />
            ) : (
              q.data.items.map((i) => (
                <TableRow key={i.id}>
                  <TableCell>
                    <ServiceUserMedicationLink id={i.serviceUserId}>{serviceUserName(i)}</ServiceUserMedicationLink>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{i.branch ?? '—'}</TableCell>
                  {row(i)}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function OpenTab({ id, view, children }: { id: string; view: 'covert' | 'orders'; children: React.ReactNode }) {
  return (
    <TableCell className="text-right">
      <Button asChild size="sm" variant="outline">
        <Link to="/service-users/$serviceUserId/medication" params={{ serviceUserId: id }} search={{ view }}>
          {children}
        </Link>
      </Button>
    </TableCell>
  )
}

const COVERT_STATE = {
  NO_AGREEMENT: ['destructive', 'No agreement'],
  OVERDUE: ['destructive', 'Review overdue'],
  DUE_SOON: ['warning', 'Review due soon'],
  OK: ['success', 'In force'],
} as const

export function CovertAgreementsPage() {
  const { locationId } = useGlobalLocationScope()
  const q = useCovertAgreements(locationId)
  return (
    <ListPage
      testId="covert-agreements-page"
      title="Covert medicines"
      description="Agreements to give a medicine covertly, by review date, and packs marked covert with no agreement recorded."
      illustration="test-tube"
      columns={['Medicine or pack', 'Decision', 'Review', 'Status']}
      q={q}
      empty="No covert medication agreements in this branch."
      row={(a) => (
        <>
          <TableCell>{a.medicine}</TableCell>
          <TableCell className="tabular-nums">{a.decisionDate ? formatOrganisationDate(a.decisionDate) : '—'}</TableCell>
          <TableCell className="tabular-nums">{a.reviewDate ? formatOrganisationDate(a.reviewDate) : '—'}</TableCell>
          <TableCell>
            <Badge variant={COVERT_STATE[a.state][0]} size="sm">
              {COVERT_STATE[a.state][1]}
            </Badge>
          </TableCell>
          <OpenTab id={a.serviceUserId} view="covert">
            {a.state === 'NO_AGREEMENT' ? 'Record decision' : 'Open'}
          </OpenTab>
        </>
      )}
    />
  )
}

export function PharmacyOrdersPage() {
  const { locationId } = useGlobalLocationScope()
  const q = usePharmacyOrders(locationId)
  return (
    <ListPage
      testId="pharmacy-orders-page"
      title="Pharmacy orders"
      description="Orders not yet received, the most overdue first. Record a new order on the person's Pharmacy orders tab."
      illustration="outbox-tray"
      columns={['Medicines', 'Pharmacy', 'Ordered', 'Due']}
      q={q}
      empty="No pharmacy orders are outstanding."
      row={(o) => (
        <>
          <TableCell className="max-w-[280px]">{o.medicines.join(', ')}</TableCell>
          <TableCell>{o.pharmacyName}</TableCell>
          <TableCell className="tabular-nums">{formatOrganisationDate(o.orderedOn)}</TableCell>
          <TableCell className="tabular-nums">
            {formatOrganisationDate(o.dueOn)}{' '}
            {o.overdue ? (
              <Badge variant="destructive" size="sm">
                Overdue
              </Badge>
            ) : null}
          </TableCell>
          <OpenTab id={o.serviceUserId} view="orders">
            Open
          </OpenTab>
        </>
      )}
    />
  )
}

function CountDialog({ drug, onClose }: { drug: ControlledDrug; onClose: () => void }) {
  const qc = useQueryClient()
  const [counted, setCounted] = React.useState('')
  const [witness, setWitness] = React.useState('')
  const [reason, setReason] = React.useState('')
  const save = useMutation({
    mutationFn: () =>
      recordStockCount(drug.serviceUserId, drug.id, {
        countedQuantity: Number(counted),
        witnessName: witness.trim(),
        reason: reason.trim(),
      }),
    onSuccess: async () => {
      toastSuccess('Count recorded')
      await qc.invalidateQueries({ queryKey: medicationKeys.all })
      onClose()
    },
  })
  const valid = /^\d+(\.\d{1,2})?$/.test(counted.trim())
  const differs = valid && drug.balance !== null && Number(counted) !== drug.balance
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose()
      }}
    >
      <DialogContent className="max-w-md" data-testid="stock-count-dialog">
        <DialogHeader>
          <DialogTitle>Record stock count</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <p className="text-sm">
            {drug.medicine} for {serviceUserName(drug)}.{' '}
            {drug.balance === null
              ? 'There is no running balance yet; this count starts it.'
              : `The register says ${drug.balance}.`}
          </p>
          <FormField label="Units counted" htmlFor="count-units" required>
            <Input id="count-units" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} />
          </FormField>
          {differs ? (
            <p className="text-sm text-amber-700 dark:text-amber-300" role="status">
              This is different from the register. Say what you found, and report it as an incident if it cannot be
              explained.
            </p>
          ) : null}
          <FormField label="Witness" htmlFor="count-witness" required>
            <Input id="count-witness" maxLength={200} value={witness} onChange={(e) => setWitness(e.target.value)} />
          </FormField>
          <FormField
            label="Note"
            htmlFor="count-note"
            required
            hint="At least 10 characters, for example: weekly count, all correct."
          >
            <Input id="count-note" maxLength={400} value={reason} onChange={(e) => setReason(e.target.value)} />
          </FormField>
          {save.error ? (
            <p className="text-sm text-destructive" role="alert">
              {save.error instanceof ApiError ? save.error.message : 'It could not be saved. Try again.'}
            </p>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!valid || witness.trim().length < 2 || reason.trim().length < 10}
            loading={save.isPending}
            onClick={() => save.mutate()}
          >
            Save count
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ControlledDrugsPage() {
  const { locationId } = useGlobalLocationScope()
  const q = useControlledDrugs(locationId)
  const [counting, setCounting] = React.useState<ControlledDrug | null>(null)
  const canCount = useAuthStore((s) =>
    ((s.user?.permissions ?? []) as string[]).some(
      (p) => p === 'service_users.medications.update' || p === 'service_users.medications.create',
    ),
  )
  const noInterval = Boolean(q.data?.items.length && !q.data.counts.withInterval)
  return (
    <ListPage
      testId="controlled-drugs-page"
      title="Controlled drugs"
      description="Each controlled drug with its running balance, its last stock count and when the next count is due."
      illustration="locked"
      columns={['Medicine', 'Balance', 'Last count', 'Next count']}
      q={q}
      empty="No active controlled drugs in this branch."
      row={(d) => (
        <>
          <TableCell>{d.medicine}</TableCell>
          <TableCell className="tabular-nums">{d.balance ?? '—'}</TableCell>
          <TableCell className="tabular-nums">
            {d.lastCountedAt ? formatOrganisationDate(d.lastCountedAt) : 'Never'}{' '}
            {d.lastDifference ? (
              <Badge variant="warning" size="sm">
                {d.lastDifference > 0 ? `${d.lastDifference} over` : `${-d.lastDifference} short`}
              </Badge>
            ) : null}
          </TableCell>
          <TableCell className="tabular-nums">
            {d.dueOn ? formatOrganisationDate(d.dueOn) : '—'}{' '}
            {d.countDue ? (
              <Badge variant="destructive" size="sm">
                Due
              </Badge>
            ) : null}
          </TableCell>
          <TableCell className="text-right">
            {canCount ? (
              <Button size="sm" variant="outline" onClick={() => setCounting(d)}>
                Record count
              </Button>
            ) : null}
          </TableCell>
        </>
      )}
    >
      {noInterval ? (
        <p className="rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          No count is shown as due until you choose how often to count, in the care policies under Settings › General
          (Medicines › Count controlled drugs every).
        </p>
      ) : null}
      {counting ? <CountDialog drug={counting} onClose={() => setCounting(null)} /> : null}
    </ListPage>
  )
}
