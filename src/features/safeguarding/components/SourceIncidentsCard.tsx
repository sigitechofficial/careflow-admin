import { Link } from '@tanstack/react-router'
import { AlertTriangle, ArrowRight } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'
import { SectionCard } from '@/features/safeguarding/components/SafeguardingSections'
import type { SafeguardingCase } from '@/features/safeguarding/types/safeguarding.types'

/** SG-1: the incidents a case was opened from or linked to, each with a link back to it. */
export function SourceIncidentsCard({ incidents }: { incidents: NonNullable<SafeguardingCase['incidents']> }) {
  return (
    <SectionCard
      title={incidents.length === 1 ? 'Linked incident' : `Linked incidents (${incidents.length})`}
      icon={AlertTriangle}
      tone="rose"
      section="source-incidents"
      testId="safeguarding-source-incidents"
    >
      <ul className="divide-y divide-border">
        {incidents.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
            <span className="font-medium">{i.referenceNumber}</span>
            <span className="text-muted-foreground">{formatOrganisationDateTime(i.occurredAt)}</span>
            <Button asChild size="sm" variant="outline" className="ml-auto">
              <Link to="/incidents/$incidentId" params={{ incidentId: i.id }}>
                View incident <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
          </li>
        ))}
      </ul>
    </SectionCard>
  )
}
