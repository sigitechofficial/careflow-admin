import type * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { ComplianceAlertsDialog } from '@/features/employees/components/ComplianceAlertsDialog'
import type { ComplianceBoardAlert } from '@/features/employees/types'

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router')
  return { ...actual, Link: ({ children }: { children?: React.ReactNode }) => <a href="#">{children}</a> }
})

const alert = (employeeName: string, issue: string, severity: ComplianceBoardAlert['severity']): ComplianceBoardAlert => ({
  employeeId: employeeName.toLowerCase().replace(/ /g, '-'),
  employeeName,
  message: `${employeeName} — ${issue}`,
  severity,
})

const ALERTS = [
  alert('Amina Yusuf', 'DBS missing', 'critical'),
  alert('Amina Yusuf', 'DBS Code missing', 'warning'),
  alert('Chloe Mensah', 'Right to work missing', 'critical'),
  alert('Amina Yusuf', 'Contract missing', 'critical'),
  alert('Liam Walsh', 'Induction missing', 'warning'),
]

function renderDialog(canOpenEdit = true) {
  render(
    <ComplianceAlertsDialog
      open
      onOpenChange={() => {}}
      alerts={ALERTS}
      canOpenEdit={canOpenEdit}
      linkSearch={() => ({ tab: 'employment-compliance' })}
    />,
  )
  return screen.getByTestId('compliance-alerts-dialog')
}

describe('ComplianceAlertsDialog', () => {
  it('lists every alert, critical and warnings, grouped under each person', () => {
    const dialog = renderDialog()
    expect(within(dialog).getByText('Compliance alerts (5)')).toBeTruthy()
    const critical = within(dialog).getByTestId('compliance-alerts-critical')
    expect(within(critical).getByText('Critical (3)')).toBeTruthy()
    expect(within(critical).getAllByText('Amina Yusuf')).toHaveLength(1)
    expect(within(critical).getByText('DBS missing')).toBeTruthy()
    expect(within(critical).getByText('Contract missing')).toBeTruthy()
    expect(within(critical).getByText('Right to work missing')).toBeTruthy()
    const warnings = within(dialog).getByTestId('compliance-alerts-warning')
    expect(within(warnings).getByText('Warnings (2)')).toBeTruthy()
    expect(within(warnings).getByText('Induction missing')).toBeTruthy()
  })

  it('narrows the list by name or document', () => {
    const dialog = renderDialog()
    fireEvent.change(within(dialog).getByLabelText('Search alerts'), { target: { value: 'chloe' } })
    expect(within(dialog).getByText('Right to work missing')).toBeTruthy()
    expect(within(dialog).queryByText('DBS missing')).toBeNull()
    expect(within(dialog).queryByTestId('compliance-alerts-warning')).toBeNull()
    fireEvent.change(within(dialog).getByLabelText('Search alerts'), { target: { value: 'passport' } })
    expect(within(dialog).getByText('No alerts match “passport”.')).toBeTruthy()
  })

  it('links each alert only for staff who can edit compliance', () => {
    expect(within(renderDialog(true)).getAllByRole('link')).toHaveLength(5)
  })

  it('shows plain text for staff who cannot edit compliance', () => {
    expect(within(renderDialog(false)).queryAllByRole('link')).toHaveLength(0)
  })
})
