import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import type { MyCqcActionsPayload } from './my-cqc-actions'

const { state } = vi.hoisted(() => ({ state: { data: undefined as MyCqcActionsPayload | undefined } }))
vi.mock('./my-cqc-actions', () => ({
  useMyCqcActions: () => ({ data: state.data, isLoading: false, isError: false }),
}))
vi.mock('@/shared/ui/page-elements', () => ({
  PageHeader: ({ title, description }: { title: string; description: string }) => (
    <header>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  ),
}))

import MyCqcActionsPage from './MyCqcActionsPage'

describe('My CQC actions (web)', () => {
  it('shows each action with its question, inspection, due date and whether it is open, overdue or done', () => {
    state.data = {
      linked: true,
      openCount: 2,
      items: [
        {
          id: 'a-1',
          title: 'Refresh medicines training',
          detail: 'Book the online course.',
          checkText: 'Staff are trained to give medicines safely',
          dueAt: '2020-01-10T00:00:00Z',
          status: 'OPEN',
          completedAt: null,
          statement: { code: 'S8', title: 'Medicines optimisation' },
          inspection: { id: 'm-1', title: 'November mock inspection' },
        },
        {
          id: 'a-2',
          title: 'Update the falls risk assessment',
          detail: null,
          checkText: null,
          dueAt: null,
          status: 'OPEN',
          completedAt: null,
          statement: null,
          inspection: { id: 'm-1', title: 'November mock inspection' },
        },
        {
          id: 'a-3',
          title: 'Sign the safeguarding policy',
          detail: null,
          checkText: null,
          dueAt: null,
          status: 'DONE',
          completedAt: '2026-11-02T10:00:00Z',
          statement: null,
          inspection: { id: 'm-1', title: 'November mock inspection' },
        },
      ],
    }
    render(<MyCqcActionsPage />)

    const overdue = within(screen.getByTestId('my-cqc-action-a-1'))
    expect(overdue.getByText('Overdue')).toBeInTheDocument()
    expect(overdue.getByText('Question: Staff are trained to give medicines safely')).toBeInTheDocument()
    expect(overdue.getByText('Book the online course.')).toBeInTheDocument()
    expect(overdue.getByText(/Overdue: was due by 10\/01\/2020\. From November mock inspection · S8 Medicines optimisation/)).toBeInTheDocument()

    const open = within(screen.getByTestId('my-cqc-action-a-2'))
    expect(open.getByText('Open')).toBeInTheDocument()
    expect(open.getByText(/No due date\./)).toBeInTheDocument()

    const done = within(screen.getByTestId('my-cqc-action-a-3'))
    expect(done.getByText('Done')).toBeInTheDocument()
    expect(done.getByText(/Done on 02\/11\/2026\./)).toBeInTheDocument()
  })

  it('says so when the login is not linked to a staff record', () => {
    state.data = { linked: false, items: [] }
    render(<MyCqcActionsPage />)
    expect(screen.getByTestId('my-cqc-actions-not-linked')).toBeInTheDocument()
  })

  it('says so when there are no actions', () => {
    state.data = { linked: true, openCount: 0, items: [] }
    render(<MyCqcActionsPage />)
    expect(screen.getByText('You have no CQC actions at the moment.')).toBeInTheDocument()
  })
})
