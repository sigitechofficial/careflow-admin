import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAuthStore } from '@/features/auth/store'
import {
  EmployeePoliciesPanel,
  employeePolicyStatus,
} from '@/features/policies/components/EmployeePoliciesPanel'
import type { EmployeePolicyAcknowledgementRow } from '@/features/policies/types/policy.types'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#">{children}</a>,
}))

const row = (over: Partial<EmployeePolicyAcknowledgementRow>): EmployeePolicyAcknowledgementRow => ({
  documentId: 'd',
  reference: 'POL-1',
  title: 'Policy',
  category: null,
  versionLabel: 'v1.0',
  publishedAt: null,
  acknowledgementRequired: true,
  status: 'PENDING',
  acknowledgedAt: null,
  dueAt: '2026-12-24T00:00:00.000Z',
  overdue: false,
  acknowledgedVia: null,
  ...over,
})

const rows = [
  row({ documentId: 'a', title: 'Acked policy', status: 'ACKNOWLEDGED', acknowledgedAt: '2026-12-10T07:00:00.000Z', acknowledgedVia: 'EMPLOYEE_APP' }),
  row({ documentId: 'b', title: 'Late policy', overdue: true }),
  row({ documentId: 'c', title: 'Optional policy', acknowledgementRequired: false, dueAt: null, status: 'VIEWED' }),
]

vi.mock('@/features/policies/hooks/usePolicyAcknowledgements', () => ({
  useEmployeePolicyAcknowledgements: () => ({
    isLoading: false,
    isError: false,
    data: { employeeId: 'e1', name: 'Priya', totals: { total: 3, acknowledged: 1, notAcknowledged: 1, overdue: 1 }, rows },
  }),
}))

function signIn(permissions: string[]) {
  useAuthStore.setState({
    user: { id: 'u', email: 'm@care.test', displayName: 'M', role: 'manager', permissions },
  } as never)
}

describe('EmployeePoliciesPanel', () => {
  it('maps three statuses', () => {
    expect(rows.map(employeePolicyStatus)).toEqual(['acknowledged', 'overdue', 'not-acknowledged'])
  })

  it('shows cards, overdue first, Optional instead of a due date, and filters', async () => {
    signIn(['policies.acknowledgements.manage'])
    render(<EmployeePoliciesPanel employeeId="e1" />)
    const table = screen.getByTestId('employee-policies-table')
    const titles = within(table).getAllByTestId('employee-policy-row').map(r => r.querySelector('a')?.textContent)
    expect(titles).toEqual(['Late policy', 'Optional policy', 'Acked policy'])
    expect(within(table).getByText('Optional')).toBeTruthy()
    expect(within(table).getByText('Carer app')).toBeTruthy()

    await userEvent.click(screen.getByRole('combobox', { name: 'Show' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Overdue' }))
    expect(screen.getByTestId('employee-policies-count').textContent).toBe('1 of 3 policies')
  })

  it('hides the data without the manage permission', () => {
    signIn(['policies.read'])
    render(<EmployeePoliciesPanel employeeId="e1" />)
    expect(screen.getByTestId('employee-policies-no-access')).toBeTruthy()
  })
})
