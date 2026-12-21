import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, Search, ShieldAlert } from 'lucide-react'
import { Input } from '@/shared/ui/input'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import type { ComplianceBoardAlert } from '@/features/employees/types'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  alerts: ComplianceBoardAlert[]
  canOpenEdit: boolean
  linkSearch: (complianceTypeCode?: string | null) => { tab: 'employment-compliance'; complianceType?: string }
}

type EmployeeGroup = { employeeId: string; employeeName: string; alerts: ComplianceBoardAlert[] }

/** "Amina Yusuf — DBS missing" reads as "DBS missing" under her name. */
function issueText(alert: ComplianceBoardAlert): string {
  const prefix = `${alert.employeeName} — `
  return alert.message.startsWith(prefix) ? alert.message.slice(prefix.length) : alert.message
}

function groupByEmployee(alerts: ComplianceBoardAlert[]): EmployeeGroup[] {
  const groups = new Map<string, EmployeeGroup>()
  for (const alert of alerts) {
    const group = groups.get(alert.employeeId) ?? { employeeId: alert.employeeId, employeeName: alert.employeeName, alerts: [] }
    group.alerts.push(alert)
    groups.set(alert.employeeId, group)
  }
  return [...groups.values()].sort((a, b) => a.employeeName.localeCompare(b.employeeName))
}

/** Every compliance alert on the board, critical first, grouped by staff member. */
export function ComplianceAlertsDialog({ open, onOpenChange, alerts, canOpenEdit, linkSearch }: Props) {
  const [query, setQuery] = React.useState('')
  React.useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  const needle = query.trim().toLowerCase()
  const matching = needle ? alerts.filter((a) => a.message.toLowerCase().includes(needle)) : alerts
  const sections = [
    {
      key: 'critical',
      title: 'Critical',
      icon: <ShieldAlert className="h-4 w-4" aria-hidden />,
      tone: 'border-destructive/30 bg-destructive/5',
      titleTone: 'text-destructive',
      groups: groupByEmployee(matching.filter((a) => a.severity === 'critical')),
      count: matching.filter((a) => a.severity === 'critical').length,
    },
    {
      key: 'warning',
      title: 'Warnings',
      icon: <AlertTriangle className="h-4 w-4" aria-hidden />,
      tone: 'border-warning/30 bg-warning/5',
      titleTone: 'text-foreground',
      groups: groupByEmployee(matching.filter((a) => a.severity === 'warning')),
      count: matching.filter((a) => a.severity === 'warning').length,
    },
  ].filter((s) => s.count > 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="xl" data-testid="compliance-alerts-dialog">
        <DialogHeader>
          <DialogTitle>Compliance alerts ({alerts.length})</DialogTitle>
          <DialogDescription>
            {canOpenEdit
              ? 'Click an alert to open that person’s Employment Compliance.'
              : 'Everything that needs attention on the compliance board.'}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or document..."
              className="pl-9"
              aria-label="Search alerts"
            />
          </div>
          {sections.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No alerts match “{query.trim()}”.</p>
          ) : null}
          {sections.map((section) => (
            <section key={section.key} className={`rounded-lg border px-4 py-3 ${section.tone}`} data-testid={`compliance-alerts-${section.key}`}>
              <h3 className={`mb-2 flex items-center gap-1.5 text-sm font-semibold ${section.titleTone}`}>
                {section.icon}
                {section.title} ({section.count})
              </h3>
              <div className="space-y-2.5">
                {section.groups.map((group) => (
                  <div key={group.employeeId}>
                    <div className="text-sm font-medium text-foreground">{group.employeeName}</div>
                    <ul className="mt-0.5 space-y-0.5 pl-3 text-sm text-muted-foreground">
                      {group.alerts.map((a) => (
                        <li key={`${a.employeeId}-${a.message}`} className="list-disc marker:text-muted-foreground/60">
                          {canOpenEdit ? (
                            <Link
                              to="/employee/$employeeId/edit"
                              params={{ employeeId: a.employeeId }}
                              search={linkSearch(a.complianceTypeCode)}
                              className="text-foreground underline-offset-2 hover:underline"
                              onClick={() => onOpenChange(false)}
                            >
                              {issueText(a)}
                            </Link>
                          ) : (
                            issueText(a)
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
