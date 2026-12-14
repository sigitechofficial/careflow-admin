import { Link } from '@tanstack/react-router'
import { History } from 'lucide-react'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import { STAGE_LABELS } from '@/features/crm/crm-labels'
import type { EnquiryStage } from '@/features/crm/types/crm.types'
import type { ServiceUserReferral } from '@/features/service-users/api/service-users.api'

/**
 * A4: every enquiry and referral this person has had, newest first: who referred them, why, the
 * hours asked for and where it stands. A re-referral of someone already in care is linked to their
 * existing record, so it shows here rather than as a second person.
 */
export function ReferralHistoryCard({ referrals }: { referrals: ServiceUserReferral[] | null | undefined }) {
  if (!referrals?.length) return null
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm lg:col-span-2" data-testid="service-user-referral-history">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <History className="h-4 w-4 text-primary" aria-hidden />
        Referrals
        <span className="text-xs font-normal text-muted-foreground">({referrals.length})</span>
      </h2>
      <ul className="mt-3 divide-y divide-border text-sm">
        {referrals.map(r => (
          <li key={r.id} className="py-2" data-testid="service-user-referral">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <Link to="/crm/$enquiryId" params={{ enquiryId: r.id }} className="font-medium text-teal-700 hover:underline">
                {r.reference}
              </Link>
              <span className="text-muted-foreground">
                {r.kind === 'REFERRAL' ? 'Referral' : 'Enquiry'} · {formatOrganisationDate(r.receivedAt)} ·{' '}
                {STAGE_LABELS[r.stage as EnquiryStage] ?? r.stage}
              </span>
              {r.isOrigin ? (
                <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">First referral</span>
              ) : null}
            </div>
            <dl className="mt-1 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-0.5 text-xs">
              <dt className="text-muted-foreground">Referred by</dt>
              <dd>
                {r.referredBy ?? 'Not recorded'}
                {r.referrerRole ? ` · ${r.referrerRole}` : ''}
              </dd>
              <dt className="text-muted-foreground">Reason</dt>
              <dd className="whitespace-pre-line">{r.reason?.trim() || 'Not recorded'}</dd>
              <dt className="text-muted-foreground">Hours asked for</dt>
              <dd>
                {r.hoursPerWeek != null ? `${r.hoursPerWeek} h/week` : 'Not recorded'}
                {r.visitsPerDay != null ? ` · ${r.visitsPerDay} visit${r.visitsPerDay === 1 ? '' : 's'}/day` : ''}
              </dd>
            </dl>
          </li>
        ))}
      </ul>
    </section>
  )
}
