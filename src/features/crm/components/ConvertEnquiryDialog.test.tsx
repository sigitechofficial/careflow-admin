import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Enquiry } from '@/features/crm/types/crm.types'

const { navigate, mutate, quotations } = vi.hoisted(() => ({
  navigate: vi.fn(),
  mutate: vi.fn(),
  quotations: { data: undefined as unknown, isLoading: false },
}))
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate, Link: () => null }))
vi.mock('@/features/crm/hooks/useCrm', () => ({
  useConvertEnquiry: () => ({ mutate, isPending: false }),
  useLinkEnquiryServiceUser: () => ({ mutate: vi.fn(), isPending: false }),
  useEnquiryPossiblePeople: () => ({ data: undefined }),
}))
vi.mock('@/features/crm/hooks/useQuotations', () => ({ useEnquiryQuotations: () => quotations }))

import { ConvertEnquiryDialog } from './ConvertEnquiryDialog'

const enquiry = {
  id: 'e1',
  kind: 'REFERRAL',
  firstName: 'Ada',
  lastName: 'Lovelace',
  dateOfBirth: null,
  addressLine: '1 High St',
  postcode: 'SE10 9AA',
  locationId: 'loc-1',
  locationName: 'Greenwich',
  fundingTypeName: 'Local authority — spot purchase',
  contactName: 'Priya Shah',
  contactRelationship: 'social worker',
  referringOrganisation: 'RBG Adult Social Care',
  convertedServiceUserId: null,
  commissioning: null,
} as unknown as Enquiry

const accepted = {
  quotations: [
    { id: 'q1', quotationNumber: 'EQ-2026-0007', versions: [{ id: 'v2', versionNumber: 2, status: 'ACCEPTED', weeklyTotal: 350 }] },
  ],
}

describe('RP-10 ConvertEnquiryDialog — the one conversion flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    quotations.data = { quotations: [] }
  })

  it('without an accepted quote asks for the commissioning confirmation and sends it with an idempotency key', async () => {
    mutate.mockImplementation((_: unknown, o: { onSuccess: (r: unknown) => void }) =>
      o.onSuccess({ serviceUserId: 'su-1', created: true, activated: false, readiness: { blocking: ['ASSESSMENT'] }, billing: null, carePackage: null }),
    )
    render(<ConvertEnquiryDialog enquiry={enquiry} open onClose={() => undefined} />)
    // RP-56: the referrer is shown as a professional contact, not family.
    expect(screen.getByText('Referrer (professional contact)')).toBeInTheDocument()
    const submit = screen.getByTestId('convert-submit')
    expect(submit).toBeDisabled()
    await userEvent.type(screen.getByLabelText(/Commissioner/), 'CP-2026-118')
    expect(submit).toBeEnabled()
    await userEvent.click(submit)
    const [args] = mutate.mock.calls[0]
    expect(args.body).toEqual({
      commissioning: { reference: 'CP-2026-118', commissionedBy: 'RBG Adult Social Care' },
      activate: false,
    })
    expect(typeof args.idempotencyKey).toBe('string')
    expect(navigate).toHaveBeenCalledWith({ to: '/service-users/$serviceUserId/view', params: { serviceUserId: 'su-1' } })
  })

  it('C7: a self-funded enquiry without an accepted quote is not offered the commissioner\'s reference', () => {
    const selfFunded = { ...enquiry, kind: 'ENQUIRY', fundingTypeName: 'Self-funded — full cost', commissioningAllowed: false } as Enquiry
    render(<ConvertEnquiryDialog enquiry={selfFunded} open onClose={() => undefined} />)
    expect(screen.queryByTestId('convert-commissioning')).toBeNull()
    expect(screen.getByTestId('convert-needs-quote')).toHaveTextContent('Accept a quote on the Quotes tab first')
    expect(screen.getByTestId('convert-submit')).toBeDisabled()
  })

  it('with an accepted quote converts from that version, with the care package and "make active" when chosen', async () => {
    quotations.data = accepted
    render(<ConvertEnquiryDialog enquiry={enquiry} open onClose={() => undefined} quotationVersionId="v2" />)
    expect(screen.getByText(/Accepted quote EQ-2026-0007 V2/)).toBeInTheDocument()
    await userEvent.click(screen.getByTestId('convert-activate'))
    await userEvent.click(screen.getByTestId('convert-submit'))
    expect(mutate.mock.calls[0][0].body).toEqual({ quotationVersionId: 'v2', createCarePackage: true, activate: true })
  })
})
