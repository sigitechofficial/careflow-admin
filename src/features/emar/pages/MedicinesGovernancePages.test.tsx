import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as React from 'react'
import { ControlledDrugsPage, CovertAgreementsPage } from './MedicinesGovernancePages'
import { covertFormErrors } from '@/features/service-users/medication/MedicationCovertTab'

vi.mock('@tanstack/react-router', async orig => ({
  ...(await orig<object>()),
  Link: ({ to, params, search, children }: { to: string; params?: { serviceUserId?: string }; search?: { view?: string }; children: React.ReactNode }) => (
    <a href={`${to.replace('$serviceUserId', params?.serviceUserId ?? '')}${search?.view ? `?view=${search.view}` : ''}`}>{children}</a>
  ),
}))
vi.mock('@/features/locations/hooks/useGlobalLocationScope', () => ({ useGlobalLocationScope: () => ({ locationId: null }) }))
vi.mock('@/features/auth/store', () => ({
  useAuthStore: (pick: (s: object) => unknown) => pick({ user: { permissions: ['service_users.medications.update'] } }),
}))
const recordStockCount = vi.hoisted(() => vi.fn().mockResolvedValue({}))
vi.mock('@/features/service-users/api/medicines-governance.api', async orig => ({ ...(await orig<object>()), recordStockCount }))

const person = { serviceUserId: 'su-1', firstName: 'Abeeha', lastName: 'Test', branch: 'Greenwich' }
const drug = { ...person, id: 'm-1', medicine: 'Morphine 10mg', balance: 20, lastCountedAt: '2026-07-01T09:00:00Z', lastDifference: -2, everyDays: null, dueOn: null, countDue: false }
const state = vi.hoisted(() => ({ covert: {} as object, drugs: {} as object }))
vi.mock('@/features/emar/hooks/useEmar', async orig => ({
  ...(await orig<object>()),
  useCovertAgreements: () => ({ data: state.covert, isLoading: false, isError: false }),
  useControlledDrugs: () => ({ data: state.drugs, isLoading: false, isError: false }),
}))
const show = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>)

describe('medicines governance pages (M-2)', () => {
  beforeEach(() => {
    recordStockCount.mockClear()
    state.drugs = { counts: { withInterval: 0 }, items: [drug] }
  })

  it('asks for a decision when a pack is marked covert with none recorded', () => {
    state.covert = { items: [{ ...person, id: 'p', medicine: 'Morning pack', decisionDate: null, reviewDate: null, state: 'NO_AGREEMENT' }] }
    show(<CovertAgreementsPage />)
    expect(screen.getByText('No agreement')).toBeInTheDocument()
    expect(screen.getByText('Record decision')).toHaveAttribute('href', '/service-users/su-1/medication?view=covert')
  })

  it('shows how far out the last count was, and says no count is due until the interval is set', () => {
    show(<ControlledDrugsPage />)
    expect(screen.getByText('2 short')).toBeInTheDocument()
    expect(screen.getByText(/until you choose how often to count/)).toBeInTheDocument()
    expect(screen.queryByText('Due')).not.toBeInTheDocument()
  })

  it('records a count with its witness, and warns when it differs from the register', async () => {
    const user = userEvent.setup()
    show(<ControlledDrugsPage />)
    await user.click(screen.getByRole('button', { name: 'Record count' }))
    await user.type(screen.getByLabelText(/Units counted/), '20')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    await user.clear(screen.getByLabelText(/Units counted/))
    await user.type(screen.getByLabelText(/Units counted/), '18')
    expect(screen.getByRole('status')).toHaveTextContent('different from the register')
    await user.type(screen.getByLabelText(/Witness/), 'Abeeha Witness')
    expect(screen.getByRole('button', { name: 'Save count' })).toBeDisabled()
    await user.type(screen.getByLabelText(/Note/), 'Two tablets dropped')
    await user.click(screen.getByRole('button', { name: 'Save count' }))
    await waitFor(() =>
      expect(recordStockCount).toHaveBeenCalledWith('su-1', 'm-1', { countedQuantity: 18, witnessName: 'Abeeha Witness', reason: 'Two tablets dropped' }),
    )
  })

  it('checks a covert decision before saving', () => {
    const ok = {
      medicationId: 'm', decisionDate: '2026-07-01', reviewDate: '2026-10-01', bestInterestsReason: 'Cannot weigh the risks',
      peopleInvolved: 'GP', prescriberName: 'Dr Test', pharmacistName: '', howGiven: 'In yoghurt',
    }
    expect(covertFormErrors(ok, '2026-07-02')).toEqual({})
    expect(covertFormErrors({ ...ok, decisionDate: '2026-07-03' }, '2026-07-02').decisionDate).toBe('This cannot be in the future')
    expect(covertFormErrors({ ...ok, reviewDate: '2026-07-01' }, '2026-07-02').reviewDate).toBe('This cannot be in the past')
  })
})
