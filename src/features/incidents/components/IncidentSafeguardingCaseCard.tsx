import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, ShieldAlert } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import {
  useIncidentSafeguardingCases,
  useOpenOrLinkIncidentSafeguardingCase,
} from '@/features/incidents/hooks/useIncidents'
import type { IncidentDetail } from '@/features/incidents/types'

/**
 * SG-1: the incident's case on the Safeguarding register, or — for a safeguarding concern with no
 * case (Settings › Care policies › "When an incident is a safeguarding concern": Ask) — a prompt to
 * open one or link it to an open case about the same person.
 */
export function IncidentSafeguardingCaseCard({
  incident,
  canManage,
}: {
  incident: Pick<IncidentDetail, 'id' | 'safeguardingCase' | 'safeguardingCasePrompt'>
  canManage: boolean
}) {
  const [linking, setLinking] = React.useState(false)
  const [caseId, setCaseId] = React.useState('')
  const linked = incident.safeguardingCase ?? null
  const casesQuery = useIncidentSafeguardingCases(incident.id, linking)
  const mutation = useOpenOrLinkIncidentSafeguardingCase(incident.id, () => setLinking(false))

  if (linked) {
    return (
      <div
        className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm"
        data-testid="incident-safeguarding-case"
      >
        <ShieldAlert className="h-4 w-4 text-destructive" aria-hidden />
        <span>
          Safeguarding case <strong>{linked.referenceNumber}</strong> on the Safeguarding register
        </span>
        <Button asChild size="sm" variant="outline" className="ml-auto">
          <Link to="/safeguarding/$caseId" params={{ caseId: linked.id }}>
            Open case <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
      </div>
    )
  }
  if (!incident.safeguardingCasePrompt) return null

  const cases = casesQuery.data ?? []
  return (
    <div
      role="alert"
      className="space-y-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
      data-testid="incident-safeguarding-prompt"
    >
      <div className="flex flex-wrap items-center gap-2">
        <ShieldAlert className="h-4 w-4" aria-hidden />
        <span className="font-medium">This incident is a safeguarding concern but is not on the Safeguarding register.</span>
      </div>
      {canManage ? (
        linking ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-[16rem]">
              <Select value={caseId || undefined} onValueChange={setCaseId}>
                <SelectTrigger aria-label="Open case to link to">
                  <SelectValue
                    placeholder={
                      casesQuery.isLoading
                        ? 'Loading cases…'
                        : cases.length
                          ? 'Choose an open case'
                          : 'No open cases for this person'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {cases.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.referenceNumber} · raised {formatOrganisationDate(c.raisedAt)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              size="sm"
              disabled={!caseId || mutation.isPending}
              onClick={() => mutation.mutate(caseId)}
              data-testid="incident-safeguarding-link"
            >
              Link to this case
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setLinking(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(undefined)}
              data-testid="incident-safeguarding-open"
            >
              Open a safeguarding case
            </Button>
            <Button size="sm" variant="outline" onClick={() => setLinking(true)}>
              Link to an open case
            </Button>
          </div>
        )
      ) : (
        <p className="text-xs">A manager with safeguarding access can open a case or link it to one.</p>
      )}
    </div>
  )
}
