import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NationalInsuranceDuplicateDialog, formatNationalInsuranceNo } from './NationalInsuranceDuplicateDialog'
import type { NationalInsuranceCheck } from '@/features/employees/api/employees.api'

const check = (mode: 'WARN' | 'REFUSE'): NationalInsuranceCheck => ({
  nationalInsuranceNo: 'AB123456C',
  mode,
  matches: [{ employeeId: 'emp-2', name: 'Abeeha Rehire', employeeNumber: 'EMP-0042', isActive: false }],
})

describe('W-3 duplicate NI number dialog', () => {
  it('formats the number the way HMRC writes it', () => {
    expect(formatNationalInsuranceNo('AB123456C')).toBe('AB 12 34 56 C')
  })

  it('warn: names the other record with a link and offers Save anyway', async () => {
    const onSaveAnyway = vi.fn()
    render(<NationalInsuranceDuplicateDialog check={check('WARN')} onSaveAnyway={onSaveAnyway} onCancel={() => {}} />)
    expect(screen.getByText('National Insurance number already used')).toBeInTheDocument()
    const link = screen.getByRole('link', { name: /Abeeha Rehire \(EMP-0042\)/ })
    expect(link).toHaveAttribute('href', '/employee/emp-2/edit')
    expect(screen.getByText(/inactive/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save anyway' }))
    expect(onSaveAnyway).toHaveBeenCalled()
  })

  it('refuse: no way to save, only close', () => {
    render(<NationalInsuranceDuplicateDialog check={check('REFUSE')} onSaveAnyway={() => {}} onCancel={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Save anyway' })).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Close' }).length).toBeGreaterThan(0)
    expect(screen.getByText(/one staff record only/)).toBeInTheDocument()
  })

  it('stays closed when nobody else holds the number', () => {
    render(
      <NationalInsuranceDuplicateDialog check={{ nationalInsuranceNo: 'AB123456C', mode: 'WARN', matches: [] }} onSaveAnyway={() => {}} onCancel={() => {}} />,
    )
    expect(screen.queryByText('National Insurance number already used')).toBeNull()
  })
})
