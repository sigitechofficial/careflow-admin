import type { EmployeeDayRow } from '@/features/scheduling/types/scheduling.types'

/**
 * S-3: the rows of the rota board. Staff whose role is not "shown on the rota board" are left out, except on a day
 * they have a visit, so no visit is ever hidden. Staff with no role are shown.
 */
export function splitRotaBoardRows(
  rows: EmployeeDayRow[],
  roles: Array<{ id: string; showOnRotaBoard?: boolean }>,
): { rows: EmployeeDayRow[]; hidden: EmployeeDayRow[] } {
  const off = new Set(roles.filter(r => r.showOnRotaBoard === false).map(r => r.id))
  if (!off.size) return { rows, hidden: [] }
  const shown: EmployeeDayRow[] = []
  const hidden: EmployeeDayRow[] = []
  for (const row of rows) {
    const roleId = row.employee.role?.id
    if (roleId && off.has(roleId) && row.allocations.length === 0) hidden.push(row)
    else shown.push(row)
  }
  return { rows: shown, hidden }
}
