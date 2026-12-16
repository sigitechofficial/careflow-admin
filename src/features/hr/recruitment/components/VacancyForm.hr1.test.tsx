import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ create: vi.fn(), toast: vi.fn() }))
const none = { data: { data: [] }, isLoading: false }
vi.mock('@/features/employees/hooks/useEmployees', () => ({ useEmployeeLookups: () => ({ data: undefined }) }))
vi.mock('@/features/hr/hooks/useHr', () => ({ useHrEmployees: () => none }))
vi.mock('@/features/hr/recruitment/hooks/useRecruitment', () => ({
  useVacancies: () => none,
  useCreateVacancy: () => ({ mutateAsync: h.create, isPending: false }),
  useUpdateVacancy: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateVacancyStatus: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))
vi.mock('@/shared/lib/toast', () => ({ toastSuccess: h.toast, toastApiError: vi.fn() }))

import { VacancyForm, savedMessage } from './VacancyForm'

describe('VacancyForm', () => {
  beforeEach(() => vi.clearAllMocks())

  it('says what is missing when a draft has no job title, then saves it (HR-1)', async () => {
    h.create.mockResolvedValue({})
    const onDone = vi.fn()
    render(<VacancyForm onDone={onDone} onCancel={() => {}} />)
    const title = screen.getByLabelText(/Job title shown to applicants/)
    expect(title.getAttribute('aria-required')).toBe('true')

    fireEvent.click(screen.getByText('Save as draft'))
    expect(screen.getByRole('alert').textContent).toBe('Give the job a title.')
    expect(h.create).not.toHaveBeenCalled()

    fireEvent.change(title, { target: { value: 'Abeeha Care Worker' } })
    expect(screen.queryByRole('alert')).toBeNull()
    fireEvent.click(screen.getByText('Save as draft'))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(h.create.mock.calls[0]![0]).toMatchObject({ title: 'Abeeha Care Worker', status: 'DRAFT' })
    expect(h.toast.mock.calls[0]![0]).toBe('Draft saved')
  })

  it('says whether the job is on the careers page after every save (HR-3)', () => {
    expect(savedMessage(undefined, 'OPEN')).toEqual(['Vacancy published', 'It is on the careers page now.'])
    expect(savedMessage('DRAFT', 'OPEN')[0]).toBe('Vacancy published')
    expect(savedMessage('OPEN', 'OPEN')).toEqual(['Vacancy saved', 'The changes are on the careers page now.'])
    expect(savedMessage('OPEN', 'CLOSED')).toEqual(['Vacancy closed', 'It is not on the careers page.'])
    expect(savedMessage('OPEN', 'DRAFT')[0]).toBe('Vacancy moved back to draft')
  })
})
