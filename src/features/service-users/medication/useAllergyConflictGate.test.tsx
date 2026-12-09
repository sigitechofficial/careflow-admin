import { describe, expect, it, vi } from 'vitest'
import * as React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/shared/api/api-client'
import { MEDICATION_ALLERGY_CONFLICT_CODE, useAllergyConflictGate } from './useAllergyConflictGate'

const conflict = (canOverride: boolean) =>
  new ApiError('conflict', 409, {
    code: MEDICATION_ALLERGY_CONFLICT_CODE,
    message: canOverride
      ? 'Amoxicillin conflicts with the recorded Penicillin allergy (Penicillins). To prescribe it anyway, give an override reason of at least 10 characters.'
      : 'Amoxicillin conflicts with the recorded Penicillin allergy (Penicillins). A manager can prescribe it with an override reason.',
    canOverride,
    matches: [{ allergy: 'Penicillin', kind: 'direct', classLabel: 'Penicillins' }],
  })

function Harness({ attempt, onDone }: { attempt: (r?: string) => Promise<string>; onDone: (v: string | null) => void }) {
  const gate = useAllergyConflictGate()
  return (
    <>
      <button type="button" onClick={() => void gate.run(attempt).then(onDone, () => onDone('error'))}>
        Save
      </button>
      {gate.dialog}
    </>
  )
}

describe('useAllergyConflictGate (JRY-134)', () => {
  it('asks a permitted user for a reason and resends the save with it', async () => {
    const attempt = vi.fn(async (reason?: string) => {
      if (!reason) throw conflict(true)
      return `saved:${reason}`
    })
    const onDone = vi.fn()
    render(<Harness attempt={attempt} onDone={onDone} />)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Allergy conflict')).toBeInTheDocument()
    expect(screen.getByText('Penicillin')).toBeInTheDocument()

    // Too short: refused in the dialog, nothing resent.
    await userEvent.type(screen.getByLabelText(/Override reason/), 'GP ok')
    await userEvent.click(screen.getByRole('button', { name: 'Prescribe anyway' }))
    expect(screen.getByText('Give a reason of at least 10 characters')).toBeInTheDocument()
    expect(attempt).toHaveBeenCalledTimes(1)

    await userEvent.type(screen.getByLabelText(/Override reason/), ' confirmed the rash was viral')
    await userEvent.click(screen.getByRole('button', { name: 'Prescribe anyway' }))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('saved:GP ok confirmed the rash was viral'))
    expect(attempt).toHaveBeenLastCalledWith('GP ok confirmed the rash was viral')
  })

  it('shows the conflict without a reason box to a user who cannot override, and resolves null on close', async () => {
    const attempt = vi.fn(async () => {
      throw conflict(false)
    })
    const onDone = vi.fn()
    render(<Harness attempt={attempt} onDone={onDone} />)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText(/A manager can prescribe it/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Override reason/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Prescribe anyway' })).not.toBeInTheDocument()

    await userEvent.click(screen.getAllByRole('button', { name: 'Close' })[0])
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(null))
    expect(attempt).toHaveBeenCalledTimes(1)
  })

  it('passes other errors through unchanged', async () => {
    const attempt = vi.fn(async () => {
      throw new ApiError('Validation failed', 400, { code: 'VALIDATION_ERROR' })
    })
    const onDone = vi.fn()
    render(<Harness attempt={attempt} onDone={onDone} />)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('error'))
    expect(screen.queryByText('Allergy conflict')).not.toBeInTheDocument()
  })
})
