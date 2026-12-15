import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { OnCallCoverGaps } from '@/features/on-call/api'
import { OnCallCoverGapsCard } from './OnCallCoverGapsCard'

const fetchGaps = vi.fn<() => Promise<OnCallCoverGaps>>()
vi.mock('@/features/on-call/api', async orig => ({
  ...(await orig<typeof import('@/features/on-call/api')>()),
  fetchOnCallCoverGaps: () => fetchGaps(),
}))

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <OnCallCoverGapsCard />
    </QueryClientProvider>,
  )
}

describe('OC-1 on-call cover gaps', () => {
  it('lists the uncovered out-of-hours periods by branch', async () => {
    fetchGaps.mockResolvedValue({
      daysAhead: 7,
      gaps: [{ locationId: 'l1', locationName: 'Greenwich', from: '2026-12-18T17:00:00Z', to: '2026-12-21T09:00:00Z' }],
    })
    renderCard()
    expect(await screen.findByText(/No on-call cover for 1 out-of-hours period in the next 7 days/)).toBeTruthy()
    expect(screen.getByText('Greenwich')).toBeTruthy()
  })

  it('says all is covered only once the answer is in', async () => {
    let resolve!: (v: OnCallCoverGaps) => void
    fetchGaps.mockReturnValue(new Promise(r => (resolve = r)))
    renderCard()
    expect(screen.queryByTestId('on-call-cover-ok')).toBeNull()
    resolve({ daysAhead: 7, gaps: [] })
    expect(await screen.findByTestId('on-call-cover-ok')).toBeTruthy()
  })

  it('shows nothing when the warning is switched off', async () => {
    fetchGaps.mockResolvedValue({ daysAhead: null, gaps: [] })
    const { container } = renderCard()
    await new Promise(r => setTimeout(r, 20))
    expect(container.textContent).toBe('')
  })
})
