import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { RoleTask } from '@/features/role-tasks/types'

const useAllRoleTasks = vi.fn()
vi.mock('@/features/role-tasks/hooks', () => ({
  useAllRoleTasks: (q: unknown) => useAllRoleTasks(q),
  useRoleTaskOptions: () => ({
    data: {
      roles: [{ id: 'r-admin', name: 'Admin' }],
      locations: [{ id: 'loc-g', name: 'London · Greenwich' }],
      people: [{ id: 'u-1', name: 'Jane Smith', roles: ['Registered Manager'] }],
      branchRestricted: false,
    },
  }),
}))
vi.mock('@/features/role-tasks/components/RoleTaskRow', () => ({
  RoleTaskRow: ({ task }: { task: RoleTask }) => <li>{task.title}</li>,
}))

import { RoleTaskProgress, groupProgressTasks, progressSummary } from './RoleTaskProgress'

const task = (id: string, dueState: RoleTask['dueState'], extra: Partial<RoleTask> = {}) =>
  ({ id, title: `Task ${id}`, dueState, status: 'OPEN', ...extra }) as RoleTask

describe('Role tasks → Progress', () => {
  beforeEach(() => useAllRoleTasks.mockReset())

  it('groups open tasks as Overdue, Due today and Coming up, skipping empty groups', () => {
    const groups = groupProgressTasks([task('a', 'upcoming'), task('b', 'overdue'), task('c', 'overdue')], 'open')
    expect(groups.map((g) => [g.label, g.tasks.length])).toEqual([
      ['Overdue', 2],
      ['Coming up', 1],
    ])
  })

  it('sums up what is shown', () => {
    expect(progressSummary([task('a', 'overdue'), task('b', 'today'), task('c', 'upcoming')], 'open')).toBe(
      '3 to do · 1 overdue · 1 due today',
    )
    expect(progressSummary([task('a', null, { status: 'DONE', completedLate: true }), task('b', null, { status: 'DONE' })], 'done')).toBe(
      '2 done · 1 done late',
    )
  })

  it('asks for every role and branch at first, and lists the tasks in groups', () => {
    useAllRoleTasks.mockReturnValue({ data: { today: '2026-12-09', tasks: [task('a', 'overdue')] }, isLoading: false })
    render(<RoleTaskProgress />)
    expect(useAllRoleTasks).toHaveBeenCalledWith({ status: 'open', roleId: undefined, locationId: undefined, userId: undefined })
    expect(screen.getByText('Overdue')).toBeTruthy()
    expect(screen.getByText('Task a')).toBeTruthy()
    expect(screen.getByTestId('progress-summary').textContent).toBe('1 to do · 1 overdue')
    expect(screen.queryByTestId('progress-clear')).toBeNull()
  })

  it('says plainly when there is nothing to do', () => {
    useAllRoleTasks.mockReturnValue({ data: { today: '2026-12-09', tasks: [] }, isLoading: false })
    render(<RoleTaskProgress />)
    expect(screen.getByTestId('progress-empty').textContent).toContain('There is nothing to do for any role.')
  })
})
