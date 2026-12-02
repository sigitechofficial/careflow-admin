import * as React from 'react'
import { Link } from '@tanstack/react-router'
import {
  AlertCircle,
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  Eye,
  Info,
  Loader2,
} from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip'
import { Button } from '@/shared/ui/button'
import { ContentCard, ContentSectionHeader } from '@/shared/ui/content-section'
import { cn } from '@/shared/lib/utils'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import {
  useEmployeeLearningEligibility,
  useLearningAssignments,
  useLearningCertificates,
  useLearningExternalTraining,
} from '@/features/learning/hooks/useLearning'
import { LearningStatusBadge } from '@/features/learning/components/LearningStatusBadge'
import { AssignmentRecordSheet } from '@/features/learning/components/AssignmentRecordSheet'
import { CertificateViewDialog } from '@/features/learning/components/CertificateViewDialog'
import { LEARNING_PATHS } from '@/features/learning/learning-routes'
import type { LearningAssignment, LearningCertificate } from '@/features/learning/types/learning.types'
import { useAuthStore } from '@/features/auth/store'

/**
 * Carer profile › Learning (rebuilt 1 Dec 2026): every course given to this carer by name, grouped like the
 * Assignments page, with the assignment record and certificates opening in place. Data comes from the same
 * APIs as the Learning pages (filtered by employeeId); nothing here is stored separately.
 */

type Group = 'OPEN' | 'COMPLETED' | 'NOT_COMPLETED' | 'CANCELLED' | 'ALL'

// Same groups as ASSIGNMENT_STATUS_GROUPS in the API (learning-assignments.service.ts).
const GROUP_STATUSES: Record<Exclude<Group, 'ALL'>, string[]> = {
  OPEN: ['ASSIGNED', 'NOT_STARTED', 'IN_PROGRESS', 'AWAITING_ASSESSMENT', 'AWAITING_APPROVAL', 'OVERDUE'],
  COMPLETED: ['COMPLETED', 'PASSED'],
  NOT_COMPLETED: ['FAILED', 'EXPIRED'],
  CANCELLED: ['CANCELLED', 'EXEMPT'],
}

