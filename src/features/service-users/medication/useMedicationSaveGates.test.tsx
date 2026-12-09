import { describe, expect, it, vi } from 'vitest'
import * as React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/shared/api/api-client'
import {
  MEDICATION_ALLERGY_CONFLICT_CODE,
  MEDICATION_DOSE_NOT_ON_A_VISIT_CODE,
  useMedicationSaveGates,
  type MedicationSaveExtras,
} from './useMedicationSaveGates'

const allergyConflict = (canOverride: boolean) =>
  new ApiError('conflict', 409, {
    code: MEDICATION_ALLERGY_CONFLICT_CODE,
    message: canOverride
      ? 'Amoxicillin conflicts with the recorded Penicillin allergy (Penicillins). To prescribe it anyway, give an override reason of at least 10 characters.'
      : 'Amoxicillin conflicts with the recorded Penicillin allergy (Penicillins). A manager can prescribe it with an override reason.',
    canOverride,
    matches: [{ allergy: 'Penicillin', kind: 'direct', classLabel: 'Penicillins' }],
  })

const notOnAVisit = () =>
  new ApiError('conflict', 409, {
    code: MEDICATION_DOSE_NOT_ON_A_VISIT_CODE,
    message: 'No visit covers 13:00 (every day).',
    uncovered: [
      { dueTime: '13:00', uncoveredDays: ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'] },
    ],
  })

function Harness({
  attempt,
  onDone,
}: {
  attempt: (extras: MedicationSaveExtras) => Promise<string>
  onDone: (v: string | null) => void
}) {
  const gates = useMedicationSaveGates()
  return (
    <>
      <button type="button" onClick={() => void gates.run(attempt).then(onDone, () => onDone('error'))}>
        Save
      </button>
      {gates.dialog}
    </>
  )
}

describe('useMedicationSaveGates', () => {
  it('asks a permitted user for an allergy override reason and resends the save with it (JRY-134)', async () => {
    const attempt = vi.fn(async (extras: MedicationSaveExtras) => {
      if (!extras.allergyOverrideReason) throw allergyConflict(true)
      return `saved:${extras.allergyOverrideReason}`
    })
    const onDone = vi.fn()
    render(<Harness attempt={attempt} onDone={onDone} />)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Allergy conflict')).toBeInTheDocument()
    expect(screen.getByText('Penicillin')).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText(/Override reason/), 'GP ok')
    await userEvent.click(screen.getByRole('button', { name: 'Prescribe anyway' }))
    expect(screen.getByText('Give a reason of at least 10 characters')).toBeInTheDocument()
    expect(attempt).toHaveBeenCalledTimes(1)

    await userEvent.type(screen.getByLabelText(/Override reason/), ' confirmed the rash was viral')
    await userEvent.click(screen.getByRole('button', { name: 'Prescribe anyway' }))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('saved:GP ok confirmed the rash was viral'))
  })

  it('shows the conflict without a reason box to a user who cannot override, and resolves null on close', async () => {
    const attempt = vi.fn(async () => {
      throw allergyConflict(false)
    })
    const onDone = vi.fn()
    render(<Harness attempt={attempt} onDone={onDone} />)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText(/A manager can prescribe it/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Override reason/)).not.toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Close' })[0])
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(null))
    expect(attempt).toHaveBeenCalledTimes(1)
  })

  it('asks how uncovered doses will be given, then answers both gates in one save (JRY-144)', async () => {
    const attempt = vi.fn(async (extras: MedicationSaveExtras) => {
      if (!extras.allergyOverrideReason) throw allergyConflict(true)
      if (!extras.doseCoverageResolution) throw notOnAVisit()
      return JSON.stringify(extras)
    })
    const onDone = vi.fn()
    render(<Harness attempt={attempt} onDone={onDone} />)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    await userEvent.type(await screen.findByLabelText(/Override reason/), 'Prescriber confirmed it is safe')
    await userEvent.click(screen.getByRole('button', { name: 'Prescribe anyway' }))

    expect(await screen.findByText('Dose times with no visit')).toBeInTheDocument()
    expect(screen.getByText(/no visit on every day/)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/^Note/), 'Daughter gives the lunchtime dose')
    await userEvent.click(screen.getByRole('button', { name: 'Save with this note' }))
    expect(screen.getByText('Choose how these doses will be given')).toBeInTheDocument()

    await userEvent.click(screen.getByLabelText(/Family or the person themselves/))
    await userEvent.click(screen.getByRole('button', { name: 'Save with this note' }))
    await waitFor(() =>
      expect(onDone).toHaveBeenCalledWith(
        JSON.stringify({
          allergyOverrideReason: 'Prescriber confirmed it is safe',
          doseCoverageResolution: 'FAMILY_OR_SELF',
          doseCoverageNote: 'Daughter gives the lunchtime dose',
        }),
      ),
    )
    expect(attempt).toHaveBeenCalledTimes(3)
  })

  it('passes other errors through unchanged', async () => {
    const attempt = vi.fn(async () => {
      throw new ApiError('Validation failed', 400, { code: 'VALIDATION_ERROR' })
    })
    const onDone = vi.fn()
    render(<Harness attempt={attempt} onDone={onDone} />)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('error'))
    expect(screen.queryByTestId('medication-save-gate-dialog')).not.toBeInTheDocument()
  })
})
