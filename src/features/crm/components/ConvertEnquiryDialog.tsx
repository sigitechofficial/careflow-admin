import * as React from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Loader2, UserPlus } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { DateInput } from '@/shared/ui/date-time-input'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { ApiError } from '@/shared/api/api-client'
import { toastApiError, toastSuccess, toastWarning } from '@/shared/lib/toast'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import { useConvertEnquiry } from '@/features/crm/hooks/useCrm'
import { useEnquiryQuotations } from '@/features/crm/hooks/useQuotations'
import { CareStartBlockedDialog } from '@/features/service-users/care-start/CareStartBlockedDialog'
import { careStartRefusal, type CareStartRefusal } from '@/features/service-users/care-start/care-start.types'
import type { Enquiry } from '@/features/crm/types/crm.types'
import { useEnquiryDuplicatePrompt } from '@/features/crm/components/EnquiryDuplicatePerson'

const fmtDate = (iso: string | null) => (iso ? formatOrganisationDate(iso) : '—')
const newKey = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`)

/**
 * RP-10: the one "Convert to service user" flow, launched from the enquiry (Mark as won / Create
 * service user), a board drop on Won and the quote page. The server needs the agreement — the
 * accepted quote, or for a council / NHS commissioned package the commissioning confirmation — and
 * creates (or links) the person as Pre-admission with the same details every time, marks the enquiry
 * Won and carries the quote into billing. "Make active now" applies the care-start checks (RP-12).
 * Afterwards the person's record opens on their onboarding view.
 */
export function ConvertEnquiryDialog({
  enquiry,
  open,
  onClose,
  quotationVersionId,
}: {
  enquiry: Enquiry
  open: boolean
  onClose: () => void
  /** From the quote page: convert from this accepted version. */
  quotationVersionId?: string
}) {
  const navigate = useNavigate()
  const convert = useConvertEnquiry(enquiry.id)
  const quotations = useEnquiryQuotations(open ? enquiry.id : undefined)
  const [key, setKey] = React.useState(newKey)
  const [activate, setActivate] = React.useState(false)
  const [withPackage, setWithPackage] = React.useState(true)
  const [reference, setReference] = React.useState('')
  const [commissionedBy, setCommissionedBy] = React.useState('')
  const [confirmedOn, setConfirmedOn] = React.useState('')
  const [refusal, setRefusal] = React.useState<CareStartRefusal | null>(null)
  React.useEffect(() => {
    if (open) {
      setKey(newKey())
      setActivate(false)
      setRefusal(null)
      setCommissionedBy(enquiry.referringOrganisation ?? '')
    }
  }, [open, enquiry.referringOrganisation])

  const accepted = React.useMemo(() => {
    const rows = (quotations.data?.quotations ?? []).flatMap((q) =>
      q.versions.filter((v) => v.status === 'ACCEPTED').map((v) => ({ q, v })),
    )
    // RP-06: the enquiry's one accepted quote is the agreement (the server enforces it).
    const wanted = quotationVersionId ?? enquiry.acceptedQuotationVersionId ?? null
    return wanted ? rows.find((r) => r.v.id === wanted) ?? null : rows[0] ?? null
  }, [quotations.data, quotationVersionId, enquiry.acceptedQuotationVersionId])
  const alreadyCommissioned = Boolean(enquiry.commissioning)
  const needsCommissioning = !accepted && !alreadyCommissioned
  const missingBranch = !enquiry.locationId
  const linked = Boolean(enquiry.convertedServiceUserId)
  const blocked = missingBranch || (needsCommissioning && reference.trim().length < 3) || quotations.isLoading

  // A4: a likely existing person is offered for linking before a second record is made.
  const duplicates = useEnquiryDuplicatePrompt(enquiry.id)
  const [confirmedDuplicate, setConfirmedDuplicate] = React.useState(false)
  React.useEffect(() => {
    if (open) setConfirmedDuplicate(false)
  }, [open])
  const submit = (overrideReason?: string, confirmDuplicate = confirmedDuplicate) =>
    convert.mutate(
      {
        body: {
          ...(accepted ? { quotationVersionId: accepted.v.id, createCarePackage: withPackage } : {}),
          ...(needsCommissioning
            ? {
                commissioning: {
                  reference: reference.trim(),
                  ...(commissionedBy.trim() ? { commissionedBy: commissionedBy.trim() } : {}),
                  ...(confirmedOn ? { confirmedOn } : {}),
                },
              }
            : {}),
          activate,
          ...(overrideReason ? { overrideReason } : {}),
          ...(confirmDuplicate ? { confirmDuplicate: true } : {}),
        },
        idempotencyKey: overrideReason ? newKey() : key,
      },
      {
        onSuccess: (r) => {
          setRefusal(null)
          toastSuccess(
            r.activated ? 'Converted — the person is now active' : 'Converted — the person is in onboarding (Pre-admission)',
            r.readiness && !r.activated && r.readiness.blocking.length
              ? `${r.readiness.blocking.length} care-start check${r.readiness.blocking.length === 1 ? '' : 's'} to complete before care starts.`
              : undefined,
          )
          if (r.carePackage?.error) toastWarning('The draft care package was not made', r.carePackage.error)
          const summary = r.billing && 'summary' in r.billing ? r.billing.summary : null
          const issue = summary?.fundingNotCarried ?? summary?.issues[0]
          if (issue) toastWarning('Check the Funding tab', issue)
          onClose()
          navigate({ to: '/service-users/$serviceUserId/view', params: { serviceUserId: r.serviceUserId } })
        },
        onError: (e) => {
          const refused = careStartRefusal(e)
          if (refused) return setRefusal(refused)
          if (
            duplicates.handle(e, (confirm) => {
              if (confirm) setConfirmedDuplicate(true)
              submit(overrideReason, confirm)
            })
          )
            return
          if (e instanceof ApiError && e.status === 409) setKey(newKey())
          toastApiError(e, 'Could not convert the enquiry')
        },
      },
    )

  const contactLabel = enquiry.kind === 'REFERRAL' ? 'Referrer (professional contact)' : 'Family contact'
  const rows: { label: string; value: string }[] = [
    { label: 'Name', value: `${enquiry.firstName} ${enquiry.lastName}`.trim() },
    { label: 'Date of birth', value: fmtDate(enquiry.dateOfBirth) },
    { label: 'Address', value: [enquiry.addressLine, enquiry.postcode].filter(Boolean).join(', ') || '—' },
    { label: 'Branch', value: enquiry.locationName ?? '—' },
    { label: 'Funding type', value: enquiry.fundingTypeName ?? '—' },
    {
      label: contactLabel,
      value:
        [
          enquiry.contactName,
          enquiry.kind === 'REFERRAL' ? enquiry.referringOrganisation && `· ${enquiry.referringOrganisation}` : enquiry.contactRelationship && `(${enquiry.contactRelationship})`,
        ]
          .filter(Boolean)
          .join(' ') || '—',
    },
  ]

  return (
    <>
      <Dialog open={open && !refusal && !duplicates.open} onOpenChange={(o) => !o && !convert.isPending && onClose()}>
        <DialogContent size="lg" data-testid="convert-enquiry-dialog">
          <DialogHeader>
            <DialogTitle>Convert to service user</DialogTitle>
            <DialogDescription>
              {linked
                ? 'This enquiry already has its person (made for the assessment). Converting marks it Won, links the agreement and carries the quote into billing.'
                : 'Creates the person from this enquiry, marks it Won and carries the agreed quote into billing. They start in onboarding (Pre-admission) unless you make them active now.'}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2 text-sm">
              {rows.map((r) => (
                <React.Fragment key={r.label}>
                  <dt className="text-muted-foreground">{r.label}</dt>
                  <dd className="font-medium">{r.value}</dd>
                </React.Fragment>
              ))}
            </dl>

            <div className="rounded-md border border-border p-3 text-sm">
              <p className="font-medium">Agreement</p>
              {quotations.isLoading ? (
                <p className="text-muted-foreground">Checking the quotes…</p>
              ) : accepted ? (
                <>
                  <p className="text-muted-foreground">
                    Accepted quote {accepted.q.quotationNumber} V{accepted.v.versionNumber} (£{accepted.v.weeklyTotal.toFixed(2)}/week).
                  </p>
                  <label className="mt-2 flex items-center gap-2">
                    <input type="checkbox" checked={withPackage} onChange={(e) => setWithPackage(e.target.checked)} />
                    Create the draft care package from the quote
                  </label>
                </>
              ) : alreadyCommissioned ? (
                <p className="text-muted-foreground">Commissioning confirmed: {enquiry.commissioning!.reference}.</p>
              ) : enquiry.commissioningAllowed === false ? (
                <p className="mt-1 text-muted-foreground" data-testid="convert-needs-quote">
                  {enquiry.fundingTypeName ?? 'This funding type'} is paid by the person or their family, so it is won from
                  their accepted quote. Accept a quote on the Quotes tab first.
                </p>
              ) : (
                <div className="mt-2 space-y-2" data-testid="convert-commissioning">
                  <p className="text-muted-foreground">
                    No accepted quote. For a council or NHS commissioned package, record their confirmation; for a private client, accept a quote first.
                  </p>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium">Commissioner&apos;s reference (required)</span>
                    <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. care package or order number" />
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium">Commissioned by</span>
                      <Input value={commissionedBy} onChange={(e) => setCommissionedBy(e.target.value)} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium">Confirmed on</span>
                      <DateInput value={confirmedOn} onChange={(e) => setConfirmedOn(e.target.value)} />
                    </label>
                  </div>
                </div>
              )}
            </div>

            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={activate} onChange={(e) => setActivate(e.target.checked)} data-testid="convert-activate" />
              <span>
                Make them active now
                <span className="block text-xs text-muted-foreground">
                  Only when the care-start checks are met (approved assessment, funding, charge card), or a manager overrides them.
                </span>
              </span>
            </label>

            {missingBranch && (
              <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
                Set the branch on the enquiry before converting.
              </p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={onClose} disabled={convert.isPending}>
              Cancel
            </Button>
            <Button onClick={() => submit()} disabled={blocked || convert.isPending} data-testid="convert-submit">
              {convert.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <UserPlus className="mr-2 h-4 w-4" aria-hidden />}
              Convert to service user
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <CareStartBlockedDialog
        refusal={refusal}
        serviceUserId={enquiry.convertedServiceUserId ?? undefined}
        action={`make ${enquiry.firstName} active`}
        pending={convert.isPending}
        onOverride={(reason) => submit(reason)}
        onClose={() => setRefusal(null)}
      />
      {duplicates.prompt}
    </>
  )
}
