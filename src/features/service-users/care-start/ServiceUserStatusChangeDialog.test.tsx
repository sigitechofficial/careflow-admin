import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/shared/api/api-client'
import type { CareStartReadiness } from './care-start.types'
import { ServiceUserStatusChangeDialog } from './ServiceUserStatusChangeDialog'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

let perms: string[] = []
vi.mock('@/features/auth/store', () => ({
  useAuthStore: (sel: (s: { can: (p: string) => boolean }) => unknown) => sel({ can: (p: string) => perms.includes(p) }),
}))

vi.mock('@/features/service-users/hooks/useServiceUserLookups', () => ({
  useServiceUserLookups: () => ({
    data: {
      statuses: [
        { id: 'st-pre', code: 'PRE_ADMISSION', name: 'Pre-admission' },
        { id: 'st-active', code: 'ACTIVE', name: 'Active' },
        { id: 'st-hold', code: 'ON_HOLD', name: 'On hold' },
        { id: 'st-dead', code: 'DECEASED', name: 'Deceased' },
        { id: 'st-dis', code: 'DISCHARGED', name: 'Discharged' },
      ],
    },
  }),
}))

const readiness: CareStartReadiness = {
  serviceUserId: 'su1',
  personName: 'Aisha Mohammed',
  status: { code: 'PRE_ADMISSION', name: 'Pre-admission' },
  terminal: false,
  rosterableStatus: false,
  at: '2026-12-06',
  gates: [
    {
      code: 'FUNDING',
      label: 'Funding line in force and ready to bill',
      mode: 'BLOCK',
      met: false,
      detail: 'No funding line in force on 6 Dec 2026',
      fix: { tab: 'funding', label: 'Add or date the funding line' },
      override: null,
    },
  ],
  blocking: ['FUNDING'],
  warnings: [],
  ready: false,
  establishedBeforePolicy: false,
  overrideReasonMinLength: 20,
}

const activate = vi.fn()
const change = vi.fn()
const readmit = vi.fn()
vi.mock('./useCareStart', () => ({
  useCareStartReadiness: () => ({ data: readiness }),
  useActivateServiceUser: () => ({ mutate: activate, isPending: false }),
  useChangeServiceUserStatus: () => ({ mutate: change, isPending: false }),
  useReadmitServiceUser: () => ({ mutate: readmit, isPending: false }),
}))

const refusal = new ApiError('Cannot make Aisha Mohammed active yet: 1 required check is not met (…).', 409, {
  code: 'CARE_START_NOT_READY',
  message: 'Cannot make Aisha Mohammed active yet: 1 required check is not met (…).',
  readiness,
  canOverride: true,
})

function open(current = { id: 'st-pre', code: 'PRE_ADMISSION', name: 'Pre-admission' }) {
  render(<ServiceUserStatusChangeDialog open onOpenChange={() => undefined} serviceUserId="su1" name="Aisha Mohammed" current={current} />)
}

describe('RP-60 / RP-63 status change from the person record', () => {
  beforeEach(() => {
    activate.mockReset()
    change.mockReset()
    readmit.mockReset()
  })

  it('a manager who can start care (not edit any status) is offered Active only; a refusal opens the shared dialog with the override', async () => {
    perms = ['service_users.care_start.activate', 'service_users.care_start.override']
    activate.mockImplementationOnce((_body, opts) => opts.onError(refusal))
    open()
    fireEvent.click(screen.getByTestId('status-change-target'))
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Active'])
    fireEvent.click(screen.getByRole('option', { name: 'Active' }))
    expect(screen.getByTestId('status-change-not-ready')).toHaveTextContent('1 required care-start check is not met')
    await userEvent.click(screen.getByTestId('status-change-submit'))
    expect(activate).toHaveBeenCalledWith({ reason: undefined }, expect.anything())
    // The shared blocked dialog: summary, gate list, override.
    expect(screen.getByTestId('care-start-blocked-dialog')).toBeInTheDocument()
    expect(screen.getByTestId('care-start-blocked-summary')).toHaveTextContent('1 required check is not met.')
    expect(screen.getByText('No funding line in force on 6 Dec 2026')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/Start care anyway/), 'Council confirmed funding by phone today')
    await userEvent.click(screen.getByTestId('care-start-override-submit'))
    expect(activate).toHaveBeenLastCalledWith({ reason: undefined, overrideReason: 'Council confirmed funding by phone today' }, expect.anything())
    expect(change).not.toHaveBeenCalled()
  })

  it('someone who can edit any status changes to another status through PATCH /status (never Deceased from here)', async () => {
    perms = ['service_users.status.update']
    open({ id: 'st-active', code: 'ACTIVE', name: 'Active' })
    fireEvent.click(screen.getByTestId('status-change-target'))
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Pre-admission', 'On hold', 'Discharged'])
    fireEvent.click(screen.getByRole('option', { name: 'On hold' }))
    await userEvent.type(screen.getByLabelText(/Note/), 'Hospital stay')
    await userEvent.click(screen.getByTestId('status-change-submit'))
    expect(change).toHaveBeenCalledWith({ statusId: 'st-hold', reason: 'Hospital stay' }, expect.anything())
    expect(activate).not.toHaveBeenCalled()
  })

  it('a discharged person is re-admitted with a reason, not switched', async () => {
    perms = ['service_users.care_start.activate']
    open({ id: 'st-dis', code: 'DISCHARGED', name: 'Discharged' })
    expect(screen.queryByTestId('status-change-target')).toBeNull()
    const button = screen.getByTestId('status-change-readmit')
    expect(button).toBeDisabled()
    await userEvent.type(screen.getByLabelText(/Why are they being re-admitted/), 'Returned home from hospital')
    await userEvent.click(button)
    expect(readmit).toHaveBeenCalledWith({ reason: 'Returned home from hospital' }, expect.anything())
  })
})
