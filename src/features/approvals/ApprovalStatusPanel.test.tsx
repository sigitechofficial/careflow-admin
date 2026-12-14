import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ApprovalRequest } from './approvals.api'
import { ApprovalStatusPanel } from './ApprovalStatusPanel'

const approveRequest = vi.fn(async () => ({}))
const rejectRequest = vi.fn(async () => ({}))
vi.mock('./approvals.api', async (orig) => ({
  ...(await orig<typeof import('./approvals.api')>()),
  approveRequest: (...a: unknown[]) => approveRequest(...(a as [])),
  rejectRequest: (...a: unknown[]) => rejectRequest(...(a as [])),
  cancelRequest: vi.fn(async () => ({})),
}))
vi.mock('@/shared/lib/toast', () => ({ toastSuccess: vi.fn(), toastApiError: vi.fn() }))

function request(over: Partial<ApprovalRequest> = {}): ApprovalRequest {
  return {
    id: 'req-1',
    kind: 'INVOICE_RUN',
    kindLabel: 'Invoice run approval',
    status: 'PENDING',
    title: 'Invoice run INV-1042 · Nov 2026',
    amount: '1200.00',
    measure: '1200.00',
    unit: 'GBP',
    subjectType: 'InvoiceRun',
    subjectId: 'run-1',
    serviceUserId: null,
    locationId: null,
    link: '/billing/invoice-runs/run-1',
    snapshot: {},
    policy: { requireSecondPerson: true, threshold: null },
    requestedBy: { id: 'maker', name: 'Mia Maker' },
    requestedAt: '2026-12-07T09:00:00.000Z',
    requestReason: null,
    preparedBy: [{ id: 'maker', name: 'Mia Maker' }],
    decidedBy: null,
    decidedAt: null,
    decisionMode: null,
    decisionReason: null,
    canApprove: false,
    cannotApproveReason: 'You asked for this approval. Someone else must approve it.',
    canCancel: true,
    ...over,
  }
}

function renderPanel(pending: ApprovalRequest | null, history: ApprovalRequest[] = []) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <ApprovalStatusPanel pending={pending} history={history} />
    </QueryClientProvider>,
  )
}

describe('ApprovalStatusPanel (RP-37 maker / checker)', () => {
  it('the person who asked sees why they cannot approve, and can withdraw; no Approve button', () => {
    renderPanel(request())
    expect(screen.getByTestId('approval-pending')).toHaveTextContent('Asked by Mia Maker')
    expect(screen.queryByTestId('approval-approve')).not.toBeInTheDocument()
    expect(screen.getByTestId('approval-cannot-approve')).toHaveTextContent('Someone else must approve it')
    expect(screen.getByTestId('approval-cancel')).toBeInTheDocument()
  })

  it('a checker approves, with an optional note', async () => {
    renderPanel(request({ canApprove: true, cannotApproveReason: null, canCancel: true }))
    fireEvent.click(screen.getByTestId('approval-approve'))
    fireEvent.change(screen.getByTestId('approval-reason'), { target: { value: 'Matches the rota' } })
    fireEvent.click(screen.getByTestId('approval-confirm'))
    await waitFor(() => expect(approveRequest).toHaveBeenCalledWith('req-1', 'Matches the rota'))
  })

  it('a rejection needs a reason of at least 5 characters', async () => {
    renderPanel(request({ canApprove: true, cannotApproveReason: null }))
    fireEvent.click(screen.getByTestId('approval-reject'))
    expect(screen.getByTestId('approval-confirm')).toBeDisabled()
    fireEvent.change(screen.getByTestId('approval-reason'), { target: { value: 'Wrong period' } })
    fireEvent.click(screen.getByTestId('approval-confirm'))
    await waitFor(() => expect(rejectRequest).toHaveBeenCalledWith('req-1', 'Wrong period'))
  })

  it('shows earlier decisions with who decided and how', () => {
    renderPanel(null, [
      request({
        id: 'req-0',
        status: 'APPROVED',
        decisionMode: 'SECOND_PERSON',
        decidedBy: { id: 'checker', name: 'Cal Checker' },
        decidedAt: '2026-12-07T10:00:00.000Z',
      }),
    ])
    expect(screen.getByTestId('approval-history')).toHaveTextContent('Approved by a second person · Cal Checker')
  })
})
