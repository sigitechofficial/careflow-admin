import type { BradfordFactor } from '@/features/employees/api/employee-absences.api'

const n = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`

/** How a Bradford factor was worked out, for the tooltip. */
export function bradfordTip(b: BradfordFactor): string {
  return `Bradford factor over the last 52 weeks: ${n(b.spells, 'spell')} × ${n(b.spells, 'spell')} × ${n(b.days, 'day')} of sickness`
}
