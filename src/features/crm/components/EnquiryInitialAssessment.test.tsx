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

const base = { id: 'e1', stage: 'ASSESSMENT', firstName: 'Jo', lastName: 'Bloggs' } as Enquiry

describe('EnquiryInitialAssessment (Plan → Assessment)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('starts the full assessment on a new Pre-admission service user and opens it', async () => {
    mutate.mockImplementation((_: unknown, opts: { onSuccess: (r: { serviceUserId: string }) => void }) =>
      opts.onSuccess({ serviceUserId: 'su-new' }),
    )
    render(<EnquiryInitialAssessment enquiry={{ ...base, convertedServiceUserId: null, initialAssessment: null }} canManage />)
    expect(screen.getByTestId('crm-enquiry-initial-assessment')).toHaveTextContent('Not started')
    await userEvent.click(screen.getByRole('button', { name: 'Start full initial assessment' }))
    expect(mutate).toHaveBeenCalled()
    expect(navigate).toHaveBeenCalledWith({ to: '/service-users/initial-assessment', search: { serviceUserId: 'su-new' } })
  })

  it('shows the status and opens the linked service user without creating another', async () => {
    const enquiry = {
      ...base,
      convertedServiceUserId: 'su-1',
      initialAssessment: { id: 's1', status: 'IN_PROGRESS', updatedAt: '2026-10-30T10:00:00Z' },
    } as Enquiry
    render(<EnquiryInitialAssessment enquiry={enquiry} canManage />)
    expect(screen.getByTestId('crm-enquiry-initial-assessment')).toHaveTextContent('In progress')
    await userEvent.click(screen.getByRole('button', { name: 'Continue initial assessment' }))
    expect(mutate).not.toHaveBeenCalled()
    expect(navigate).toHaveBeenCalledWith({ to: '/service-users/initial-assessment', search: { serviceUserId: 'su-1' } })
  })

  it('A4: a likely existing person is offered for linking; after linking the assessment opens on them', async () => {
    const duplicate = new ApiError('dup', 409, {
      code: 'DUPLICATE_SERVICE_USER',
      message: 'A person with this name and date of birth already exists.',
      matches: [{ id: 'su-old', name: 'Jo Bloggs', dateOfBirth: '1940-01-01', postcode: 'SE10 9AA', status: 'Active' }],
      otherBranchMatches: 0,
    })
    type Opts = { onSuccess: (r: { serviceUserId: string }) => void; onError: (e: unknown) => void }
    // first call refused as a duplicate; the retry after linking returns the linked person
    mutate
      .mockImplementationOnce((_: unknown, opts: Opts) => opts.onError(duplicate))
      .mockImplementationOnce((_: unknown, opts: Opts) => opts.onSuccess({ serviceUserId: 'su-old' }))
    link.mockImplementation((_id: string, opts: { onSuccess: () => void }) => opts.onSuccess())
    render(<EnquiryInitialAssessment enquiry={{ ...base, convertedServiceUserId: null, initialAssessment: null }} canManage />)
    await userEvent.click(screen.getByRole('button', { name: 'Start full initial assessment' }))
    const dialog = await screen.findByTestId('crm-duplicate-person-dialog')
    expect(dialog).toHaveTextContent('Jo Bloggs')
    await userEvent.click(screen.getByRole('button', { name: 'Link to this person' }))
    expect(link).toHaveBeenCalledWith('su-old', expect.anything())
    expect(mutate).toHaveBeenCalledTimes(2)
    expect(mutate.mock.calls[1][0]).toBeUndefined()
    expect(navigate).toHaveBeenCalledWith({ to: '/service-users/initial-assessment', search: { serviceUserId: 'su-old' } })
  })

  it('A4: "create anyway" resends with confirmDuplicate', async () => {
    const duplicate = new ApiError('dup', 409, { code: 'DUPLICATE_SERVICE_USER', matches: [], otherBranchMatches: 1 })
    type Opts = { onSuccess: (r: { serviceUserId: string }) => void; onError: (e: unknown) => void }
    mutate
      .mockImplementationOnce((_: unknown, opts: Opts) => opts.onError(duplicate))
      .mockImplementationOnce((_: unknown, opts: Opts) => opts.onSuccess({ serviceUserId: 'su-new' }))
    render(<EnquiryInitialAssessment enquiry={{ ...base, convertedServiceUserId: null, initialAssessment: null }} canManage />)
    await userEvent.click(screen.getByRole('button', { name: 'Start full initial assessment' }))
    expect(await screen.findByTestId('crm-duplicate-person-dialog')).toHaveTextContent('1 matching record in another branch')
    await userEvent.click(screen.getByRole('button', { name: /different person/ }))
    expect(mutate.mock.calls[1][0]).toEqual({ confirmDuplicate: true })
    expect(navigate).toHaveBeenCalledWith({ to: '/service-users/initial-assessment', search: { serviceUserId: 'su-new' } })
  })
})
