import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RotaResetDialog } from './VisitPlanRotaResetAction'
import type { RotaResetPreview } from './api'

const REASON = 'Rota generated from the wrong plan version'
const OVERRIDE = 'Branch manager approved this on the phone today'

const preview = (over: Partial<RotaResetPreview> = {}): RotaResetPreview => ({
  serviceUserId: 'su1',
  serviceUserName: 'Ada Lovelace',
  asOf: '2026-12-07T10:00:00Z',
  setting: { enabled: true, noticeHours: 24 },
  requiresOverride: false,
  canOverride: true,
  canReset: true,
  reasonMinLength: 20,
  remove: {
    visits: 3,
    jobs: 3,
    allocations: 2,
    plans: 1,
    pendingHoursApprovals: 0,
    items: [{ scheduledJobId: 'j1', jobName: 'Morning call', start: '2026-12-10T08:00:00Z', status: 'ALLOCATED', carers: 1 }],
    plansRemoved: [{ planId: 'p2', status: 'DRAFT', effectiveFrom: '2026-12-20T00:00:00Z' }],
  },
  kept: {
    visits: 2,
    byReason: [
      { code: 'COMPLETED', label: 'Visit completed', count: 1 },
      { code: 'ON_INVOICE', label: 'On an invoice', count: 1 },
    ],
    items: [],
    plans: [{ planId: 'p1', status: 'ACTIVE', effectiveFrom: '2026-01-01T00:00:00Z', reason: 'IN_FORCE', label: 'The plan has started' }],
  },
  listsCapped: false,
  ...over,
})

describe('RP-90 Reset this person\'s rota dialog', () => {
  it('shows what will be removed and kept, and needs a 20 character reason', async () => {
    const onConfirm = vi.fn()
    render(<RotaResetDialog open preview={preview()} onConfirm={onConfirm} onClose={() => undefined} />)
    expect(screen.getByTestId('rota-reset-remove')).toHaveTextContent('3 future visits, 2 carer allocations, 1 draft or unstarted plan')
    expect(screen.getByTestId('rota-reset-keep')).toHaveTextContent('On an invoice: 1')
    expect(screen.getByTestId('rota-reset-keep')).toHaveTextContent('Visit completed: 1')
    expect(screen.queryByTestId('rota-reset-override')).toBeNull()
    const submit = screen.getByTestId('rota-reset-submit')
    await userEvent.type(screen.getByLabelText('Reason for resetting this rota'), 'too short')
    expect(submit).toBeDisabled()
    await userEvent.clear(screen.getByLabelText('Reason for resetting this rota'))
    await userEvent.type(screen.getByLabelText('Reason for resetting this rota'), REASON)
    await userEvent.click(submit)
    expect(onConfirm).toHaveBeenCalledWith({ reason: REASON })
  })

  it('setting off: explains it and lets a manager go ahead only with an override reason', async () => {
    const onConfirm = vi.fn()
    render(
      <RotaResetDialog
        open
        preview={preview({ setting: { enabled: false, noticeHours: 24 }, requiresOverride: true })}
        onConfirm={onConfirm}
        onClose={() => undefined}
      />,
    )
    expect(screen.getByTestId('rota-reset-override')).toHaveTextContent('Rota reset is turned off')
    await userEvent.type(screen.getByLabelText('Reason for resetting this rota'), REASON)
    const submit = screen.getByTestId('rota-reset-submit')
    expect(submit).toHaveTextContent('Reset rota by override')
    expect(submit).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Manager override reason'), OVERRIDE)
    await userEvent.click(submit)
    expect(onConfirm).toHaveBeenCalledWith({ reason: REASON, overrideReason: OVERRIDE })
  })

  it('setting off without the override permission: no way to submit', () => {
    render(
      <RotaResetDialog
        open
        preview={preview({ setting: { enabled: false, noticeHours: 24 }, requiresOverride: true, canOverride: false, canReset: false })}
        onConfirm={() => undefined}
        onClose={() => undefined}
      />,
    )
    expect(screen.queryByLabelText('Manager override reason')).toBeNull()
    expect(screen.getByTestId('rota-reset-submit')).toBeDisabled()
  })
})
