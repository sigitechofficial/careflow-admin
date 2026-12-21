import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'

const push = vi.hoisted(() => vi.fn())
vi.mock('@tanstack/react-router', () => ({ useRouter: () => ({ history: { push } }) }))
vi.mock('@/features/role-tasks/hooks', () => ({ useUpdateRoleTaskStatus: () => ({ mutateAsync: vi.fn(), isPending: false }) }))
vi.mock('@/shared/context/organisation-display-format.context', () => ({
  useOrganisationDisplayFormat: () => ({ formatDate: (d: string) => d, formatTime: () => '10:00' }),
}))

import { RoleTaskRow } from './RoleTaskRow'
import type { RoleTask } from '@/features/role-tasks/types'

const link = '/employee/e1/edit?tab=employment-compliance'
const task = (over: Partial<RoleTask> = {}): RoleTask => ({
  id: 't',
  templateId: null,
  sourceType: 'STAFF_DOCUMENT_REVIEW',
  about: { kind: 'CARER', name: 'Abeeha Carer' },
  document: 'DBS',
  decision: null,
  title: 'Approve DBS for Abeeha Carer',
  description: null,
  link,
  dueDate: '2026-12-20',
  dueState: 'upcoming',
  status: 'OPEN',
  note: null,
  role: { id: 'r', name: 'Registered Manager' },
  location: { id: 'l', name: 'Leeds' },
  startedAt: null,
  completedAt: null,
  completedByName: null,
  ...over,
})

describe('RoleTaskRow: staff document to approve', () => {
  it('opens the Compliance tab, and cannot be marked done here', () => {
    render(<RoleTaskRow task={task()} />)
    expect(screen.getByText('DBS')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Mark done/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Start/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Review document/ }))
    expect(push).toHaveBeenCalledWith(link)
  })

  it('done: says it was rejected, by whom and why, once', () => {
    render(
      <RoleTaskRow
        task={task({
          status: 'DONE',
          decision: 'REJECTED',
          note: 'Rejected: Photo is blurred',
          completedByName: 'Abeeha Manager',
          completedAt: '2026-12-17T10:00:00.000Z',
        })}
      />,
    )
    expect(screen.getByTestId('role-task-decision-badge')).toHaveTextContent('Rejected')
    expect(screen.getByText(/Rejected by Abeeha Manager/)).toHaveTextContent('— Photo is blurred')
    expect(screen.getByRole('button', { name: /View record/ })).toBeInTheDocument()
  })
})
