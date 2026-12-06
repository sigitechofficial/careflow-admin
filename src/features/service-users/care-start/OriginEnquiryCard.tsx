import { Link } from '@tanstack/react-router'
import { FileSignature } from 'lucide-react'
import { formatOrganisationDay } from '@/shared/lib/organisation-display-format.store'
import type { ServiceUserOriginEnquiry } from '@/features/service-users/api/service-users.api'

/** RP-10: where this person came from — the enquiry and the accepted quote (or commissioning) that agreed their care. */
export function OriginEnquiryCard({ origin }: { origin: ServiceUserOriginEnquiry | null | undefined }) {
  if (!origin) return null
  const q = origin.acceptedQuote
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm" data-testid="service-user-origin-card">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <FileSignature className="h-4 w-4 text-primary" aria-hidden />
        Origin
      </h2>
      <dl className="mt-3 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">{origin.kind === 'REFERRAL' ? 'Referral' : 'Enquiry'}</dt>
        <dd>
          <Link to="/crm/$enquiryId" params={{ enquiryId: origin.id }} className="font-medium text-teal-700 hover:underline">
            {origin.reference}
          </Link>
          {origin.referringOrganisation ? <span className="text-muted-foreground"> · {origin.referringOrganisation}</span> : null}
        </dd>
        {q ? (
          <>
            <dt className="text-muted-foreground">Accepted quote</dt>
            <dd>
              <Link
                to="/crm/$enquiryId/quotes/$quotationId/$versionId"
                params={{ enquiryId: origin.id, quotationId: q.quotationId, versionId: q.versionId }}
                className="font-medium text-teal-700 hover:underline"
              >
                {q.quotationNumber} V{q.versionNumber}
              </Link>
              <span className="text-muted-foreground">
                {' '}
                · accepted {formatOrganisationDay(q.acceptedAt.slice(0, 10))}
                {q.weeklyTotal != null ? ` · £${q.weeklyTotal.toFixed(2)}/week` : ''}
              </span>
            </dd>
          </>
        ) : null}
        {origin.commissioning ? (
          <>
            <dt className="text-muted-foreground">Commissioned</dt>
            <dd>
              {origin.commissioning.reference}
              {origin.commissioning.commissionedBy ? ` · ${origin.commissioning.commissionedBy}` : ''}
              {origin.commissioning.confirmedOn ? ` · ${formatOrganisationDay(origin.commissioning.confirmedOn.slice(0, 10))}` : ''}
            </dd>
          </>
        ) : null}
      </dl>
    </section>
  )
}
