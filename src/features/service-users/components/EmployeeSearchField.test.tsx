import * as React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const api = vi.hoisted(() => ({ search: vi.fn() }))
vi.mock('@/features/employees/api/employees.api', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  listEmployees: (p: { search?: string }) => api.search(p.search),
}))
vi.mock('@/features/employees/components/CarerSuspendedTag', () => ({ CarerSuspendedTag: () => null }))

import { EmployeeSearchField } from './EmployeeSearchField'

const STAFF = [
  { id: 'e1', fullName: 'Abeeha Ali', employeeNumber: 'EMP-1', jobTitle: { id: 'j', name: 'Nurse' }, location: null },
  { id: 'e2', fullName: 'Abeeha Khan', employeeNumber: 'EMP-2', jobTitle: { id: 'k', name: 'Carer' }, location: null },
]

const changed = vi.fn()
function Field({ start = { id: '', name: '' } }: { start?: { id: string; name: string } }) {
  const [who, setWho] = React.useState(start)
  const [client] = React.useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  return (
    <QueryClientProvider client={client}>
      <EmployeeSearchField
        label="Key Worker"
        labelNode="Key Worker"
        selectedId={who.id}
        selectedLabel={who.name}
        onChange={(id, name) => {
          changed(id)
          setWho({ id, name })
        }}
      />
    </QueryClientProvider>
  )
}
const type = (value: string) => fireEvent.change(screen.getByLabelText('Key Worker'), { target: { value } })

beforeEach(() => {
  changed.mockClear()
  api.search.mockReset()
  api.search.mockImplementation((q: string) =>
    Promise.resolve({ rows: STAFF.filter((s) => s.fullName.toLowerCase().includes(q.toLowerCase())) }),
  )
})

describe('Staff search (key worker, named nurse)', () => {
  it('shows matches while typing even when someone is already selected, and picking replaces them', async () => {
    render(<Field start={{ id: 'old', name: 'White Ali' }} />)
    type('abeeha')
    fireEvent.click(await screen.findByRole('button', { name: /Abeeha Khan/ }))
    expect(changed).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Abeeha Khan')).toBeInTheDocument()
    expect(screen.getByLabelText('Key Worker')).toHaveValue('')
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('emptying the box hides the matches and keeps the selected person', async () => {
    render(<Field start={{ id: 'old', name: 'White Ali' }} />)
    type('abeeha')
    await screen.findByRole('list')
    type('')
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.getByText('White Ali')).toBeInTheDocument()
    expect(changed).not.toHaveBeenCalled()
  })

  it.each([
    ['with nobody selected', { id: '', name: '' }],
    ['with someone selected', { id: 'old', name: 'White Ali' }],
  ])('hides the names at once when the text is deleted, and they do not come back (%s)', async (_when, start) => {
    render(<Field start={start} />)
    type('abeeha')
    await screen.findByRole('list')
    type('a')
    expect(screen.queryByRole('list')).toBeNull()
    type('')
    expect(screen.queryByRole('list')).toBeNull()
    await new Promise((r) => setTimeout(r, 600))
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.queryByText(/Abeeha/)).toBeNull()
    expect(screen.queryByText('Searching…')).toBeNull()
    expect(changed).not.toHaveBeenCalled()
  })

  it('never shows an earlier search’s matches, and says when nobody matches', async () => {
    render(<Field />)
    type('abeeha')
    await screen.findByRole('list')
    type('zzz')
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.getByText('Searching…')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('No employees match “zzz”.')).toBeInTheDocument())
  })

  it('only Clear removes the selected person', () => {
    render(<Field start={{ id: 'old', name: 'White Ali' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(changed).toHaveBeenCalledWith('')
    expect(screen.queryByText('White Ali')).toBeNull()
  })
})
