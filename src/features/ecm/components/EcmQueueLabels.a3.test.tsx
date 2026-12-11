import { describe, expect, it } from 'vitest'
import { queueTagOptions } from './EcmExceptionQueuePanel'
import { sosDisplayList } from './UrgentOfficeAlertDialog'
import { formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'
import type { EcmExceptionRow } from '@/features/ecm/types/ecm.types'

describe('office queue tags come from every page (A3 / A13)', () => {
  it('counts are the server totals, not one page; "Response overdue" label (A10)', () => {
    const { chips, catalog } = queueTagOptions({ LATE_ARRIVAL: 40, OVERDUE: 12 }, 132)
    expect(catalog[0]).toMatchObject({ id: 'all', count: 132 })
    expect(chips.find(c => c.id === 'LATE_ARRIVAL')?.count).toBe(40)
    expect(chips.find(c => c.id === 'OVERDUE')?.label).toBe('Response overdue')
    // Always-listed tags stay in the catalog at 0, but only non-zero ones get a chip.
    expect(catalog.find(c => c.id === 'CARER_SOS')?.count).toBe(0)
    expect(chips.some(c => c.id === 'CARER_SOS')).toBe(false)
  })
})

describe('SOS popup sent-at time (U15)', () => {
  it('keeps the raw timestamp so it is formatted once', () => {
    const createdAt = '2026-12-10T09:15:00.000Z'
    const [item] = sosDisplayList(
      [{ exceptionId: 'e1', createdAt } as never],
      [{ id: 'e1', createdAt, sos: { createdAt, message: 'Help' } } as unknown as EcmExceptionRow],
    )
    expect(item.sentAt).toBe(createdAt)
    expect(formatOrganisationDateTime(item.sentAt)).not.toBe('—')
  })
})

describe('Response overdue tooltip (A10)', () => {
  it('names the minutes the office had to respond', async () => {
    const { responseOverdueHint } = await import('./EcmStatusBadge')
    expect(
      responseOverdueHint([
        {
          createdAt: '2026-12-10T09:00:00Z',
          escalationDeadlineAt: '2026-12-10T09:20:00Z',
          overdue: true,
        },
      ]),
    ).toMatch(/^Alert not handled within 20 min of being raised/)
  })
})
