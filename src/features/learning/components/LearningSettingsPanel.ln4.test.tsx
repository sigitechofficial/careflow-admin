import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const mutateAsync = vi.fn().mockResolvedValue({})
// One object for every render: the panel copies it into its form in an effect.
const settings = { defaultFailedAttemptFeedback: 'WRONG_QUESTIONS', taskRoleOptions: [] }

vi.mock('@/features/learning/hooks/useLearning', () => ({
  useLearningSettings: () => ({
    isLoading: false,
    data: settings,
  }),
  useUpdateLearningSettings: () => ({ mutateAsync, isPending: false }),
}))
vi.mock('@/shared/lib/toast', () => ({ toastSuccess: vi.fn(), toastApiError: vi.fn() }))

import { LearningSettingsPanel } from './LearningSettingsPanel'

/** LN4: the organisation's "After a failed quiz attempt, show" is on Learning settings and is saved. */
describe('LearningSettingsPanel failed-attempt feedback (LN4)', () => {
  it('shows the saved choice and sends it on save', async () => {
    render(<LearningSettingsPanel />)
    expect(screen.getByText('After a failed quiz attempt, show')).toBeInTheDocument()
    expect(screen.getByText('Which questions were wrong')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /save settings/i }))
    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ defaultFailedAttemptFeedback: 'WRONG_QUESTIONS' }),
      ),
    )
  })
})
