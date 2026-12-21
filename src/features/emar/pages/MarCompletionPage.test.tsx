import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import * as React from 'react'
import MarCompletionPage, { completionNotCounted } from './MarCompletionPage'
import type { MarCompletion } from '@/features/emar/hooks/useEmar'

vi.mock('@tanstack/react-router', async orig => ({
  ...(await orig<object>()),
  Link: ({ to, params, children }: { to: string; params?: { serviceUserId?: string }; children: React.ReactNode }) => (
    <a href={to.replace('$serviceUserId', params?.serviceUserId ?? '')}>{children}</a>
  ),
}))
vi.mock('@/features/locations/hooks/useGlobalLocationScope', () => ({ useGlobalLocationScope: () => ({ locationId: null }) }))
const counts = { due: 4, given: 1, notGiven: 1, missed: 1, noRecord: 1, notOnVisit: 3, familyOrSelf: 0, percent: 50 }
const data: MarCompletion = {
  ...counts,
  rangeStart: '2026-07-01',
  rangeEnd: '2026-07-30',
  days: 30,
  noSetTimeMedicines: 1,
  unclearMedicines: 0,
  people: [{ ...counts, id: 'su-1', firstName: 'Abeeha', lastName: 'Test', branch: 'Greenwich' }],
}
vi.mock('@/features/emar/hooks/useEmar', async orig => ({
  ...(await orig<object>()),
  useMarCompletion: () => ({ data, isLoading: false, isFetching: false, isError: false }),
}))

describe('MAR completion (M-2)', () => {
  it('says how the figure is made up and what it leaves out', () => {
    render(<MarCompletionPage />)
    expect(screen.getByText('50% complete: 2 of 4 due doses recorded.')).toBeInTheDocument()
    expect(screen.getByText('1 given, 1 refused, held or not given with a reason, 1 missed, 1 with no record.')).toBeInTheDocument()
    expect(screen.getByText('Not counted: 3 doses no visit covered, 1 medicine with no set time.')).toBeInTheDocument()
    expect(screen.getByText('Abeeha Test')).toBeInTheDocument()
  })

  it('says nothing is left out when nothing is', () => {
    expect(completionNotCounted({ ...data, notOnVisit: 0, noSetTimeMedicines: 0 })).toEqual([])
  })
})
