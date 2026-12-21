import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AddMedicationDialog } from './AddMedicationDialog'
import { medicationFormErrors } from './medication-form-errors'

vi.mock('@tanstack/react-router', async orig => ({ ...(await orig<object>()), useNavigate: () => vi.fn() }))

const lookups = { data: { routes: [], types: [], rounds: [], frequencies: [] }, isLoading: false, error: null }
const mutation = { mutateAsync: vi.fn(), isPending: false }
vi.mock('@/features/service-users/hooks/useServiceUserMedicationMutations', async orig => ({
  ...(await orig<object>()),
  useMedicationLookups: () => lookups,
  useCreateServiceUserMedication: () => mutation,
}))

const base = {
  medicationName: 'Paracetamol',
  startDate: '2026-12-16',
  routeChosen: true,
  typeChosen: true,
  isPrn: false,
  prnLimitsError: null,
  weekly: false,
  weekdayCount: 7,
  scheduleCount: 1,
}

describe('M-3: every missing field is shown at once, next to its field', () => {
  it('finds every problem, not only the first', () => {
    const e = medicationFormErrors({
      ...base,
      medicationName: ' ',
      startDate: '',
      routeChosen: false,
      typeChosen: false,
      weekly: true,
      weekdayCount: 0,
      scheduleCount: 0,
    })
    expect(Object.keys(e).sort()).toEqual(['medicationName', 'medicationType', 'route', 'startDate', 'times', 'weekdays'])
    expect(medicationFormErrors(base)).toEqual({})
  })

  it('a PRN medicine needs no times or weekdays', () => {
    expect(medicationFormErrors({ ...base, isPrn: true, scheduleCount: 0, weekly: true, weekdayCount: 0 })).toEqual({})
  })

  it('shows the messages in the dialog and clears each one as it is filled in', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AddMedicationDialog open onOpenChange={vi.fn()} serviceUserId="su-1" canSave onSaved={vi.fn()} />
      </QueryClientProvider>,
    )
    expect(screen.queryByText(/your attention/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save medication' }))
    expect(screen.getByText('Enter the medication name.')).toBeInTheDocument()
    expect(screen.getByText('Choose how the medicine is given.')).toBeInTheDocument()
    expect(screen.getByText('Choose the medication type.')).toBeInTheDocument()
    expect(screen.getByText(/fields need your attention/)).toBeInTheDocument()
    expect(mutation.mutateAsync).not.toHaveBeenCalled()

    await userEvent.type(screen.getByPlaceholderText('Name'), 'Abeeha test medicine')
    expect(screen.queryByText('Enter the medication name.')).not.toBeInTheDocument()
    expect(screen.getByText('Choose how the medicine is given.')).toBeInTheDocument()
  })
})
