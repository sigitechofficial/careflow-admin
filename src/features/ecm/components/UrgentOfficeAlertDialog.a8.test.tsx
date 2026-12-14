import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

const navigate = vi.hoisted(() => vi.fn())
vi.mock('@tanstack/react-router', async importOriginal => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useNavigate: () => navigate,
}))
vi.mock('@/features/ecm/hooks/useEcm', () => {
  const mutation = { isPending: false, mutate: vi.fn(), mutateAsync: vi.fn() }
  return {
    useAcknowledgeEcmException: () => ({ ...mutation, acknowledgeAll: vi.fn(() => Promise.resolve()) }),
    useAllowVisitContinue: () => mutation,
    useAuthoriseCheckInMethodGrant: () => mutation,
    useRejectCheckInMethodGrant: () => mutation,
  }
})
vi.mock('@/features/scheduling/hooks/useVisitVoiceNotes', () => ({
  useVisitVoiceNotes: () => ({ groups: [] }),
}))

import { UrgentOfficeAlertDialog } from './UrgentOfficeAlertDialog'
import type { UrgentOfficeDialogState } from '@/features/ecm/utils/ecm-urgent-dialog.util'

function stateWith(kind: 'CARER_SOS' | 'LEFT_VISIT_AREA'): UrgentOfficeDialogState {
  return {
    activeJobId: 'job-1',
    pickerOpen: false,
    visits: [
      {
        scheduledJobId: 'job-1',
        deferred: false,
        alerts: [
          {
            exceptionId: 'ex-1',
            scheduledJobId: 'job-1',
            kind,
            title: kind === 'CARER_SOS' ? 'Carer SOS' : 'Left visit area',
            message: 'Abeeha test',
            createdAt: '2026-12-14T10:00:00.000Z',
          },
        ],
      },
    ],
  }
}

function renderDialog(kind: 'CARER_SOS' | 'LEFT_VISIT_AREA') {
  const onLater = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
    <UrgentOfficeAlertDialog
      state={stateWith(kind)}
      rows={[]}
      onSelectVisit={vi.fn()}
      onLater={onLater}
      onRemoveKind={vi.fn()}
      onRemoveException={vi.fn()}
      onPickerOpenChange={vi.fn()}
    />
    </QueryClientProvider>,
  )
  return { onLater }
}

describe('A8: Open visit', () => {
  it('on a live SOS opens the visit in ECM and does not snooze the SOS', () => {
    navigate.mockClear()
    const { onLater } = renderDialog('CARER_SOS')
    fireEvent.click(screen.getByRole('button', { name: 'Open visit' }))
    expect(navigate).toHaveBeenCalledWith(
      expect.objectContaining({ to: '/ecm/live', search: expect.objectContaining({ jobId: 'job-1' }) }),
    )
    // Not deferred: the host hides it only while that visit is open, and it returns if they leave.
    expect(onLater).not.toHaveBeenCalled()
  })

  it('on other alerts closes as before (Later) and opens the visit', () => {
    navigate.mockClear()
    const { onLater } = renderDialog('LEFT_VISIT_AREA')
    fireEvent.click(screen.getByRole('button', { name: 'Open visit' }))
    expect(onLater).toHaveBeenCalledTimes(1)
    expect(navigate).toHaveBeenCalled()
  })
})
