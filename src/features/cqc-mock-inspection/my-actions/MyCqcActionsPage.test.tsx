import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { MyCqcActionsPayload } from './my-cqc-actions'

const { state, complete } = vi.hoisted(() => ({
  state: { data: undefined as MyCqcActionsPayload | undefined },
  complete: vi.fn(),
}))
vi.mock('./my-cqc-actions', () => ({
  useMyCqcActions: () => ({ data: state.data, isLoading: false, isError: false }),
  useCompleteMyCqcAction: () => ({ mutateAsync: complete, isPending: false }),
}))
vi.mock('@/shared/lib/toast', () => ({ toastSuccess: vi.fn(), toastApiError: vi.fn() }))
vi.mock('@/shared/ui/page-elements', () => ({
  PageHeader: ({ title, description }: { title: string; description: string }) => (
    <header>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  ),
  EmptyState: ({ title, description }: { title: string; description?: string }) => (
    <div>
      <p>{title}</p>
      {description ? <p>{description}</p> : null}
    </div>
  ),
}))

import MyCqcActionsPage from './MyCqcActionsPage'

describe('My CQC actions (web)', () => {
  it('shows each action with its question, inspection, due date and whether it is open, overdue or done', async () => {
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
          myCompletion: null,
          doneCount: 0,
          assignedCount: 1,
          statement: { code: 'S8', title: 'Medicines optimisation', keyQuestion: 'Safe' },
          inspection: { id: 'm-1', title: 'November mock inspection' },
          givenBy: 'Sam Manager',
        },
        {
          id: 'a-2',
          title: 'Update the falls risk assessment',
          detail: null,
          checkText: null,
          dueAt: null,
          status: 'OPEN',
          completedAt: null,
          myCompletion: null,
          doneCount: 0,
          assignedCount: 1,
          statement: null,
          inspection: { id: 'm-1', title: 'November mock inspection' },
          givenBy: null,
        },
        {
          id: 'a-3',
          title: 'Sign the safeguarding policy',
          detail: null,
          checkText: null,
          dueAt: null,
          status: 'DONE',
          completedAt: '2026-11-02T10:00:00Z',
          myCompletion: { note: 'Read and signed it in the policy library.', completedAt: '2026-11-02T10:00:00Z' },
          doneCount: 1,
          assignedCount: 1,
          statement: null,
          inspection: { id: 'm-1', title: 'November mock inspection' },
          givenBy: null,
        },
      ],
    }
    const user = userEvent.setup()
    render(<MyCqcActionsPage />)

    // Summary: 1 overdue, 2 to do, 1 done.
    expect(within(screen.getByTestId('my-cqc-actions-overdue')).getByText('1')).toBeInTheDocument()
    expect(within(screen.getByTestId('my-cqc-actions-todo')).getByText('2')).toBeInTheDocument()
    expect(within(screen.getByTestId('my-cqc-actions-done')).getByText('1')).toBeInTheDocument()

    const overdue = within(screen.getByTestId('my-cqc-action-a-1'))
    expect(overdue.getByText('Overdue')).toBeInTheDocument()
    expect(overdue.getByText('From the question')).toBeInTheDocument()
    expect(overdue.getByText('Staff are trained to give medicines safely')).toBeInTheDocument()
    expect(overdue.getByText('Book the online course.')).toBeInTheDocument()
    expect(overdue.getByText(/^Due 10\/01\/2020 · \d+ days overdue$/)).toBeInTheDocument()
    expect(overdue.getByText('Safe › Medicines optimisation')).toBeInTheDocument()
    expect(overdue.getByText('November mock inspection')).toBeInTheDocument()
    expect(overdue.getByText('Given by Sam Manager')).toBeInTheDocument()
    expect(overdue.getByText(/Done it\? Mark it done and say what you did\. Sam Manager will see it/)).toBeInTheDocument()

    const open = within(screen.getByTestId('my-cqc-action-a-2'))
    expect(open.getByText('Open')).toBeInTheDocument()
    expect(open.getByText('No due date')).toBeInTheDocument()

    // Done actions are on their own tab.
    expect(screen.queryByTestId('my-cqc-action-a-3')).not.toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Done (1)' }))
    const done = within(screen.getByTestId('my-cqc-action-a-3'))
    expect(done.getByText('Done')).toBeInTheDocument()
    expect(done.getByText('Done on 02/11/2026')).toBeInTheDocument()
    expect(done.getByText('What you did')).toBeInTheDocument()
    expect(done.getByText('Read and signed it in the policy library.')).toBeInTheDocument()
    expect(done.queryByRole('button', { name: /Mark as done/ })).not.toBeInTheDocument()
  })

  it('after I do my part of an action given to two staff, it waits for the other and is not done yet', async () => {
    state.data = {
      linked: true,
      openCount: 0,
      items: [
        {
          id: 'a-7',
          title: 'Fix: Learning culture (not met)',
          detail: null,
          checkText: null,
          dueAt: null,
          status: 'OPEN',
          completedAt: null,
          myCompletion: { note: 'Shared the incident themes at handover.', completedAt: '2026-11-30T10:00:00Z' },
          doneCount: 1,
          assignedCount: 2,
          statement: null,
          inspection: { id: 'm-1', title: 'November mock inspection' },
          givenBy: 'Sam Manager',
        },
      ],
    }
    const user = userEvent.setup()
    render(<MyCqcActionsPage />)

    // Nothing left for me to do; it sits under Done, marked as waiting for the others.
    expect(within(screen.getByTestId('my-cqc-actions-todo')).getByText('0')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Done (1)' }))
    const card = within(screen.getByTestId('my-cqc-action-a-7'))
    expect(card.getByText('Waiting for others')).toBeInTheDocument()
    expect(card.queryByText('Done')).not.toBeInTheDocument()
    expect(card.getByText('You marked it done on 30/11/2026 · 1 of 2 done')).toBeInTheDocument()
    expect(card.getByText('Shared the incident themes at handover.')).toBeInTheDocument()
    expect(card.queryByRole('button', { name: /Mark as done/ })).not.toBeInTheDocument()
  })

  it('marks an action done only once I say what I did', async () => {
    state.data = {
      linked: true,
      openCount: 1,
      items: [
        {
          id: 'a-9',
          title: 'Retrain night staff on PRN',
          detail: null,
          checkText: null,
          dueAt: null,
          status: 'OPEN',
          completedAt: null,
          myCompletion: null,
          doneCount: 0,
          assignedCount: 1,
          statement: null,
          inspection: { id: 'm-1', title: 'November mock inspection' },
          givenBy: 'Sam Manager',
        },
      ],
    }
    complete.mockReset().mockResolvedValue({})
    const user = userEvent.setup()
    render(<MyCqcActionsPage />)

    await user.click(within(screen.getByTestId('my-cqc-action-a-9')).getByRole('button', { name: /Mark as done/ }))
    const dialog = within(await screen.findByTestId('my-cqc-action-done-dialog'))
    const confirm = dialog.getByRole('button', { name: 'Mark as done' })
    expect(confirm).toBeDisabled()

    await user.type(dialog.getByLabelText('What did you do?'), '  Ran the PRN refresher with the night team  ')
    expect(confirm).toBeEnabled()
    await user.click(confirm)
    expect(complete).toHaveBeenCalledWith({ actionId: 'a-9', note: 'Ran the PRN refresher with the night team' })
  })

  it('says so when the login is not linked to a staff record', () => {
    state.data = { linked: false, items: [] }
    render(<MyCqcActionsPage />)
    expect(screen.getByTestId('my-cqc-actions-not-linked')).toBeInTheDocument()
  })

  it('says so when there are no actions', () => {
    state.data = { linked: true, openCount: 0, items: [] }
    render(<MyCqcActionsPage />)
    expect(screen.getByText('You have no CQC actions at the moment')).toBeInTheDocument()
  })
})
