import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/shared/api/api-client'
import { AbsenceSaveQuestionDialog } from './AbsenceSaveQuestionDialog'
import {
  absenceSaveQuestion,
  type AbsenceBookedVisitsQuestion,
  type AbsenceOverlapQuestion,
} from '@/features/employees/api/employee-absences.api'

const overlap = (over: Partial<AbsenceOverlapQuestion> = {}): AbsenceOverlapQuestion => ({
  code: 'ABSENCE_OVERLAP',
  message: 'This overlaps another absence for the same person.',
  canSaveAnyway: true,
  canReplace: true,
  overlaps: [
    {
      id: 'a1',
      recordId: 'ABS-0001',
      absenceType: 'Holiday',
      fromDateTime: '2027-07-01T08:00:00Z',
      toDateTime: '2027-07-01T16:00:00Z',
      fromHoliday: false,
      ifReplaced: 'split in two around the new absence',
    },
  ],
  ...over,
})

const visits: AbsenceBookedVisitsQuestion = {
  code: 'ABSENCE_HAS_BOOKED_VISITS',
  message: 'They are booked on 3 visits during this absence.',
  total: 3,
  visits: [
    { scheduledJobId: 'j1', jobName: 'Morning call', serviceUserName: 'Abeeha Test', start: '2027-07-01T09:00:00Z', end: null },
  ],
}

const noop = () => {}

describe('AB-1 / AB-2 absence save questions', () => {
  it('reads the question from a 409 and ignores other errors', () => {
    expect(absenceSaveQuestion(new ApiError('x', 409, overlap()))?.code).toBe('ABSENCE_OVERLAP')
    expect(absenceSaveQuestion(new ApiError('x', 409, visits))?.code).toBe('ABSENCE_HAS_BOOKED_VISITS')
    expect(absenceSaveQuestion(new ApiError('x', 409, { code: 'OTHER' }))).toBeNull()
    expect(absenceSaveQuestion(new ApiError('x', 400, overlap()))).toBeNull()
  })

  it('overlap (warn): lists the record and offers keep both or replace', async () => {
    const onOverlap = vi.fn()
    render(<AbsenceSaveQuestionDialog question={overlap()} onOverlap={onOverlap} onVisits={noop} onCancel={noop} />)
    expect(screen.getByText(/ABS-0001 · Holiday/)).toBeInTheDocument()
    expect(screen.getByText(/If replaced: split in two/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Replace the overlapping part' }))
    expect(onOverlap).toHaveBeenCalledWith('REPLACE')
    await userEvent.click(screen.getByRole('button', { name: 'Keep both' }))
    expect(onOverlap).toHaveBeenCalledWith('SAVE_ANYWAY')
  })

  it('overlap (refuse): no "keep both"; a holiday booking cannot be replaced here', () => {
    render(
      <AbsenceSaveQuestionDialog
        question={overlap({
          canSaveAnyway: false,
          canReplace: false,
          overlaps: [{ ...overlap().overlaps[0], fromHoliday: true }],
        })}
        onOverlap={noop}
        onVisits={noop}
        onCancel={noop}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Keep both' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Replace the overlapping part' })).not.toBeInTheDocument()
    expect(screen.getByText(/change the dates on the holiday/)).toBeInTheDocument()
  })

  it('booked visits: take them off or keep them', async () => {
    const onVisits = vi.fn()
    render(<AbsenceSaveQuestionDialog question={visits} onOverlap={noop} onVisits={onVisits} onCancel={noop} />)
    expect(screen.getByText('Abeeha Test')).toBeInTheDocument()
    expect(screen.getByText(/and 2 more/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Take them off' }))
    expect(onVisits).toHaveBeenCalledWith('UNASSIGN')
    await userEvent.click(screen.getByRole('button', { name: 'Keep the visits' }))
    expect(onVisits).toHaveBeenCalledWith('KEEP')
  })
})
