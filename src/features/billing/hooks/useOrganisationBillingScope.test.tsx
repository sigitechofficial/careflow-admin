import { describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useAuthStore } from '@/features/auth/store'
import { useOrganisationBillingScope } from './useOrganisationBillingScope'

function setUser(assignedLocationIds: string[] | null, permissions: string[]) {
  useAuthStore.setState({
    user: { id: 'u1', email: 'a@b.c', displayName: 'User', role: 'admin', permissions, assignedLocationIds },
    accessToken: 't',
    refreshToken: null,
    hydrated: true,
  } as never)
}

describe('useOrganisationBillingScope (RP-40)', () => {
  it('company-wide users (no branch restriction) have organisation billing scope', () => {
    setUser(null, ['billing.invoice_runs.read'])
    expect(renderHook(() => useOrganisationBillingScope()).result.current).toBe(true)
  })

  it('a branch-limited user has it only with billing.scope.organisation', () => {
    setUser(['loc-g'], ['billing.invoice_runs.read', 'billing.invoice_runs.manage'])
    expect(renderHook(() => useOrganisationBillingScope()).result.current).toBe(false)
    setUser(['loc-g'], ['billing.invoice_runs.read', 'billing.scope.organisation'])
    expect(renderHook(() => useOrganisationBillingScope()).result.current).toBe(true)
  })
})
