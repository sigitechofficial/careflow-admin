import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import {
  cancelMedicationOrder,
  createMedicationOrder,
  listMedicationOrders,
  receiveMedicationOrder,
  type MedicationOrder,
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

type Closing = { order: MedicationOrder; how: 'receive' | 'cancel' }

function OrderBadge({ order, today }: { order: MedicationOrder; today: string }) {
  if (order.cancelledAt) return <Badge variant="secondary">Cancelled</Badge>
  if (order.receivedOn) return <Badge variant="success">Received</Badge>
  if (order.dueOn.slice(0, 10) < today) return <Badge variant="destructive">Overdue</Badge>
  return <Badge variant="info">Ordered</Badge>
}

/** Meds › Pharmacy orders (M-2): what was ordered, when it is due and when it arrived. */
export function MedicationOrdersTab({ serviceUserId, canEdit }: { serviceUserId: string; canEdit: boolean }) {
  const qc = useQueryClient()
  const today = operationalTodayIso()
  const key = [...serviceUserKeys.detail(serviceUserId), 'medication-orders'] as const
  const q = useQuery({ queryKey: key, queryFn: () => listMedicationOrders(serviceUserId) })
  const meds = useServiceUserMedications(serviceUserId, { includeInactive: true })
  const medicines = meds.data?.rows ?? []
  const name = (id: string) => medicines.find((m) => m.id === id)?.medicationName ?? 'Medicine no longer listed'

  const [adding, setAdding] = React.useState(false)
  const [ids, setIds] = React.useState<string[]>([])
  const [pharmacy, setPharmacy] = React.useState('')
  const [orderedOn, setOrderedOn] = React.useState(today)
  const [dueOn, setDueOn] = React.useState('')
  const [notes, setNotes] = React.useState('')
  const [closing, setClosing] = React.useState<Closing | null>(null)
  const [receivedOn, setReceivedOn] = React.useState(today)
  const [tried, setTried] = React.useState(false)

  const done = async (message: string) => {
    toastSuccess(message)
    setAdding(false)
    setClosing(null)
    await Promise.all([
      qc.invalidateQueries({ queryKey: key }),
      qc.invalidateQueries({ queryKey: medicationKeys.all }),
    ])
  }
  const save = useMutation({
    mutationFn: () =>
      createMedicationOrder(serviceUserId, {
        medicationIds: ids,
        pharmacyName: pharmacy.trim(),
        orderedOn,
        dueOn,
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => done('Order recorded'),
  })
  const close = useMutation({
    mutationFn: ({ order, how }: Closing) =>
      how === 'receive'
        ? receiveMedicationOrder(serviceUserId, order.id, { receivedOn, notes: notes.trim() || undefined })
        : cancelMedicationOrder(serviceUserId, order.id, notes.trim()),
    onSuccess: (_, { how }) => done(how === 'receive' ? 'Order received' : 'Order cancelled'),
  })
  const problem = (e: unknown) =>
    e ? (
      <p className="text-sm text-destructive" role="alert">
        {e instanceof ApiError ? e.message : 'It could not be saved. Try again.'}
      </p>
    ) : null

  const rows = q.data ?? []
  const openAdd = () => {
    save.reset()
    setTried(false)
    setIds([])
    setPharmacy(rows[0]?.pharmacyName ?? '')
    setOrderedOn(today)
    setDueOn('')
    setNotes('')
    setAdding(true)
  }
  const openClose = (order: MedicationOrder, how: Closing['how']) => {
    close.reset()
    setNotes('')
    setReceivedOn(today)
    setClosing({ order, how })
  }
  const dueError = !dueOn
    ? 'Enter the date it is due'
    : dueOn < orderedOn
      ? 'This cannot be before the order date'
      : undefined
  const submit = () => {
    setTried(true)
    if (ids.length && pharmacy.trim().length >= 2 && orderedOn && !dueError) save.mutate()
  }
  const cancelling = closing?.how === 'cancel'

  return (
    <div className="space-y-4" data-testid="medication-orders-tab">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Orders placed with the pharmacy. When one arrives, mark it received here and log each medicine’s quantity under
          Supply & cycles, which is where stock is counted.
        </p>
        {canEdit ? (
          <Button size="sm" onClick={openAdd}>
            <Plus className="mr-1 h-4 w-4" /> Record order
          </Button>
        ) : null}
      </div>
      {q.isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
      {q.isError ? (
        <p className="text-sm text-destructive">The orders could not be loaded. Refresh the page to try again.</p>
      ) : null}
      {q.data && !rows.length ? <p className="text-sm text-muted-foreground">No pharmacy orders recorded.</p> : null}
      {rows.length ? (
        <ul className="divide-y divide-border rounded-md border border-border">
          {rows.map((o) => (
            <li key={o.id} className="space-y-1 p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium">
                  {o.pharmacyName}
                  <OrderBadge order={o} today={today} />
                </span>
                {canEdit && !o.receivedOn && !o.cancelledAt ? (
                  <span className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => openClose(o, 'receive')}>
                      Mark received
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openClose(o, 'cancel')}>
                      Cancel order
                    </Button>
                  </span>
                ) : null}
              </div>
              <p>{o.medicationIds.map(name).join(', ')}</p>
              <p className="text-muted-foreground">
                Ordered {formatOrganisationDate(o.orderedOn)} · Due {formatOrganisationDate(o.dueOn)}
                {o.receivedOn ? ` · Received ${formatOrganisationDate(o.receivedOn)}` : ''}
              </p>
              {o.notes ? <p className="text-muted-foreground">{o.notes}</p> : null}
              {o.receivedNotes ? <p className="text-muted-foreground">On arrival: {o.receivedNotes}</p> : null}
              {o.cancelReason ? <p className="text-muted-foreground">Cancelled: {o.cancelReason}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-w-lg" data-testid="medication-order-dialog">
          <DialogHeader>
            <DialogTitle>Record pharmacy order</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <fieldset className="space-y-1" aria-label="Medicines ordered">
              <p className="text-sm font-medium">Medicines ordered</p>
              <div className="grid max-h-40 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
                {medicines
                  .filter((m) => m.status === 'ACTIVE')
                  .map((m) => (
                    <label key={m.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={ids.includes(m.id)}
                        onChange={(e) => setIds((v) => (e.target.checked ? [...v, m.id] : v.filter((x) => x !== m.id)))}
                      />
                      {m.medicationName}
                    </label>
                  ))}
              </div>
              {tried && !ids.length ? <p className="text-xs text-destructive">Choose at least one medicine</p> : null}
            </fieldset>
            <FormField
              label="Pharmacy"
              htmlFor="order-pharmacy"
              required
              error={tried && pharmacy.trim().length < 2 ? 'Give the pharmacy' : undefined}
            >
              <Input
                id="order-pharmacy"
                maxLength={200}
                value={pharmacy}
                onChange={(e) => setPharmacy(e.target.value)}
              />
            </FormField>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Ordered on" htmlFor="order-ordered" required>
                <DateInput
                  id="order-ordered"
                  max={today}
                  value={orderedOn}
                  onChange={(e) => setOrderedOn(e.target.value)}
                />
              </FormField>
              <FormField label="Due on" htmlFor="order-due" required error={tried ? dueError : undefined}>
                <DateInput id="order-due" min={orderedOn} value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
              </FormField>
            </div>
            <FormField label="Notes" htmlFor="order-notes">
              <Textarea
                id="order-notes"
                rows={2}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </FormField>
            {problem(save.error)}
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button loading={save.isPending} onClick={submit}>
              Save order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(closing)}
        onOpenChange={(o) => {
          if (!o) setClosing(null)
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{cancelling ? 'Cancel order' : 'Mark order received'}</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-3">
            {closing && !cancelling ? (
              <FormField label="Received on" htmlFor="order-received" required>
                <DateInput
                  id="order-received"
                  min={closing.order.orderedOn.slice(0, 10)}
                  max={today}
                  value={receivedOn}
                  onChange={(e) => setReceivedOn(e.target.value)}
                />
              </FormField>
            ) : null}
            <FormField
              label={cancelling ? 'Why it was cancelled' : 'Anything missing or wrong'}
              htmlFor="order-close-notes"
              required={cancelling}
            >
              <Textarea
                id="order-close-notes"
                rows={2}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </FormField>
            {problem(close.error)}
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClosing(null)}>
              Back
            </Button>
            <Button
              disabled={cancelling ? notes.trim().length < 5 : !receivedOn}
              loading={close.isPending}
              onClick={() => closing && close.mutate(closing)}
            >
              {cancelling ? 'Cancel order' : 'Mark received'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
