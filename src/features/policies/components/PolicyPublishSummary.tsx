import { formatPolicyDate, summariseLink } from '@/features/policies/policy-format'
import { PolicyPublishAcknowledgementNote } from '@/features/policies/components/PolicyPublishAcknowledgementNote'
import type { PolicyLink, PolicyLinkInput } from '@/features/policies/types/policy.types'

export function PolicyPublishSummary({
  title,
  reference,
  effectiveDate,
  links,
  policyId,
  hasKeyPoints,
}: {
  title: string
  reference: string
  effectiveDate?: string | null
  links?: Array<PolicyLink | PolicyLinkInput>
  /** When set, shows how many staff will need to read and acknowledge it (if the version requires it). */
  policyId?: string
  /** False: warn that the version has no key points for staff (publishing is still allowed). */
  hasKeyPoints?: boolean
}) {
  const areas =
    links?.length ? links.map(link => summariseLink(link)).join('; ') : 'None'

  const summary = (
    <dl className="grid gap-3 text-sm sm:grid-cols-2" data-testid="policy-publish-summary">
      <div>
        <dt className="text-xs uppercase tracking-wide text-muted-foreground">Policy title</dt>
        <dd className="mt-0.5 font-medium">{title}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase tracking-wide text-muted-foreground">Reference</dt>
        <dd className="mt-0.5 font-mono text-xs">{reference}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase tracking-wide text-muted-foreground">Effective date</dt>
        <dd className="mt-0.5">{formatPolicyDate(effectiveDate)}</dd>
      </div>
      <div className="sm:col-span-2">
        <dt className="text-xs uppercase tracking-wide text-muted-foreground">Linked CareFlow areas</dt>
        <dd className="mt-0.5">{areas}</dd>
      </div>
    </dl>
  )
  const keyPointsWarning =
    hasKeyPoints === false ? (
      <p
        className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
        role="status"
        data-testid="policy-publish-no-key-points"
      >
        This policy has no key points for staff. Carers will see the complete policy first in the app. You can still
        publish it.
      </p>
    ) : null
  if (!policyId && !keyPointsWarning) return summary
  return (
    <div className="space-y-3">
      {summary}
      {keyPointsWarning}
      {policyId ? <PolicyPublishAcknowledgementNote policyId={policyId} /> : null}
    </div>
  )
}
