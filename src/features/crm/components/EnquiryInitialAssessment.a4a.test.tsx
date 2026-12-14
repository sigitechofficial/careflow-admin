import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Enquiry } from '@/features/crm/types/crm.types'
import { ApiError } from '@/shared/api/api-client'

const { navigate, mutate, link } = vi.hoisted(() => ({ navigate: vi.fn(), mutate: vi.fn(), link: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }))
vi.mock('@/features/auth/store', () => ({
  useAuthStore: (pick: (s: { can: () => boolean }) => unknown) => pick({ can: () => true }),
}))
vi.mock('@/features/crm/hooks/useCrm', () => ({
  useStartEnquiryInitialAssessment: () => ({ mutate, isPending: false }),
  useLinkEnquiryServiceUser: () => ({ mutate: link, isPending: false }),
  useEnquiryPossiblePeople: () => ({ data: undefined }),
}))

import { EnquiryInitialAssessment } from '@/features/crm/components/EnquiryInitialAssessment'

const base = { id: 'e1', stage: 'ASSESSMENT', firstName: 'Abeeha', lastName: 'Journey' } as Enquiry
const linkedTo = (statusCode: string, ia: Enquiry['initialAssessment']) =>
  ({
    ...base,
    convertedServiceUserId: 'su-1',
    convertedServiceUser: { id: 'su-1', statusCode, statusName: statusCode === 'ACTIVE' ? 'Active' : 'Pre-admission' },
    initialAssessment: ia,
  }) as Enquiry

describe('A4a: a referral linked to someone already in care', () => {
  beforeEach(() => vi.clearAllMocks())

  it('offers a reassessment (not a new admission), starts it on the existing record and opens it', async () => {
    mutate.mockImplementation((_: unknown, opts: { onSuccess: (r: { serviceUserId: string }) => void }) =>
      opts.onSuccess({ serviceUserId: 'su-1' }),
    )
    render(<EnquiryInitialAssessment enquiry={linkedTo('ACTIVE', { id: 's0', status: 'REVIEWED', updatedAt: '2026-01-01T10:00:00Z' })} canManage />)
    expect(screen.getByTestId('crm-existing-client-next-steps')).toHaveTextContent('not a new admission')
    expect(screen.getByTestId('crm-existing-client-next-steps')).toHaveTextContent('draft care package next to their current one')
    await userEvent.click(screen.getByRole('button', { name: 'Start reassessment' }))
    expect(mutate).toHaveBeenCalled()
    expect(navigate).toHaveBeenCalledWith({ to: '/service-users/initial-assessment', search: { serviceUserId: 'su-1' } })
  })

  it('an unfinished reassessment is continued, not started again', async () => {
    render(<EnquiryInitialAssessment enquiry={linkedTo('ACTIVE', { id: 's1', status: 'IN_PROGRESS', updatedAt: '2026-01-01T10:00:00Z' })} canManage />)
    await userEvent.click(screen.getByRole('button', { name: 'Continue initial assessment' }))
    expect(mutate).not.toHaveBeenCalled()
  })

  it('a Pre-admission person made for this enquiry is not an existing client', () => {
    render(<EnquiryInitialAssessment enquiry={linkedTo('PRE_ADMISSION', null)} canManage />)
    expect(screen.queryByTestId('crm-existing-client-next-steps')).toBeNull()
    expect(screen.getByRole('button', { name: 'Open initial assessment' })).toBeInTheDocument()
  })

  it('the duplicate prompt says when the NHS number is the same (a strong match)', async () => {
    const duplicate = new ApiError('dup', 409, {
      code: 'DUPLICATE_SERVICE_USER',
      message: 'A person with the same NHS number already exists.',
      matches: [{ id: 'su-old', name: 'Mary Jones', dateOfBirth: '1940-01-01', postcode: null, status: 'Active', reasons: ['NHS_NUMBER'], strong: true }],
      otherBranchMatches: 0,
    })
    mutate.mockImplementationOnce((_: unknown, opts: { onError: (e: unknown) => void }) => opts.onError(duplicate))
    render(<EnquiryInitialAssessment enquiry={{ ...base, convertedServiceUserId: null, initialAssessment: null }} canManage />)
    await userEvent.click(screen.getByRole('button', { name: 'Start full initial assessment' }))
    expect(await screen.findByTestId('duplicate-match-reason')).toHaveTextContent('Same NHS number (strong match)')
  })
})
