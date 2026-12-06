import * as React from 'react'
import { UserRound } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { useSetQuoteClientPayer } from '@/features/crm/hooks/useQuotations'
import type { QuoteClientPayer, QuoteVersionDetail } from '@/features/crm/types/quotation.types'

type Form = Record<keyof QuoteClientPayer, string>

const toForm = (p: Partial<QuoteClientPayer> | null | undefined): Form => ({
  name: p?.name ?? '',
  relationship: p?.relationship ?? '',
  email: p?.email ?? '',
  phone: p?.phone ?? '',
  addressLine1: p?.addressLine1 ?? '',
  addressLine2: p?.addressLine2 ?? '',
  town: p?.town ?? '',
  postcode: p?.postcode ?? '',
})

/** One line saying who pays, for the checklist and the Who pays step. */
export function describeClientPayer(p: QuoteClientPayer): string | null {
  if (!p.name?.trim()) return null
  return [
    `${p.name}${p.relationship ? ` (${p.relationship})` : ''}`,
    p.email || p.phone,
    [p.addressLine1, p.postcode].filter(Boolean).join(', '),
  ]
    .filter(Boolean)
    .join(' · ')
}

/**
 * Record who pays the client share — the paying person or family and their invoice address. On a
 * referral the enquiry contact is the referring professional, so nothing is filled in from it; on a
 * family enquiry the contact can be used as a starting point.
 */
export function ClientPayerDialog({
  enquiryId,
  detail,
  open,
  onOpenChange,
}: {
  enquiryId: string
  detail: QuoteVersionDetail
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const save = useSetQuoteClientPayer(enquiryId, detail.quotationId, detail.id)
  const [form, setForm] = React.useState<Form>(() => toForm(detail.clientPayer))
  React.useEffect(() => {
    if (open) setForm(toForm(detail.clientPayer))
  }, [open, detail.clientPayer])
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const complete =
    form.name.trim() &&
    form.relationship.trim() &&
    (form.email.trim() || form.phone.trim()) &&
    form.addressLine1.trim() &&
    form.postcode.trim()

  const submit = () =>
    save.mutate(
      {
        name: form.name.trim(),
        relationship: form.relationship.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2.trim() || null,
        town: form.town.trim() || null,
        postcode: form.postcode.trim(),
      },
      {
        onSuccess: () => {
          toastSuccess('Payer recorded')
          onOpenChange(false)
        },
        onError: (e) => toastApiError(e, 'Could not record who pays'),
      },
    )

  const field = (k: keyof Form, label: string, props?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <Input value={form[k]} onChange={set(k)} aria-label={label} {...props} />
    </label>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Who pays the client share</DialogTitle>
          <DialogDescription>
            The person or family who receives and pays the invoices. Use &quot;Self&quot; when the person pays
            for themselves. A referrer or social worker is not the payer.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3">
          {detail.suggestedClientPayer && !form.name.trim() ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => setForm((f) => ({ ...f, ...toForm({ ...detail.suggestedClientPayer }), addressLine1: f.addressLine1, addressLine2: f.addressLine2, town: f.town, postcode: f.postcode }))}
            >
              Use the enquiry contact ({detail.suggestedClientPayer.name})
            </Button>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            {field('name', 'Name')}
            {field('relationship', 'Relationship (Self, Daughter, Deputy…)')}
            {field('email', 'Email', { type: 'email' })}
            {field('phone', 'Phone')}
          </div>
          <p className="text-sm font-medium">Invoice address</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {field('addressLine1', 'Address line 1')}
            {field('addressLine2', 'Address line 2')}
            {field('town', 'Town')}
            {field('postcode', 'Postcode')}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={submit} disabled={!complete || save.isPending}>
            Save payer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * On the quote's Who pays step: who pays the client share, and anything that stops this quote becoming
 * the person's billing. Recording the payer works on an accepted quote too (it is not a price term).
 */
export function QuoteBillingReadinessPanel({
  enquiryId,
  detail,
  canManage,
}: {
  enquiryId: string
  detail: QuoteVersionDetail
  canManage: boolean
}) {
  const [payerOpen, setPayerOpen] = React.useState(false)
  const readiness = detail.billingReadiness
  if (!readiness) return null
  const payer = describeClientPayer(detail.clientPayer)
  const payerBlocker = readiness.blockers.find((b) => b.code === 'CLIENT_PAYER_MISSING')
  return (
    <div className="flex flex-col gap-3" data-testid="quote-billing-readiness">
      {readiness.clientShare ? (
        <div
          className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3 text-sm ${
            payerBlocker ? 'border-amber-400/60 bg-amber-50 dark:bg-amber-950/30' : 'border-border'
          }`}
        >
          <div className="flex items-start gap-2">
            <UserRound className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden />
            <div>
              <p className="font-medium">Who pays the client share</p>
              <p className="text-muted-foreground" data-testid="quote-client-payer">
                {payer ?? 'Not recorded — needed before the service user can be created.'}
              </p>
              {payerBlocker?.missing?.length && payer ? (
                <p className="text-amber-800 dark:text-amber-300">Still needed: {payerBlocker.missing.join(', ')}.</p>
              ) : null}
            </div>
          </div>
          {canManage ? (
            <Button type="button" size="sm" variant={payer ? 'outline' : 'default'} onClick={() => setPayerOpen(true)}>
              {payer ? 'Change payer' : 'Record who pays'}
            </Button>
          ) : null}
        </div>
      ) : null}
      <ClientPayerDialog enquiryId={enquiryId} detail={detail} open={payerOpen} onOpenChange={setPayerOpen} />
    </div>
  )
}
