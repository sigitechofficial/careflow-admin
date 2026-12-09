import * as React from "react";
import { useLocationManagementTree } from "@/features/settings/hooks/useLocationManagement";
import type { LocationTreeZone } from "@/features/settings/location-management/location-management.types";
import { CarePoliciesPanel } from "@/features/settings/care-policies/CarePoliciesPanel";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";

/** RC14: care policies for one branch (values set here apply to that branch's clients). */
export function BranchCarePoliciesPanel() {
  const tree = useLocationManagementTree();
  const branches = React.useMemo(
    () => distinctLocations(tree.data?.zones ?? []),
    [tree.data],
  );
  const [locationId, setLocationId] = React.useState<string | null>(null);
  const selected = locationId ?? branches[0]?.locationId ?? null;

  if (tree.isLoading)
    return <p className="text-sm text-muted-foreground">Loading branches…</p>;
  if (branches.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No branches with a location yet.
      </p>
    );
  }
  return (
    <div className="space-y-4" data-testid="branch-care-policies">
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        Branch
        <Select value={selected ?? undefined} onValueChange={setLocationId}>
          <SelectTrigger className="w-72" aria-label="Branch">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {branches.map((b) => (
              <SelectItem key={b.locationId} value={b.locationId}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {selected ? (
        <CarePoliciesPanel level="BRANCH" scopeId={selected} />
      ) : null}
    </div>
  );
}

/** Clients belong to a location; zones and branches each point at one. One entry per location. */
export function distinctLocations(
  zones: LocationTreeZone[],
): { locationId: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const z of zones) {
    for (const b of z.branches) {
      if (b.locationId && !seen.has(b.locationId))
        seen.set(b.locationId, b.locationName ?? b.name);
    }
    if (z.locationId && !seen.has(z.locationId))
      seen.set(z.locationId, z.locationName ?? z.name);
  }
  return [...seen.entries()]
    .map(([locationId, name]) => ({ locationId, name }))
    .sort((x, y) => x.name.localeCompare(y.name));
}
