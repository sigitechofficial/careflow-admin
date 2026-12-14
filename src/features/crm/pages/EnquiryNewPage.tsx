import * as React from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { CrmSectionLayout } from '@/features/crm/components/CrmSectionLayout'
import { EnquiryForm } from '@/features/crm/components/EnquiryForm'
import { OpenEnquiryDecision } from '@/features/crm/components/OpenEnquiryDecision'
import { useAddFurtherReferral, useCreateEnquiry } from '@/features/crm/hooks/useCrm'
import { furtherReferralFrom, openEnquiryConflict } from '@/features/crm/open-enquiry'
import { useGlobalLocationScope } from '@/features/locations/hooks/useGlobalLocationScope'
import type { CreateEnquiryInput, OpenEnquiryMatch } from '@/features/crm/types/crm.types'

export default function EnquiryNewPage() {
  const navigate = useNavigate()
  const create = useCreateEnquiry()
  const addReferral = useAddFurtherReferral()
  const { locationId: headerLocationId } = useGlobalLocationScope()
  const { kind } = useSearch({ strict: false }) as { kind?: 'REFERRAL' }
  // C3: the heading follows the type picked on the form, not only the link that opened it.
  const [formKind, setFormKind] = React.useState<'ENQUIRY' | 'REFERRAL'>(kind === 'REFERRAL' ? 'REFERRAL' : 'ENQUIRY')
  const title = formKind === 'REFERRAL' ? 'New referral' : 'New enquiry'
  // A4b: the person already has an open enquiry; staff decide before anything is saved.
  const [pending, setPending] = React.useState<{ payload: CreateEnquiryInput; matches: OpenEnquiryMatch[] } | null>(null)
  const noticeRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (pending) noticeRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [pending])

  const save = (payload: CreateEnquiryInput) =>
    create.mutate(payload, {
      onSuccess: created => {
        setPending(null)
        toastSuccess(created.kind === 'REFERRAL' ? 'Referral created' : 'Enquiry created')
        navigate({ to: '/crm/$enquiryId', params: { enquiryId: created.id } })
      },
      onError: e => {
        const conflict = openEnquiryConflict(e)
        if (conflict) setPending({ payload, matches: conflict.matches })
        else toastApiError(e, 'Could not save')
      },
    })

  const match = pending?.matches[0]
  return (
    <CrmSectionLayout
      title={title}
      description="Capture a care enquiry from a person or family, or a referral from a professional."
      testId="crm-new-page"
      breadcrumbTail={[{ label: 'Enquiries & Referrals', href: '/crm' }, { label: title }]}
    >
      {pending && match ? (
        <div ref={noticeRef} className="mb-4">
          <OpenEnquiryDecision
            match={match}
            others={pending.matches.slice(1)}
            adding={addReferral.isPending}
            creating={create.isPending}
            onCancel={() => setPending(null)}
            onAdd={() =>
              addReferral.mutate(
                { enquiryId: match.id, body: furtherReferralFrom(pending.payload) },
                {
                  onSuccess: r => {
                    toastSuccess(`Added to ${r.referenceNumber} as a further referral`)
                    navigate({ to: '/crm/$enquiryId', params: { enquiryId: r.enquiryId } })
                  },
                  onError: e => toastApiError(e, 'Could not add the referral'),
                },
              )
            }
            onNotSame={reason => save({ ...pending.payload, notSamePersonReason: reason })}
          />
        </div>
      ) : null}
      <EnquiryForm
        defaultKind={kind}
        onKindChange={setFormKind}
        defaultLocationId={headerLocationId}
        checkDuplicates
        busy={create.isPending}
        onCancel={() => navigate({ to: '/crm' })}
        onSubmit={payload => save(payload)}
      />
    </CrmSectionLayout>
  )
}
