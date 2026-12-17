import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ perms: [] as string[], rows: [] as unknown[], suggestions: [] as unknown[], asked: [] as unknown[] }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}))
vi.mock('@/features/auth/store', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) => sel({ can: (p: string) => state.perms.includes(p) }),
}))
vi.mock('@/features/policies/hooks/usePolicies', () => ({
  useApplicablePolicies: () => ({ data: { rows: state.rows }, isLoading: false, isError: false }),
}))
vi.mock('@/features/policies/api/policy-library.api', () => ({
  useIncidentTypeSuggestions: (key: string, enabled: boolean) => {
    state.asked.push([key, enabled])
    return { data: enabled ? state.suggestions : undefined }
  },
}))

import { PolicyContextPanel } from './PolicyContextPanel'

const panel = () =>
  render(<PolicyContextPanel moduleType="INCIDENT" recordId="i1" incidentType={{ key: 'DEATH', label: 'Death' }} />)

describe('PolicyContextPanel on a death incident (I-3)', () => {
  beforeEach(() => {
    state.rows = [{ id: 'p1', title: 'Safeguarding Adults Policy', reference: 'POL-SG-001' }]
    state.suggestions = [{ libraryId: 'l1', reference: 'POL-CD-011', title: 'End of Life Care Policy', policyId: null, state: 'NOT_ADOPTED' }]
  })

  it('tells people who manage policies what is missing for deaths', () => {
    state.perms = ['policies.read', 'policies.update']
    panel()
    expect(screen.getByText('Safeguarding Adults Policy')).toBeTruthy()
    expect(screen.getByText(/No published policy is linked to “Death” incidents/)).toBeTruthy()
    expect(screen.getByText('End of Life Care Policy')).toBeTruthy()
    expect(screen.getByText(/ready-made, not adopted yet/)).toBeTruthy()
  })

  it('shows readers only the policies they can read', () => {
    state.perms = ['policies.read']
    panel()
    expect(screen.queryByTestId('policy-incident-type-gap')).toBeNull()
  })
})
