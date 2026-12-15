import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { IncidentCqcNotice, incidentCqcSummary } from './IncidentCqcNotice'
import { incidentCqcOutcome, type IncidentCqcOutcome } from '@/features/incidents/api/incidents.api'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to, search }: { children: ReactNode; to: string; search?: { view?: string } }) => (
    <a href={`${to}${search?.view ? `?view=${search.view}` : ''}`}>{children}</a>
  ),
}))

const drafted: IncidentCqcOutcome = {
  drafted: [
    {
      id: 'n1',
      referenceNumber: 'CQCN-2026-0007',
      type: 'DEATH',
      label: 'Death of a person using the service',
      reason: 'Death recorded',
      dueAt: '2026-12-16T10:00:00Z',
    },
  ],
  suggested: [],
}

describe('I-1 CQC notification prompt after an incident', () => {
  it('links to the draft started for a death', () => {
    render(<IncidentCqcNotice outcome={drafted} canOpen />)
    expect(screen.getByText('This needs a CQC notification')).toBeTruthy()
    expect(screen.getByText(/Open draft CQCN-2026-0007/).closest('a')?.getAttribute('href')).toBe(
      '/governance/cqc-notifications/$notificationId',
    )
  })

  it('offers to start it when the setting only suggests', () => {
    render(
      <IncidentCqcNotice
        outcome={{ drafted: [], suggested: [{ type: 'POLICE_INCIDENT', label: 'Police incident', reason: 'Police informed' }] }}
        canOpen
      />,
    )
    expect(screen.getByText('Start it now').closest('a')?.getAttribute('href')).toBe('/governance/cqc-notifications?view=possible')
  })

  it('shows nothing when CQC need not be told', () => {
    const { container } = render(<IncidentCqcNotice outcome={{ drafted: [], suggested: [] }} canOpen />)
    expect(container.textContent).toBe('')
  })

  it('reads the outcome from the response meta and words a toast', () => {
    expect(incidentCqcOutcome({ cqcNotifications: drafted })).toEqual(drafted)
    expect(incidentCqcOutcome({})).toBeNull()
    expect(incidentCqcSummary(drafted)).toMatch(/draft was started: Death of a person using the service \(CQCN-2026-0007\)/)
    expect(incidentCqcSummary(null)).toBeNull()
  })
})
