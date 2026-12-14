import * as React from 'react'
import { AlertTriangle, UserRound } from 'lucide-react'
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
import { ukPhoneError } from '@/shared/lib/uk-phone'
import { useRecordQuoteClientPaysReason, useSetQuoteClientPayer } from '@/features/crm/hooks/useQuotations'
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
  // B6: the same UK phone rule as the server.
  const phoneProblem = ukPhoneError(form.phone)
  const complete =
    form.name.trim() &&
    form.relationship.trim() &&
    (form.email.trim() || form.phone.trim()) &&
    form.addressLine1.trim() &&
    form.postcode.trim() &&
    !phoneProblem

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
            <div className="flex flex-col gap-1">
              {field('phone', 'Phone', { inputMode: 'tel', 'aria-invalid': Boolean(phoneProblem) })}
              {phoneProblem ? <span className="text-xs font-medium text-red-600">{phoneProblem}</span> : null}
            </div>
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

/** Someone who approves funding records why the client pays although the enquiry is third-party funded. */
export function ClientPaysReasonDialog({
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
  const save = useRecordQuoteClientPaysReason(enquiryId, detail.quotationId, detail.id)
  const [reason, setReason] = React.useState('')
  React.useEffect(() => {
    if (open) setReason(detail.clientPaysReason?.reason ?? '')
  }, [open, detail.clientPaysReason])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Why the client pays</DialogTitle>
          <DialogDescription>
            The enquiry says a council, the NHS or a direct payment funds this care, but the quote has no such
            funder. Say why the client pays instead (for example: assessed as over the capital threshold). This is
            kept on the quote, the timeline and the audit log.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <textarea
            className="min-h-24 w-full rounded-md border border-input bg-background p-2 text-sm"
            aria-label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={reason.trim().length < 10 || save.isPending}
            onClick={() =>
              save.mutate(reason.trim(), {
                onSuccess: () => {
                  toastSuccess('Reason recorded')
                  onOpenChange(false)
                },
                onError: (e) => toastApiError(e, 'Could not record the reason'),
              })
            }
          >
            Record reason
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** The enquiry is council / NHS / DP funded but the quote has no such payer: say so, and how to fix it. */
export function FundingTypeMismatchNotice({
  detail,
  canRecordReason,
  onRecordReason,
}: {
  detail: QuoteVersionDetail
  canRecordReason: boolean
  onRecordReason: () => void
}) {
  const mismatch = detail.billingReadiness?.blockers.find((b) => b.code === 'FUNDING_TYPE_MISMATCH')
  if (mismatch) {
    return (
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-amber-400/60 bg-amber-50 p-3 text-sm dark:bg-amber-950/30" data-testid="quote-funding-mismatch">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-700" aria-hidden />
          <p className="text-amber-900 dark:text-amber-200">{mismatch.message}</p>
        </div>
        {canRecordReason ? (
          <Button type="button" size="sm" variant="outline" onClick={onRecordReason}>
            Record why the client pays
          </Button>
        ) : null}
      </div>
    )
  }
  if (detail.billingReadiness?.thirdPartyExpected && detail.clientPaysReason) {
    return (
      <p className="rounded-lg border border-border p-3 text-sm text-muted-foreground" data-testid="quote-client-pays-reason">
        Client pays although the enquiry is third-party funded: {detail.clientPaysReason.reason}
        {detail.clientPaysReason.byName ? ` — recorded by ${detail.clientPaysReason.byName}` : ''}
      </p>
    )
  }
  return null
}

/**
 * On the quote's Who pays step: who pays the client share, and anything that stops this quote becoming
 * the person's billing. Recording the payer works on an accepted quote too (it is not a price term).
 */
export function QuoteBillingReadinessPanel({
  enquiryId,
  detail,
  canManage,
  canRecordReason = false,
}: {
  enquiryId: string
  detail: QuoteVersionDetail
  canManage: boolean
  /** crm.manage + service_users.funding.approve */
  canRecordReason?: boolean
}) {
  const [payerOpen, setPayerOpen] = React.useState(false)
  const [reasonOpen, setReasonOpen] = React.useState(false)
  const readiness = detail.billingReadiness
  if (!readiness) return null
  const payer = describeClientPayer(detail.clientPayer)
  const payerBlocker = readiness.blockers.find((b) => b.code === 'CLIENT_PAYER_MISSING')
  return (
    <div className="flex flex-col gap-3" data-testid="quote-billing-readiness">
      <FundingTypeMismatchNotice detail={detail} canRecordReason={canRecordReason} onRecordReason={() => setReasonOpen(true)} />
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
      <ClientPaysReasonDialog enquiryId={enquiryId} detail={detail} open={reasonOpen} onOpenChange={setReasonOpen} />
    </div>
  )
}
