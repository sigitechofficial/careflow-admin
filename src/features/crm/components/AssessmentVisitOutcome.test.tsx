import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { Enquiry } from '@/features/crm/types/crm.types'
import { AssessmentVisitOutcome } from './AssessmentVisitOutcome'

const mutate = vi.fn()
vi.mock('@/features/crm/hooks/useCrm', () => ({ useRecordAssessmentOutcome: () => ({ mutate, isPending: false }) }))

const NOW = new Date('2026-12-06T12:00:00Z')
const base = { id: 'e1', stage: 'ASSESSMENT', assessmentAt: '2026-12-05T10:00:00Z', assessmentOutcome: null } as unknown as Enquiry

describe('RP-09 assessment visit outcome', () => {
  beforeEach(() => mutate.mockReset())

  it('after the visit time, asks what happened and records it', () => {
    render(<AssessmentVisitOutcome enquiry={base} canManage now={NOW} />)
    expect(screen.getByTestId('assessment-visit-outcome-due')).toHaveTextContent('record what happened')
    fireEvent.change(screen.getByLabelText('Visit note'), { target: { value: 'Nobody home' } })
    fireEvent.click(screen.getByTestId('assessment-visit-no-show-button'))
    expect(mutate).toHaveBeenCalledWith({ outcome: 'NO_SHOW', note: 'Nobody home' }, expect.anything())
  })

  it('before the visit, or once decided, asks nothing', () => {
    const { container, rerender } = render(<AssessmentVisitOutcome enquiry={{ ...base, assessmentAt: '2026-12-09T10:00:00Z' }} canManage now={NOW} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<AssessmentVisitOutcome enquiry={{ ...base, stage: 'WON' }} canManage now={NOW} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('a missed visit offers Book again; an attended one says the assessment still needs submitting', () => {
    const rebook = vi.fn()
    const { rerender } = render(<AssessmentVisitOutcome enquiry={{ ...base, assessmentOutcome: 'NO_SHOW' }} canManage onRebook={rebook} now={NOW} />)
    fireEvent.click(screen.getByRole('button', { name: 'Book again' }))
    expect(rebook).toHaveBeenCalled()
    rerender(<AssessmentVisitOutcome enquiry={{ ...base, assessmentOutcome: 'ATTENDED' }} canManage now={NOW} />)
    expect(screen.getByTestId('assessment-visit-attended')).toHaveTextContent('once the initial assessment is submitted')
  })
})
