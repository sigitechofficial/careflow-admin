import { useAuthStore } from '@/features/auth/store'

/** "WHERE, not WHAT": invoice runs, payments and organisation billing settings for every branch (RP-40). */
export const BILLING_ORGANISATION_SCOPE_PERMISSION = 'billing.scope.organisation'

/**
 * RP-40: invoice runs and payments cover every branch. Company-wide users (no branch restriction) and
 * holders of `billing.scope.organisation` may open and act on them; a branch-limited user sees only their
 * branch's share in the run list and their own people's invoices (the API enforces this; the UI hides
 * what would be refused).
 */
export function useOrganisationBillingScope(): boolean {
  const assignedLocationIds = useAuthStore((s) => s.user?.assignedLocationIds)
  const holdsPermission = useAuthStore((s) => s.can(BILLING_ORGANISATION_SCOPE_PERMISSION as never))
  return assignedLocationIds == null || holdsPermission
}
