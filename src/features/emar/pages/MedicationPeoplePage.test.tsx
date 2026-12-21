import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import * as React from 'react'
import MedicationPeoplePage from './MedicationPeoplePage'
import { onTimeHint } from '@/features/home/module-insights'

let search: { show?: string } = {}
const navigate = vi.fn()
vi.mock('@tanstack/react-router', async orig => ({
  ...(await orig<object>()),
  useNavigate: () => navigate,
  useSearch: () => search,
  Link: ({ to, params, search: s, children }: { to: string; params?: { serviceUserId?: string }; search?: object; children: React.ReactNode }) => (
    <a href={`${to.replace('$serviceUserId', params?.serviceUserId ?? '')}?${new URLSearchParams(s as Record<string, string>)}`}>{children}</a>
  ),
}))
vi.mock('@/features/locations/hooks/useGlobalLocationScope', () => ({ useGlobalLocationScope: () => ({ locationId: null }) }))
const person = {
  id: 'su-1',
  firstName: 'Abeeha',
  lastName: 'Test',
  branch: 'Greenwich',
  activeMedicines: 2,
  supportLevel: null,
  supportSource: null,
  hasAssessment: true,
  lastReviewDate: null,
  nextReviewDate: null,
  reviewState: 'NEVER_REVIEWED',
}
const useMedicationPeople = vi.fn((_: object) => ({
  data: {
    total: 2,
    counts: { noSupportLevel: 1, reviewOverdue: 0, reviewDueSoon: 0, neverReviewed: 2 },
    reviewDueSoonDays: 30,
    people: [person],
  },
  isLoading: false,
  isFetching: false,
  isError: false,
}))
vi.mock('@/features/emar/hooks/useEmar', async orig => ({
  ...(await orig<object>()),
  useMedicationPeople: (p: object) => useMedicationPeople(p),
}))

describe('Support levels & reviews (M-4, M-2)', () => {
  it('lists who has no support level and links straight to where it is set', () => {
    search = { show: 'NO_SUPPORT_LEVEL' }
    render(<MedicationPeoplePage />)
    expect(useMedicationPeople).toHaveBeenCalledWith({ locationId: null, filter: 'NO_SUPPORT_LEVEL' })
    expect(screen.getByText('Not recorded')).toBeInTheDocument()
    expect(screen.getByText('Not answered in the assessment (section 9)')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Set support level' })).toHaveAttribute(
      'href',
      '/service-users/su-1/medication?view=support',
    )
  })

  it('opens the reviews tab from the review lists', () => {
    search = { show: 'NEVER_REVIEWED' }
    render(<MedicationPeoplePage />)
    expect(screen.getByRole('link', { name: 'Record a review' })).toHaveAttribute(
      'href',
      '/service-users/su-1/medication?view=med-reviews',
    )
  })
})

describe('onTimeHint (M-1)', () => {
  const doses = (over: object) => ({ timed: 0, onTime: 0, prnGiven: 0, noDueTime: 0, ...over }) as never
  it('accounts for every given dose', () => {
    expect(onTimeHint(doses({ timed: 5, onTime: 4, prnGiven: 3, noDueTime: 1 }))).toBe(
      '4 of 5 doses with a due time · not counted: 3 PRN, 1 with no due time',
    )
    expect(onTimeHint(doses({ prnGiven: 4 }))).toBe('No doses with a due time in this period · not counted: 4 PRN')
  })
})
