import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/shared/api/api-client'
import type { EnquiryMergeCard } from '@/features/crm/types/crm.types'

const { navigate, merge } = vi.hoisted(() => ({ navigate: vi.fn(), merge: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useNavigate: () => navigate,
}))
vi.mock('@/features/crm/hooks/useCrm', () => ({
  useMergeEnquiry: () => ({ mutate: merge, isPending: false }),
  usePossibleDuplicates: () => ({ data: undefined }),
}))

import { OpenEnquiryDecision } from '@/features/crm/components/OpenEnquiryDecision'
import { MergeEnquiriesDialog } from '@/features/crm/components/EnquiryMergeParts'
import { furtherReferralFrom, openEnquiryConflict } from '@/features/crm/open-enquiry'

const match = { id: 'e6', referenceNumber: 'ENQ-2026-0006', stage: 'ASSESSMENT', openedAt: '2026-12-14T10:00:00.000Z', match: 'Same name and date of birth' }

describe('A4b: "this person\'s referral is already in our system"', () => {
  beforeEach(() => vi.clearAllMocks())

  it('names the open enquiry and offers Add to this referral', async () => {
    const onAdd = vi.fn()
    render(<OpenEnquiryDecision match={match} onAdd={onAdd} onNotSame={vi.fn()} />)
    const box = screen.getByTestId('open-enquiry-decision')
    expect(box).toHaveTextContent(/This person's referral is already in our system: ENQ-2026-0006, opened .+, stage Assessment\./)
    await userEvent.click(screen.getByRole('button', { name: 'Add to this referral' }))
    expect(onAdd).toHaveBeenCalled()
  })

  it('"Not the same person" needs a reason before a new enquiry is made', async () => {
    const onNotSame = vi.fn()
    render(<OpenEnquiryDecision match={match} onAdd={vi.fn()} onNotSame={onNotSame} />)
    await userEvent.click(screen.getByRole('button', { name: 'Not the same person' }))
    const create = screen.getByRole('button', { name: 'Create a new enquiry' })
    expect(create).toBeDisabled()
    await userEvent.type(screen.getByTestId('open-enquiry-not-same-reason'), 'Abeeha test: her sister, other address')
    await userEvent.click(create)
    expect(onNotSame).toHaveBeenCalledWith('Abeeha test: her sister, other address')
  })

  it('reads the API refusal and keeps only the referral part of the form for Add to this referral', () => {
    const err = new ApiError('x', 409, { code: 'OPEN_ENQUIRY_EXISTS', message: 'm', matches: [match] })
    expect(openEnquiryConflict(err)?.matches[0].referenceNumber).toBe('ENQ-2026-0006')
    expect(openEnquiryConflict(new ApiError('x', 409, { code: 'OTHER' }))).toBeNull()
    expect(
      furtherReferralFrom({
        firstName: 'Abeeha',
        lastName: 'Journey',
        kind: 'REFERRAL',
        referringOrganisation: 'Abeeha test GP',
        needs: 'more help',
        hoursPerWeek: 7,
        postcode: 'SE10 9AA',
      } as never),
    ).toEqual({ kind: 'REFERRAL', referringOrganisation: 'Abeeha test GP', needs: 'more help', hoursPerWeek: 7 })
  })
})

const card = (over: Partial<EnquiryMergeCard>): EnquiryMergeCard => ({
  id: 'e',
  referenceNumber: 'ENQ',
  kind: 'REFERRAL',
  stage: 'NEW',
  name: 'Abeeha Journey',
  dateOfBirth: '1941-03-12',
  postcode: null,
  nhsNumber: null,
  referredBy: null,
  referrerRole: null,
  source: 'OTHER',
  reason: null,
  hoursPerWeek: null,
  visitsPerDay: null,
  receivedAt: null,
  createdAt: '2026-12-01T09:00:00.000Z',
  nextFollowUpAt: null,
  assessmentAt: null,
  quotes: [],
  serviceUser: null,
  assessment: null,
  activityCount: 0,
  furtherReferralCount: 0,
  ...over,
})

describe('A4b: merging two open duplicates', () => {
  beforeEach(() => vi.clearAllMocks())
  const older = card({ id: 'e5', referenceNumber: 'ENQ-2026-0005', createdAt: '2026-12-01T09:00:00.000Z', referredBy: 'Abeeha test council', hoursPerWeek: 14 })
  const newer = card({
    id: 'e6',
    referenceNumber: 'ENQ-2026-0006',
    createdAt: '2026-12-14T09:00:00.000Z',
    quotes: [{ quotationNumber: 'Q-0009', versionNumber: 1, status: 'DRAFT', weeklyTotal: 300, accepted: false }],
  })

  it('shows both side by side, keeps the earlier one by default, and the choice can be changed', async () => {
    merge.mockImplementation((_: unknown, o: { onSuccess: (r: object) => void }) =>
      o.onSuccess({ keptId: 'e6', keptReference: 'ENQ-2026-0006', mergedId: 'e5', mergedReference: 'ENQ-2026-0005', moved: {} }),
    )
    render(<MergeEnquiriesDialog current={newer} other={older} onClose={vi.fn()} />)
    const table = screen.getByTestId('enquiry-merge-compare')
    expect(table).toHaveTextContent('Abeeha test council')
    expect(table).toHaveTextContent('Q-0009 V1 draft')
    expect(screen.getByRole('button', { name: /Merge into ENQ-2026-0005/ })).toBeInTheDocument()

    await userEvent.click(screen.getByTestId('enquiry-merge-keep-ENQ-2026-0006'))
    await userEvent.click(screen.getByRole('button', { name: /Merge into ENQ-2026-0006/ }))
    expect(merge).toHaveBeenCalledWith({ keepId: 'e6', mergeId: 'e5' }, expect.anything())
    expect(navigate).toHaveBeenCalledWith({ to: '/crm/$enquiryId', params: { enquiryId: 'e6' } })
  })

  it('two different service users are not merged here', () => {
    render(
      <MergeEnquiriesDialog
        current={card({ ...newer, serviceUser: { id: 'su1', name: 'Abeeha Journey', statusName: 'Active' } })}
        other={card({ ...older, serviceUser: { id: 'su2', name: 'Abeeha Journey', statusName: 'Pre-admission' } })}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByTestId('enquiry-merge-two-people')).toHaveTextContent('Merging service users is a separate job')
    expect(screen.getByTestId('enquiry-merge-confirm')).toBeDisabled()
  })
})
