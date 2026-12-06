import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import type { OnboardingQueueRow, OnboardingState } from './onboarding.api'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, ...rest }: { children: React.ReactNode }) => <a {...(rest as object)}>{children}</a>,
}))
vi.mock('@/features/locations/hooks/useGlobalLocationScope', () => ({ useGlobalLocationScope: () => ({ locationId: 'loc-g' }) }))

const state: OnboardingState = {
  serviceUserId: 'su1',
  name: 'Ann Lee',
  status: { code: 'PRE_ADMISSION', name: 'Pre-admission' },
  stage: 'FUNDING',
  stageLabel: 'Funding',
  complete: false,
  steps: [
    { code: 'ENQUIRY', label: 'Enquiry', state: 'DONE', detail: 'From ENQ-1', fix: null },
    { code: 'CONVERTED', label: 'Converted', state: 'DONE', detail: 'Enquiry won', fix: null },
    { code: 'ASSESSMENT', label: 'Assessment', state: 'DONE', detail: 'ok', fix: null },
    { code: 'FUNDING', label: 'Funding', state: 'CURRENT', detail: 'No funding line in force on 7 Dec 2026', fix: { tab: 'funding', label: 'Add or date the funding line' } },
    { code: 'CHARGE_CARD', label: 'Charge card', state: 'TODO', detail: 'x', fix: null },
    { code: 'CARE_PLAN', label: 'Care plan', state: 'WARNING', detail: 'No published care plan', fix: null },
    { code: 'ACTIVE', label: 'Active', state: 'TODO', detail: 'x', fix: null },
  ],
  blockers: ['Funding: No funding line in force on 7 Dec 2026', 'Draft care package from the accepted quote: not made (boom)'],
  since: '2026-12-04T09:00:00Z',
  daysInStage: 3,
  owner: { id: 'u9', name: 'Sam Owner' },
  enquiry: { id: 'e1', referenceNumber: 'ENQ-1' },
  sideEffects: [{ id: 'se1', label: 'Draft care package from the accepted quote', status: 'FAILED', lastError: 'boom' }],
}

const retry = vi.fn()
const queueArgs: unknown[] = []
vi.mock('./useOnboarding', () => ({
  useOnboarding: () => ({ data: state }),
  useRetryConversionStep: () => ({ mutate: retry, isPending: false }),
  useOnboardingQueue: (p: unknown) => {
    queueArgs.push(p)
    return { isLoading: false, data: { rows: [{ ...state, branch: { id: 'loc-g', name: 'Greenwich' } } as OnboardingQueueRow], byStage: { FUNDING: 1 } } }
  },
}))

import { OnboardingStepper } from './OnboardingStepper'
import OnboardingQueuePage from './OnboardingQueuePage'

describe('RP-16 onboarding tracker', () => {
  it('the header stepper shows each step from the API, the current blocker with its fix link, and retries a conversion step not made', () => {
    render(<OnboardingStepper serviceUserId="su1" />)
    expect(screen.getByText('At Funding for 3 days · owner Sam Owner')).toBeInTheDocument()
    const funding = screen.getByTestId('onboarding-step-FUNDING')
    expect(funding).toHaveAttribute('data-state', 'CURRENT')
    expect(within(funding).getByText('No funding line in force on 7 Dec 2026')).toBeInTheDocument()
    expect(within(funding).getByText('Add or date the funding line')).toBeInTheDocument()
    expect(screen.getByTestId('onboarding-step-CARE_PLAN')).toHaveAttribute('data-state', 'WARNING')
    within(screen.getByTestId('onboarding-side-effects')).getByRole('button', { name: /Retry/ }).click()
    expect(retry).toHaveBeenCalledWith({ enquiryId: 'e1', effectId: 'se1' }, expect.anything())
  })

  it('the queue lists who is blocked, on what, for how long and who owns it, for the branch picked in the header', () => {
    render(<OnboardingQueuePage />)
    expect(queueArgs.at(-1)).toEqual({ locationId: 'loc-g', stage: undefined, ownerId: undefined })
    const row = screen.getByTestId('onboarding-row-su1')
    expect(row).toHaveTextContent('Ann Lee')
    expect(row).toHaveTextContent('Greenwich')
    expect(row).toHaveTextContent('Funding: No funding line in force on 7 Dec 2026')
    expect(row).toHaveTextContent('Sam Owner')
    expect(screen.getByRole('option', { name: 'Funding (1)' })).toBeInTheDocument()
  })
})
