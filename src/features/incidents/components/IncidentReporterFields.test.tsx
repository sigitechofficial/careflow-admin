import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/features/employees/hooks/useEmployees', () => ({
  useEmployees: () => ({ data: { rows: [] }, isLoading: false }),
}))
vi.mock('@/features/service-users/hooks/useServiceUsers', () => ({
  useServiceUsers: () => ({ data: { rows: [] }, isLoading: false }),
}))

import { IncidentReporterFields } from './IncidentReporterFields'
import { EMPTY_REPORTER, type ReporterFormState } from '@/features/incidents/incident-reporter'

function Harness({ initial = EMPTY_REPORTER }: { initial?: ReporterFormState }) {
  const [value, setValue] = React.useState(initial)
  return <IncidentReporterFields value={value} onChange={setValue} />
}

describe('IncidentReporterFields', () => {
  it('offers every kind of reporter, starting with staff', () => {
    render(<Harness />)
    const choices = screen.getAllByRole('radio').map((r) => r.querySelector('span')?.textContent)
    expect(choices).toEqual([
      'Staff member',
      'Service user',
      'Family or representative',
      'Professional',
      'Member of the public',
      'Anonymous',
    ])
    expect(screen.getByRole('radio', { name: /Staff member/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText('Staff member', { selector: 'label, label *' })).toBeInTheDocument()
  })

  it('asks a professional for their name, role, organisation and contact', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('radio', { name: /Professional/ }))
    expect(screen.getByLabelText(/Their name/)).toBeInTheDocument()
    expect(screen.getByLabelText('Their role')).toBeInTheDocument()
    expect(screen.getByLabelText('Organisation')).toBeInTheDocument()
    expect(screen.getByLabelText('Phone or email')).toBeInTheDocument()
    expect(screen.getByLabelText('How was it reported?')).toBeInTheDocument()
  })

  it('picks a role from the shared dropdown, or uses one that was typed', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('radio', { name: /Professional/ }))
    await userEvent.click(screen.getByLabelText('Their role'))
    expect(await screen.findByText('District nurse')).toBeInTheDocument()
    await userEvent.type(screen.getByPlaceholderText('Search or type your own…'), 'Dentist')
    await userEvent.click(await screen.findByText('Use what you typed'))
    expect(screen.getByLabelText('Their role')).toHaveTextContent('Dentist')
  })

  it('keeps nothing about an anonymous reporter and offers no update', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('radio', { name: /Anonymous/ }))
    expect(screen.queryByLabelText(/Their name/)).not.toBeInTheDocument()
    expect(screen.queryByText('They want to hear what happens next')).not.toBeInTheDocument()
    expect(screen.getByText(/Nothing about the person is kept/)).toBeInTheDocument()
  })

  it('only lets a member of the public ask for an update once there is a way to reach them', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('radio', { name: /Member of the public/ }))
    const tick = screen.getByRole('checkbox')
    expect(tick).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Phone or email'), 'a@b.com')
    expect(tick).toBeEnabled()
  })
})
