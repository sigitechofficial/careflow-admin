import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TooltipProvider } from '@/shared/ui/tooltip'
import { RotaBoardRolesSetting } from './RotaBoardRolesSetting'

const save = vi.hoisted(() => vi.fn(async () => undefined))
vi.mock('@/features/settings/api/lookups-admin-api', () => ({ setRotaBoardHiddenRoles: save }))
vi.mock('@/features/auth/store', () => ({ useAuthStore: (sel: (s: object) => unknown) => sel({ can: () => true }) }))
const data = {
  roles: [
    { id: 'carer', name: 'Carer', showOnRotaBoard: true },
    { id: 'office', name: 'Office Manager', showOnRotaBoard: false },
  ],
}
vi.mock('@/features/employees/hooks/useEmployees', () => ({ useEmployeeLookups: () => ({ data, isLoading: false }) }))
vi.mock('@/shared/ui/multi-select', () => ({
  MultiSelect: (p: { value: string[]; onChange: (v: string[]) => void }) => (
    <button type="button" onClick={() => p.onChange(['carer', 'office'])}>
      {p.value.join(',')}
    </button>
  ),
}))

describe('Roles shown on the rota board (S-3)', () => {
  it('shows what is saved, and saves the roles left out', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <TooltipProvider>
          <RotaBoardRolesSetting />
        </TooltipProvider>
      </QueryClientProvider>,
    )
    expect(screen.queryByRole('button', { name: 'Save roles' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'carer' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save roles' }))
    await vi.waitFor(() => expect(save).toHaveBeenCalledWith([]))
  })
})