const GROUP_TABS: Array<{ value: Group; label: string }> = [
  { value: 'OPEN', label: 'Open' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'NOT_COMPLETED', label: 'Not completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'ALL', label: 'All' },
]

const DAY_MS = 86_400_000
const LIMIT = 100

function inGroup(a: LearningAssignment, g: Group) {
  return g === 'ALL' || GROUP_STATUSES[g].includes(a.status)
}

/** Certificate state for display: an active certificate past its date counts as expired. */
function certState(c: LearningCertificate): 'EXPIRED' | 'EXPIRING' | 'OK' | 'CLOSED' {
  // The API also sends SUPERSEDED (replaced by a newer certificate); the admin type does not list it.
  const status = String(c.status)
  if (status === 'REVOKED' || status === 'SUPERSEDED') return 'CLOSED'
  if (status === 'EXPIRED') return 'EXPIRED'
  if (!c.expiresAt) return 'OK'
  const left = new Date(c.expiresAt).getTime() - Date.now()
  if (left < 0) return 'EXPIRED'
  return left <= 30 * DAY_MS ? 'EXPIRING' : 'OK'
}

/** Small text tabs inside the Courses section (screenshot design, 1 Dec 2026). */
function TextTabs<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (v: T) => void
  options: Array<{ value: T; label: string; count?: number }>
  label: string
}) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap items-center gap-x-5 gap-y-1">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === o.value ? 'font-semibold text-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.label}
          {o.count != null ? <span className="ml-1.5 tabular-nums">{o.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

/** Plain-language help on each card (1 Dec 2026). */
const CARD_HELP = {
  open:
    'Courses this carer still has to finish: not started yet, in progress, waiting for a sign-off, or past the due date. Overdue ones are shown in red.',
  completed:
    'Courses this carer has finished and passed. "Not completed" means the carer did not pass, or the office closed the course before it was finished.',
  certificates:
    'Certificates this carer holds that are still in date. Ones running out in the next 30 days, or already out of date, are shown underneath. Replaced or cancelled certificates are not counted.',
} as const

function InfoTip({ label, text }: { label: string; text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex shrink-0 rounded text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`About ${label}`}
        >
          <Info className="h-3.5 w-3.5" aria-hidden />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs text-left text-xs leading-snug">
        {text}
      </TooltipContent>
    </Tooltip>
  )
}

function Stat({
  icon,
  value,
  label,
  help,
  children,
}: {
  icon: React.ReactNode
  value: React.ReactNode
  label: string
  help: string
  children?: React.ReactNode
}) {
  return (
    <ContentCard className="flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          {label}
          <InfoTip label={label} text={help} />
        </span>
        <span className="shrink-0" aria-hidden>
          {icon}
        </span>
      </div>
      <p className="mt-2 text-3xl font-semibold tabular-nums text-foreground">{value}</p>
      <div className="mt-2 min-h-[1.25rem] text-sm">{children}</div>
    </ContentCard>
  )
}

export function EmployeeEditLearningPanel({ employeeId }: { employeeId: string }) {
  const can = useAuthStore(s => s.can)
  const canAssignments = can('learning.assignments.read')
  const canCertificates = can('learning.certificates.read')
  const canEligibility = canAssignments || canCertificates || can('learning.compliance.read')

  const eligibilityQuery = useEmployeeLearningEligibility(employeeId, canEligibility)
  const assignmentsQuery = useLearningAssignments({ employeeId, limit: LIMIT }, { enabled: canAssignments })
  const certificatesQuery = useLearningCertificates({ employeeId, limit: LIMIT }, { enabled: canCertificates })
  const canExternal = can('learning.external_training.read')
  const externalQuery = useLearningExternalTraining({ employeeId, limit: LIMIT }, { enabled: canExternal })

  const [section, setSection] = React.useState<'courses' | 'certificates'>(canAssignments ? 'courses' : 'certificates')
  const [group, setGroup] = React.useState<Group>('OPEN')
  const [showClosedCerts, setShowClosedCerts] = React.useState(false)
  const [openAssignment, setOpenAssignment] = React.useState<string | null>(null)
  const [viewCertificate, setViewCertificate] = React.useState<LearningCertificate | null>(null)

  if (!canEligibility) {
    return (
      <p className="text-sm text-muted-foreground">
        You do not have permission to view this employee&apos;s learning records.
      </p>
    )
  }

  const loading = eligibilityQuery.isLoading || assignmentsQuery.isLoading || certificatesQuery.isLoading || externalQuery.isLoading
  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // Expired / expiring certificates and practical sign-offs (eligibility check). Shown only when there is one;
  // the old 'Roster eligibility' card was removed (1 Dec 2026): nothing on the rota uses it.
  const shortLabel = (text: string) => text.replace(/^[^:]*:\s*/, '')
  const competencyLabel = (text: string) =>
    /competency/i.test(text) ? `${shortLabel(text)} (practical sign-off)` : `${shortLabel(text)} certificate`
  const restrictions = (eligibilityQuery.data?.restrictions ?? []).map(competencyLabel)
  const warnings = (eligibilityQuery.data?.warnings ?? []).map(competencyLabel)
  // Newest due first, so what matters now is at the top.
  const assignments = [...(assignmentsQuery.data?.rows ?? [])].sort(
    (a, b) => new Date(b.dueAt ?? b.assignedAt ?? 0).getTime() - new Date(a.dueAt ?? a.assignedAt ?? 0).getTime(),
  )
  const assignmentTotal = assignmentsQuery.data?.meta?.total ?? assignments.length
  const certificates = certificatesQuery.data?.rows ?? []
  const carerName = assignments.find(a => a.employeeName)?.employeeName ?? certificates.find(c => c.employeeName)?.employeeName

  const count = (g: Group) => assignments.filter(a => inGroup(a, g)).length
  const overdue = assignments.filter(a => a.status === 'OVERDUE').length
  const rows = assignments.filter(a => inGroup(a, group))

  const certStates = certificates.map(c => ({ c, state: certState(c) }))
  const activeCerts = certStates.filter(x => x.state === 'OK' || x.state === 'EXPIRING').length
  const expiringCerts = certStates.filter(x => x.state === 'EXPIRING').length
  const expiredCerts = certStates.filter(x => x.state === 'EXPIRED').length
  const closedCerts = certStates.filter(x => x.state === 'CLOSED').length
  const certRows = certStates.filter(x => showClosedCerts || x.state !== 'CLOSED')
  const external = externalQuery.data?.rows ?? []

  const coursesTable =
    rows.length === 0 ? (
      <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        {assignments.length === 0 ? 'No courses given to this carer yet.' : 'No courses in this group.'}
      </p>
    ) : (
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted/60 text-left text-sm text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Course</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Due date</th>
              <th className="px-4 py-3 font-medium">Completed on</th>
              <th className="w-12 px-4 py-3">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr
                key={row.id}
                className="cursor-pointer border-t border-border transition-colors hover:bg-muted/30"
                onClick={() => setOpenAssignment(row.id)}
              >
                <td className="px-4 py-3">
                  <div className="font-medium text-foreground">{row.courseTitle ?? 'Course'}</div>
                  {row.courseCode ? <div className="mt-0.5 text-xs text-muted-foreground">{row.courseCode}</div> : null}
                </td>
                <td className="px-4 py-3">
                  <LearningStatusBadge status={row.status} size="sm" />
                </td>
                <td
                  className={cn(
                    'px-4 py-3',
                    row.status === 'OVERDUE' ? 'text-red-700 dark:text-red-300' : 'text-muted-foreground',
                  )}
                >
                  {row.dueAt ? formatOrganisationDate(row.dueAt) : '—'}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {row.completedAt ? (
                    <>
                      {formatOrganisationDate(row.completedAt)}
                      {row.completedLate ? (
                        <span className="ml-1 text-xs text-amber-700 dark:text-amber-300">late</span>
                      ) : null}
                    </>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation()
                      setOpenAssignment(row.id)
                    }}
                    aria-label={`Open ${row.courseTitle ?? 'course'} record`}
                    className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )

  const certificatesTable =
    certRows.length === 0 ? (
      <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        No certificates yet.
      </p>
    ) : (
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted/60 text-left text-sm text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Course</th>
              <th className="px-4 py-3 font-medium">Source</th>
              <th className="px-4 py-3 font-medium">Issued on</th>
              <th className="px-4 py-3 font-medium">Expires on</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="w-20 px-4 py-3">
                <span className="sr-only">View</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {certRows.map(({ c, state }) => (
              <tr key={c.id} className="border-t border-border">
                <td className="px-4 py-3">
                  <div className="font-medium text-foreground">{c.courseTitle ?? 'Course'}</div>
                  {c.courseCode ? <div className="mt-0.5 text-xs text-muted-foreground">{c.courseCode}</div> : null}
                </td>
                <td className="px-4 py-3">
                  {c.assignmentId ? (
                    <button
                      type="button"
                      onClick={() => setOpenAssignment(c.assignmentId ?? null)}
                      className="text-left text-sm text-foreground hover:text-primary hover:underline"
                      title="Open the course record this certificate came from"
                    >
                      Completed course
                    </button>
                  ) : (
                    <span className="text-sm text-foreground" title={c.issueNotes ?? undefined}>
                      Issued by office{c.issuedByName ? ` · ${c.issuedByName}` : ''}
                    </span>
                  )}
                  <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">{c.certificateNumber}</div>
                  {!c.assignmentId && c.issueNotes ? (
                    <div className="mt-0.5 max-w-[260px] truncate text-xs text-muted-foreground">{c.issueNotes}</div>
                  ) : null}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{formatOrganisationDate(c.issuedAt)}</td>
                <td
                  className={cn(
                    'px-4 py-3',
                    state === 'EXPIRED'
                      ? 'text-red-700 dark:text-red-300'
                      : state === 'EXPIRING'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-muted-foreground',
                  )}
                >
                  {c.expiresAt ? formatOrganisationDate(c.expiresAt) : 'No expiry'}
                  {state === 'EXPIRING' ? <span className="ml-1 text-xs">soon</span> : null}
                </td>
                <td className="px-4 py-3">
                  <LearningStatusBadge status={state === 'EXPIRED' ? 'EXPIRED' : c.status} size="sm" />
                </td>
                <td className="px-4 py-3 text-right">
                  <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setViewCertificate(c)}>
                    <Eye className="mr-1 h-3.5 w-3.5" aria-hidden />
                    View
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )

  return (
    <TooltipProvider delayDuration={150}>
      <div className="space-y-6" data-testid="employee-edit-learning-panel">
        <ContentSectionHeader
          title="Learning"
          description="View this carer's training progress and certificates."
          action={
            <Link
              to={LEARNING_PATHS.compliance}
              search={{ employeeId } as never}
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              Open training matrix
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          }
        />

        {restrictions.length || warnings.length ? (
          <div className="space-y-2" data-testid="employee-learning-expiry-alert">
            {restrictions.length ? (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-red-700 dark:text-red-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  <span className="font-medium">Expired: </span>
                  {restrictions.join(' · ')}
                </span>
              </div>
            ) : null}
            {warnings.length ? (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  <span className="font-medium">Expiring soon: </span>
                  {warnings.join(' · ')}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-3">
          {canAssignments ? (
            <>
              <Stat
                icon={<ClipboardList className="h-5 w-5 text-muted-foreground" />}
                value={count('OPEN')}
                label="Open courses"
                help={CARD_HELP.open}
              >
                {overdue ? (
                  <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-300">
                    <AlertCircle className="h-4 w-4" aria-hidden />
                    {overdue} overdue
                  </span>
                ) : (
                  <span className="text-muted-foreground">None overdue</span>
                )}
              </Stat>
              <Stat
                icon={<CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
                value={count('COMPLETED')}
                label="Completed courses"
                help={CARD_HELP.completed}
              >
                {count('NOT_COMPLETED') ? (
                  <span className="text-muted-foreground">{count('NOT_COMPLETED')} not completed</span>
                ) : null}
              </Stat>
            </>
          ) : null}
          {canCertificates ? (
            <Stat
              icon={<Award className="h-5 w-5 text-violet-600 dark:text-violet-400" />}
              value={activeCerts}
              label="Valid certificates"
              help={CARD_HELP.certificates}
            >
              {expiringCerts ? <p className="text-amber-700 dark:text-amber-300">{expiringCerts} expiring in 30 days</p> : null}
              {expiredCerts ? <p className="text-red-700 dark:text-red-300">{expiredCerts} expired</p> : null}
            </Stat>
          ) : null}
        </div>

        <Tabs value={section} onValueChange={v => setSection(v as 'courses' | 'certificates')}>
          <TabsList variant="underline" className="h-auto justify-start" aria-label="Learning records">
            {canAssignments ? (
              <TabsTrigger value="courses" variant="underline" data-testid="employee-learning-tab-courses">
                <BookOpen className="mr-1.5 h-4 w-4" aria-hidden />
                Courses
                <span className="ml-2 text-xs text-muted-foreground">{assignments.length}</span>
              </TabsTrigger>
            ) : null}
            {canCertificates ? (
              <TabsTrigger value="certificates" variant="underline" data-testid="employee-learning-tab-certificates">
                <Award className="mr-1.5 h-4 w-4" aria-hidden />
                Certificates
                <span className="ml-2 text-xs text-muted-foreground">{certStates.filter(x => x.state !== 'CLOSED').length}</span>
              </TabsTrigger>
            ) : null}
          </TabsList>

          {canAssignments ? (
            <TabsContent value="courses" className="mt-5 space-y-4" data-testid="employee-learning-courses">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-semibold">Courses</h3>
                <TextTabs
                  label="Course status"
                  value={group}
                  onChange={setGroup}
                  options={GROUP_TABS.map(t => ({ ...t, count: count(t.value) }))}
                />
              </div>
              {coursesTable}
              {assignmentTotal > LIMIT ? (
                <p className="text-xs text-muted-foreground">
                  Showing the latest {LIMIT} of {assignmentTotal}.{' '}
                  {carerName ? (
                    <Link to={LEARNING_PATHS.assignments} search={{ q: carerName } as never} className="text-primary hover:underline">
                      See all on Assignments
                    </Link>
                  ) : null}
                </p>
              ) : null}
            </TabsContent>
          ) : null}

          {canCertificates ? (
            <TabsContent value="certificates" className="mt-5 space-y-4" data-testid="employee-learning-certificates">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-semibold">Certificates</h3>
                {closedCerts ? (
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 accent-primary"
                      checked={showClosedCerts}
                      onChange={e => setShowClosedCerts(e.target.checked)}
                    />
                    Show revoked and replaced ({closedCerts})
                  </label>
                ) : null}
              </div>
              {certificatesTable}

              {canExternal ? (
                <div className="space-y-3 pt-2" data-testid="employee-learning-external">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold">Training with other providers</h3>
                      <p className="text-xs text-muted-foreground">
                        Training this carer did before joining or with another organisation, added by the office.
                      </p>
                    </div>
                    <Link
                      to={LEARNING_PATHS.externalTraining}
                      className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                    >
                      Manage
                      <ChevronRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </div>
                  {external.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                      No training from other providers recorded.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-border">
                      <table className="w-full min-w-[640px] text-sm">
                        <thead className="bg-muted/60 text-left text-sm text-muted-foreground">
                          <tr>
                            <th className="px-4 py-3 font-medium">Training</th>
                            <th className="px-4 py-3 font-medium">Provider</th>
                            <th className="px-4 py-3 font-medium">Completed on</th>
                            <th className="px-4 py-3 font-medium">Expires on</th>
                            <th className="px-4 py-3 font-medium">Checked by office</th>
                          </tr>
                        </thead>
                        <tbody>
                          {external.map(x => {
                            const past = x.expiresAt ? new Date(x.expiresAt).getTime() < Date.now() : false
                            return (
                              <tr key={x.id} className="border-t border-border">
                                <td className="px-4 py-3">
                                  <div className="font-medium text-foreground">{x.courseName}</div>
                                  {x.qualificationName ? (
                                    <div className="mt-0.5 text-xs text-muted-foreground">{x.qualificationName}</div>
                                  ) : null}
                                  {x.certificateNumber ? (
                                    <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">{x.certificateNumber}</div>
                                  ) : null}
                                </td>
                                <td className="px-4 py-3 text-muted-foreground">{x.trainingProvider ?? '—'}</td>
                                <td className="px-4 py-3 text-muted-foreground">{formatOrganisationDate(x.completedAt)}</td>
                                <td className={cn('px-4 py-3', past ? 'text-red-700 dark:text-red-300' : 'text-muted-foreground')}>
                                  {x.expiresAt ? formatOrganisationDate(x.expiresAt) : 'No expiry'}
                                </td>
                                <td className="px-4 py-3">
                                  <LearningStatusBadge status={x.verificationStatus} size="sm" />
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : null}
            </TabsContent>
          ) : null}
        </Tabs>

        <AssignmentRecordSheet assignmentId={openAssignment} onOpenChange={open => !open && setOpenAssignment(null)} />
        <CertificateViewDialog
          open={!!viewCertificate}
          onOpenChange={open => {
            if (!open) setViewCertificate(null)
          }}
          certificate={viewCertificate}
        />
      </div>
    </TooltipProvider>
  )
}
