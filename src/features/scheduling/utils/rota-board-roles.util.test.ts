import { describe, expect, it } from 'vitest'
import type { EmployeeDayRow } from '@/features/scheduling/types/scheduling.types'
import { splitRotaBoardRows } from './rota-board-roles.util'

const row = (id: string, roleId: string | null, visits = 0) =>
  ({
    employee: { id, role: roleId ? { id: roleId, name: roleId } : null },
    allocations: Array.from({ length: visits }, (_, i) => ({ id: `a${i}` })),
  }) as unknown as EmployeeDayRow

describe('splitRotaBoardRows (S-3)', () => {
  const roles = [
    { id: 'carer', showOnRotaBoard: true },
    { id: 'office', showOnRotaBoard: false },
  ]

  it('leaves office roles out, but never someone with a visit that day', () => {
    const { rows, hidden } = splitRotaBoardRows(
      [row('a', 'carer'), row('b', 'office'), row('c', 'office', 1), row('d', null)],
      roles,
    )
    expect(rows.map(r => r.employee.id)).toEqual(['a', 'c', 'd'])
    expect(hidden.map(r => r.employee.id)).toEqual(['b'])
  })

  it('shows everyone when every role is shown', () => {
    const all = [row('b', 'office')]
    expect(splitRotaBoardRows(all, [{ id: 'office' }]).rows).toBe(all)
  })
})
