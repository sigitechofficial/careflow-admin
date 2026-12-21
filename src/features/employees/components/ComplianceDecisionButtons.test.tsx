import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'

const mutate = vi.hoisted(() => vi.fn())
const auth = vi.hoisted(() => ({ can: (_: string) => true }))
vi.mock('@/features/auth/store', () => ({ useAuthStore: (pick: (s: unknown) => unknown) => pick(auth) }))
vi.mock('@/features/employees/hooks/useEmployeeCompliance', () => ({
  useDecideEmployeeCompliance: () => ({ mutate, isPending: false }),
}))

import { ComplianceDecisionButtons } from './ComplianceDecisionButtons'

const item = (status: string, awaitingApproval?: boolean) =>
  ({ complianceTypeId: 't', name: 'DBS', code: 'DBS', isMandatory: true, requirementId: null, record: { id: 'r', status, awaitingApproval, isNoLongerRequired: false, documents: [] } }) as never
const show = (status = 'PENDING_REVIEW') => {
  const onBanner = vi.fn()
  return { onBanner, ...render(<ComplianceDecisionButtons employeeId="e" item={item(status)} onBanner={onBanner} />) }
}

describe('ComplianceDecisionButtons', () => {
  beforeEach(() => {
    mutate.mockReset()
    auth.can = () => true
  })

  it('shows only while an item waits to be checked, and only to people who may decide', () => {
    expect(show('VALID').container).toBeEmptyDOMElement()
    expect(show('MISSING').container).toBeEmptyDOMElement()
    auth.can = () => false
    expect(show().container).toBeEmptyDOMElement()
  })

  it('also shows for a new file from the carer on an approved item, and says what rejecting does', () => {
    render(<ComplianceDecisionButtons employeeId="e" item={item('VALID', true)} onBanner={vi.fn()} />)
    expect(screen.getByText('New file from the carer to check.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reject DBS' }))
    expect(screen.getByText(/also ends the approval it has now/)).toBeInTheDocument()
  })

  it('asks for a new expiry date when the item has expired', () => {
    render(<ComplianceDecisionButtons employeeId="e" item={item('EXPIRED', true)} onBanner={vi.fn()} />)
    expect(screen.getByText(/Change the expiry date, then approve it/)).toBeInTheDocument()
  })

  it('approves', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Approve DBS' }))
    expect(mutate.mock.calls[0]![0]).toEqual({ employeeId: 'e', complianceId: 'r', rejectionReason: undefined })
  })

  it('rejects only with a reason', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Reject DBS' }))
    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Why is it rejected?'), { target: { value: ' Out of date ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }))
    expect(mutate.mock.calls[0]![0]).toEqual({ employeeId: 'e', complianceId: 'r', rejectionReason: 'Out of date' })
  })
})
