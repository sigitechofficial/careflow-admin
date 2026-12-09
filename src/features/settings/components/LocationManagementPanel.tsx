import { useNavigate, useRouterState } from '@tanstack/react-router'
import { cn } from '@/shared/lib/utils'
import type { LocationManagementSubTab } from '@/features/settings/location-management/location-management.types'
import { LocationManagementZonesPanel } from '@/features/settings/components/location-management/LocationManagementZonesPanel'
import { LocationServiceUserLocationsPanel } from '@/features/settings/components/location-management/LocationServiceUserLocationsPanel'
import { LocationEmployeeLocationsPanel } from '@/features/settings/components/location-management/LocationEmployeeLocationsPanel'
import { LocationManagementHierarchyFilters } from '@/features/settings/components/location-management/LocationManagementHierarchyFilters'
import { useLocationManagementHierarchyFilters } from '@/features/settings/hooks/useLocationManagementHierarchyFilters'
import { BranchCarePoliciesPanel } from '@/features/settings/care-policies/BranchCarePoliciesPanel'

const SUB_TABS: { id: LocationManagementSubTab; label: string }[] = [
  { id: 'zones', label: 'Location Management' },
  { id: 'service-users', label: 'Service User Location Management' },
  { id: 'employees', label: 'Employee Locations allocation' },
  { id: 'care-policies', label: 'Branch care policies' },
]

export function LocationManagementPanel() {
  const navigate = useNavigate()
  const search = useRouterState({
    select: s => s.location.search as { sub?: string },
  })
  const activeSub: LocationManagementSubTab =
    search.sub === 'service-users' || search.sub === 'employees' || search.sub === 'care-policies'
      ? search.sub
      : 'zones'

  const filters = useLocationManagementHierarchyFilters()
  const setSub = (sub: LocationManagementSubTab) => {
    void navigate({
      to: '/settings/location-management',
      search: { sub } as Record<string, string>,
    })
  }
  const headerHint =
    filters.isHeaderScoped
      ? activeSub === 'employees'
        ? 'Showing employees for the selected header location.'
        : activeSub === 'service-users'
          ? 'Showing service users for the selected header location.'
          : 'Showing locations for the selected header location.'
      : null

  return (
    <div className="space-y-4" data-testid="location-management-panel">
      <nav
        className="flex flex-wrap gap-0 border-b border-border"
        aria-label="Location management sections"
      >
        {SUB_TABS.map(tab => {
          const isActive = tab.id === activeSub
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`location-management-subtab-${tab.id}`}
              onClick={() => setSub(tab.id)}
              className={cn(
                'shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
              )}
            >
              {tab.label}
            </button>
          )
        })}
      </nav>

      {headerHint ? (
        <p className="text-sm text-muted-foreground" data-testid="location-management-header-scope-hint">
          {headerHint}
        </p>
      ) : null}

      {activeSub === 'care-policies' ? (
        <BranchCarePoliciesPanel />
      ) : (
        <LocationManagementHierarchyFilters
          filters={filters}
          areaDisabled={activeSub === 'employees'}
        />
      )}

      {activeSub === 'zones' && <LocationManagementZonesPanel filters={filters} />}
      {activeSub === 'service-users' && <LocationServiceUserLocationsPanel filters={filters} />}
      {activeSub === 'employees' && <LocationEmployeeLocationsPanel filters={filters} />}
    </div>
  )
}
