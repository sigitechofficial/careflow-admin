import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/shared/api/api-client'
import { careStartRefusal, type CareStartReadiness } from './care-start.types'
import { CareStartBlockedDialog } from './CareStartBlockedDialog'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

const readiness: CareStartReadiness = {
  serviceUserId: 'su1',
  status: { code: 'PRE_ADMISSION', name: 'Pre-admission' },
  terminal: false,
  rosterableStatus: false,
  at: '2026-12-10',
  gates: [
    { code: 'ASSESSMENT', label: 'Initial assessment reviewed and care start approved', mode: 'BLOCK', met: true, detail: 'Reviewed', fix: null, override: null },
    {
      code: 'FUNDING',
      label: 'Funding line in force and ready to bill',
      mode: 'BLOCK',
      met: false,
      detail: 'No funding line in force on 10 Dec 2026',
      fix: { tab: 'funding', label: 'Add or date the funding line' },
      override: null,
    },
    { code: 'CARE_PLAN', label: 'Current published care plan', mode: 'WARN', met: false, detail: 'No published care plan', fix: null, override: null },
    { code: 'AGREEMENT', label: 'Signed care agreement (private clients)', mode: 'OFF', met: true, detail: 'Not checked', fix: null, override: null },
  ],
  blocking: ['FUNDING'],
  warnings: ['CARE_PLAN'],
  ready: false,
  establishedBeforePolicy: false,
}

describe('RP-12 care-start refusal', () => {
  it('reads the gates and override flag from a 409 and ignores other errors', () => {
    const e = new ApiError('no', 409, { code: 'CARE_START_NOT_READY', message: 'Cannot make the person active yet.', readiness, canOverride: true })
    expect(careStartRefusal(e)).toEqual(expect.objectContaining({ code: 'CARE_START_NOT_READY', canOverride: true, readiness }))
    expect(careStartRefusal(new ApiError('dup', 409, { code: 'DUPLICATE_SERVICE_USER' }))).toBeNull()
    expect(careStartRefusal(new ApiError('x', 400, { code: 'CARE_START_NOT_READY' }))).toBeNull()
  })

  it('lists the checks (not the ones switched off) and lets a manager override with a long enough reason', async () => {
    const onOverride = vi.fn()
    render(
      <CareStartBlockedDialog
        refusal={{ code: 'CARE_START_NOT_READY', message: 'Cannot make Ada active yet.', readiness, canOverride: true, reasons: [] }}
        serviceUserId="su1"
        action="make Ada active"
        minReasonLength={20}
        onOverride={onOverride}
        onClose={() => undefined}
      />,
    )
    expect(screen.getByText('No funding line in force on 10 Dec 2026')).toBeInTheDocument()
    expect(screen.getByText('No published care plan')).toBeInTheDocument()
    // A short summary above the list, not the server sentence that repeats every gate.
    expect(screen.getByTestId('care-start-blocked-summary')).toHaveTextContent('1 required check is not met; 1 recommended check is also open.')
    expect(screen.queryByText('Cannot make Ada active yet.')).toBeNull()
    expect(screen.queryByTestId('care-start-gate-AGREEMENT')).toBeNull()
    const submit = screen.getByTestId('care-start-override-submit')
    expect(submit).toBeDisabled()
    await userEvent.type(screen.getByLabelText(/Start care anyway/), 'Council confirmed funding by phone')
    expect(submit).toBeEnabled()
    await userEvent.click(submit)
    expect(onOverride).toHaveBeenCalledWith('Council confirmed funding by phone')
  })

  it('offers no override to someone without the permission', () => {
    render(
      <CareStartBlockedDialog
        refusal={{ code: 'CARE_START_NOT_READY', message: 'Cannot make Ada active yet.', readiness, canOverride: false, reasons: [] }}
        action="make Ada active"
        onOverride={() => undefined}
        onClose={() => undefined}
      />,
    )
    expect(screen.queryByTestId('care-start-override-submit')).toBeNull()
    expect(screen.getByText(/ask a manager who can override/)).toBeInTheDocument()
  })
})
