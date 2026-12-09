/**
 * Scripts → Visit Completion. Completes a carer's visits on a day the way the office does it with
 * Record visit (Schedule jobs): tick the visit's tasks, record the medicines due on the visit as
 * given on the MAR (as the visit workspace's Medication tab does), record the actual times (and the
 * reason the dialog asks for when a visit is late or runs over), complete. The app then prices each visit on
 * its own — pay, charge, and travel time and mileage from the carer's previous visit — and this
 * reads those figures back. Nothing is written straight to the database.
 */
import { ApiError, apiJson } from '@/shared/api/api-client'
import { getSyncedOperationalTimeZone } from '@/shared/lib/operational-day.util'
import {
  mapVisitJobTaskForSave,
  type VisitJobTaskRow,
  type VisitJobTasksResponse,
} from '@/features/scheduling/types/visit-job-tasks.types'
import type {
  MedicationRegularChartResponse,
  MarChartMedicationRow,
} from '@/features/service-users/api/medication-mar.api'
import { collectVisitDateMarSlots } from '@/features/scheduling/utils/visit-mar-daily.util'
import { marRowMatchesVisitWindow } from '@/features/scheduling/utils/visit-medication-window.util'

import { formatOrganisationTime } from '@/shared/lib/organisation-display-format.store'
type Envelope<T> = { data?: T; meta?: Record<string, unknown>; message?: string }

/** Waits after the API's rate limit (429) turns a request away (nothing was saved), before sending it again. */
const RATE_LIMIT_WAITS_MS = [5_000, 10_000, 20_000, 30_000]

async function api<T = unknown>(method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await apiJson<Envelope<T>>(
        path,
        { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) },
        { timeoutMs: 120_000 },
      )
    } catch (e) {
      const wait = RATE_LIMIT_WAITS_MS[attempt]
      if (!(e instanceof ApiError) || e.status !== 429 || wait === undefined) throw e
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
  }
}

// ── The carer's visits on a day ──────────────────────────────────────────────

/** Allocation statuses the app counts as a carer being on the visit. */
const ACTIVE_ALLOCATION = new Set(['PENDING_CONFIRMATION', 'ALLOCATED', 'CONFIRMED'])
const DONE_STATUSES = new Set(['COMPLETED', 'NOT_DELIVERED', 'CANCELLED', 'CALLED_OFF', 'MISSED'])

type DayJobAllocation = { id: string; employeeId: string; status: string; isLeadCarer?: boolean }
type DayJob = {
  id: string
  jobName: string
  status: string
  requiredCarers: number | null
  scheduledStartDateTime: string
  scheduledEndDateTime: string | null
  durationMinutes?: number | null
  serviceUserId?: string | null
  serviceUser?: { firstName?: string | null; lastName?: string | null; preferredName?: string | null } | null
  allocations?: DayJobAllocation[]
  visitPlan?: { plannedStartTime?: string | null; plannedEndTime?: string | null } | null
  visits?: Array<{ id: string }>
}

export type CarerVisit = {
  jobId: string
  jobName: string
  serviceUserName: string
  plannedStart: string
  plannedEnd: string
  status: string
  /** The planned end has passed. */
  ended: boolean
  /** Null when it can be completed; otherwise why not. */
  blockedReason: string | null
  /** Active carers on the visit (allocation id + carer), for per-carer times on double-ups. */
  allocations: Array<{ id: string; employeeId: string }>
  requiredCarers: number
  serviceUserId?: string | null
  /** The visit (ScheduledVisit) id — medicine records are linked to it. */
  scheduledVisitId?: string | null
  /** The carer the medicines are recorded for (the lead carer on a double-up). */
  leadEmployeeId?: string | null
  /** HH:mm window the visit workspace uses to pick the medicines due on this visit. */
  windowStartHm?: string | null
  windowEndHm?: string | null
}

function personName(p: DayJob['serviceUser']): string {
  if (!p) return 'Service user'
  return (p.preferredName?.trim() || `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim()) || 'Service user'
}

/** Each chosen carer's visits on the day (one request for the day), in time order. */
export async function fetchCarersVisits(
  employeeIds: string[],
  date: string,
): Promise<Array<{ employeeId: string; visits: CarerVisit[] }>> {
  const jobs = await fetchDayJobs(date)
  return employeeIds.map((employeeId) => ({ employeeId, visits: carerVisitsFrom(jobs, employeeId) }))
}

/** The carer's visits on the day, in time order, with whether each can be completed. */
export async function fetchCarerVisits(employeeId: string, date: string): Promise<CarerVisit[]> {
  return carerVisitsFrom(await fetchDayJobs(date), employeeId)
}

async function fetchDayJobs(date: string): Promise<DayJob[]> {
  const jobs: DayJob[] = []
  for (let page = 1; page <= 20; page += 1) {
    const res = await api<{ jobs: DayJob[] }>('GET', `/scheduled-jobs-housekeeping/day-jobs?date=${date}&limit=200&page=${page}`)
    const rows = res.data?.jobs ?? []
    jobs.push(...rows)
    const totalPages = Number((res.meta as { totalPages?: number } | undefined)?.totalPages ?? 1)
    if (rows.length < 200 || page >= totalPages) break
  }
  return jobs
}

function carerVisitsFrom(jobs: DayJob[], employeeId: string): CarerVisit[] {
  const now = Date.now()
  return jobs
    .filter((j) => (j.allocations ?? []).some((a) => a.employeeId === employeeId && ACTIVE_ALLOCATION.has(a.status)))
    .map((j) => {
      const active = (j.allocations ?? []).filter((a) => ACTIVE_ALLOCATION.has(a.status))
      const required = Math.max(1, j.requiredCarers ?? 1)
      const plannedEnd =
        j.scheduledEndDateTime ??
        new Date(new Date(j.scheduledStartDateTime).getTime() + (j.durationMinutes ?? 30) * 60_000).toISOString()
      let blockedReason: string | null = null
      if (DONE_STATUSES.has(j.status)) blockedReason = `already ${j.status.toLowerCase().replace(/_/g, ' ')}`
      else if (active.length < required) blockedReason = `needs ${required} carers, ${active.length} assigned — assign carers first`
      return {
        jobId: j.id,
        jobName: j.jobName,
        serviceUserName: personName(j.serviceUser),
        plannedStart: j.scheduledStartDateTime,
        plannedEnd,
        status: j.status,
        ended: new Date(plannedEnd).getTime() <= now,
        blockedReason,
        allocations: active.map((a) => ({ id: a.id, employeeId: a.employeeId })),
        requiredCarers: required,
        serviceUserId: j.serviceUserId ?? null,
        scheduledVisitId: j.visits?.[0]?.id ?? null,
        leadEmployeeId: (active.find((a) => a.isLeadCarer) ?? active.find((a) => a.employeeId === employeeId) ?? active[0])?.employeeId ?? null,
        // Same window as the visit workspace's Medication tab: the visit plan's times, else the scheduled times.
        windowStartHm: j.visitPlan?.plannedStartTime || hm(j.scheduledStartDateTime),
        windowEndHm: j.visitPlan?.plannedEndTime || hm(plannedEnd),
      }
    })
    .sort((a, b) => a.plannedStart.localeCompare(b.plannedStart))
}

// ── Completing ───────────────────────────────────────────────────────────────

/** How the visits went: as planned, 15 minutes late (same length), or 15 minutes longer than planned. */
export type CompletionScenario = 'AS_PLANNED' | 'LATE_START' | 'OVERRUN'
export const SCENARIO_LABELS: Record<CompletionScenario, string> = {
  AS_PLANNED: 'As planned (actual times = planned)',
  LATE_START: 'Started 15 min late (same length)',
  OVERRUN: 'Ran 15 min over',
}
const SCENARIO_MINUTES = 15


export type VisitCompletionResult = {
  jobId: string
  label: string
  planned: string
  actual: string
  /** What happened, or why the visit was not completed. */
  outcome: string
  completed: boolean
  tasksDone: string[]
  tasksLeft: string[]
  /** Medicines recorded as given on the MAR (or that would be, on a check). */
  medicinesGiven: string[]
  /** Medicines due on the visit that were already recorded, or could not be recorded. */
  medicinesLeft: string[]
  pay?: VisitPay
}

/** What the app worked out for the visit once completed (its visit reconciliation). */
export type VisitPay = {
  status: string
  payable: string
  billable: string
  payAmount: number | null
  chargeAmount: number | null
  currency: string
  travelMinutes: number | null
  travelMiles: number | null
  mileageAmount: number | null
  mileageExplanation: string | null
  travelAmount: number | null
  travelExplanation: string | null
  fromPreviousVisit: string | null
  exceptions: string[]
}

export type CompleteVisitsRunOptions = { dryRun: boolean; log: (line: string) => void }

/** HH:mm in the organisation's time zone (Settings), as the rota board shows times. */
const hm = (iso: string) =>
  formatOrganisationTime(iso)
const addMinutes = (iso: string, minutes: number) => new Date(new Date(iso).getTime() + minutes * 60_000).toISOString()
const amount = (v: unknown): number | null => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v))

export function actualTimes(v: Pick<CarerVisit, 'plannedStart' | 'plannedEnd'>, scenario: CompletionScenario) {
  if (scenario === 'LATE_START') {
    return { start: addMinutes(v.plannedStart, SCENARIO_MINUTES), end: addMinutes(v.plannedEnd, SCENARIO_MINUTES) }
  }
  if (scenario === 'OVERRUN') return { start: v.plannedStart, end: addMinutes(v.plannedEnd, SCENARIO_MINUTES) }
  return { start: v.plannedStart, end: v.plannedEnd }
}

/**
 * The visit's tasks as Record visit saves them: tick-only tasks ticked, note tasks ticked with
 * "Completed as planned". Tasks that need a recorded reading (blood pressure, glucose, …) are left —
 * a made-up reading would become a clinical observation.
 */
export function tasksAsDone(tasks: VisitJobTaskRow[]) {
  const done: string[] = []
  const left: string[] = []
  const rows = tasks.map((t) => {
    if (t.isCompleted) {
      done.push(`${t.name} (already done)`)
      return t
    }
    const mode = t.completionInput?.inputMode ?? 'tick'
    if (mode === 'tick') {
      done.push(t.name)
      return { ...t, isCompleted: true, outcome: 'completed' as const }
    }
    if (mode === 'note') {
      done.push(`${t.name} (note: Completed as planned)`)
      return { ...t, isCompleted: true, outcome: 'completed' as const, notes: 'Completed as planned' }
    }
    left.push(`${t.name} — needs ${t.completionInput?.valueLabel?.toLowerCase() || 'a recorded value'}; record it on the visit`)
    return t
  })
  return { rows, done, left }
}

/**
 * The scheduled medicines due on the visit, as the visit workspace's Medication tab lists them:
 * the MAR rows (blister pack and other) whose due time is inside the visit window, on the visit
 * date. PRN (as-needed) medicines are left out — they are only given when needed.
 */
export function visitMedicinesDue(
  medications: MarChartMedicationRow[],
  date: string,
  windowStartHm: string | null | undefined,
  windowEndHm: string | null | undefined,
) {
  if (!windowStartHm || !windowEndHm) return { due: [], alreadyRecorded: [] }
  const scheduled = medications.filter((r) => r.scheduleType !== 'prn')
  const slots = collectVisitDateMarSlots(scheduled, date).filter((s) =>
    marRowMatchesVisitWindow(s.row, windowStartHm, windowEndHm),
  )
  return {
    due: slots.filter((s) => s.cell.cellState === 'due').map((s) => s.row),
    alreadyRecorded: slots.filter((s) => s.cell.cellState === 'recorded').map((s) => s.row),
  }
}

const medicineLabel = (r: MarChartMedicationRow) =>
  `${r.medicationName}${r.dose ? ` ${r.dose}` : ''}${r.dueTime ? ` (${r.dueTime})` : ''}`

/** The MAR record for a medicine given on the visit — on behalf of the carer, at the visit time. */
export function givenMedicinePayload(
  row: MarChartMedicationRow,
  date: string,
  actualStartIso: string,
  carerEmployeeId: string | null | undefined,
  scheduledVisitId: string | null | undefined,
) {
  return {
    serviceUserMedicationId: row.medicationId,
    ...(row.scheduleId ? { medicationScheduleId: row.scheduleId } : {}),
    statusCode: 'G',
    // Same scheduled time the MAR record dialogs send, so the dose lands in its MAR slot.
    scheduledDateTime: `${date}T${row.dueTime && /^\d{2}:\d{2}$/.test(row.dueTime) ? row.dueTime : '12:00'}:00.000Z`,
    actualDateTime: actualStartIso,
    ...(row.dose ? { doseGiven: row.dose } : {}),
    notes: 'Recorded from Scripts → Visit Completion',
    ...(carerEmployeeId ? { recordOnBehalfOfCarer: true, administeredById: carerEmployeeId } : {}),
    ...(scheduledVisitId ? { visitId: scheduledVisitId } : {}),
  }
}

/** Records each medicine due on the visit as given (or lists them on a check). */
async function recordVisitMedicines(
  v: CarerVisit,
  date: string,
  actualStartIso: string,
  dryRun: boolean,
  log: (line: string) => void,
): Promise<{ given: string[]; left: string[] }> {
  if (!v.serviceUserId) return { given: [], left: [] }
  const chart = (
    await api<MedicationRegularChartResponse>(
      'GET',
      `/service-users/${v.serviceUserId}/medication-chart/regular?month=${date.slice(0, 7)}`,
    )
  ).data
  const { due, alreadyRecorded } = visitMedicinesDue(chart?.medications ?? [], date, v.windowStartHm, v.windowEndHm)
  const given: string[] = []
  const left = alreadyRecorded.map((r) => `${medicineLabel(r)} — already recorded`)
  for (const row of due) {
    if (dryRun) {
      given.push(medicineLabel(row))
      continue
    }
    try {
      await api(
        'POST',
        `/service-users/${v.serviceUserId}/medication-events`,
        givenMedicinePayload(row, date, actualStartIso, v.leadEmployeeId, v.scheduledVisitId),
      )
      given.push(medicineLabel(row))
    } catch (e) {
      left.push(`${medicineLabel(row)} — not recorded: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  if (due.length || alreadyRecorded.length) {
    log(`  medicines ${dryRun ? 'to record' : 'recorded'}: ${given.length}${left.length ? `, ${left.length} not recorded` : ''}`)
  }
  return { given, left }
}

/** One chosen carer and the visits chosen for them. */
export type CarerSelection = { employeeId: string; name: string; visits: CarerVisit[] }

/** The day (yyyy-mm-dd, organisation time zone), the scenario, and the chosen carers with their visits. */
export type CompleteVisitsInput = { date: string; scenario: CompletionScenario; carers: CarerSelection[] }

/** One carer's results: their visits, each with the pay record CareFlow made for this carer. */
export type CarerCompletionResult = { employeeId: string; name: string; results: VisitCompletionResult[] }

/**
 * Completes every chosen visit once, in time order across all carers (a double-up shared by two
 * chosen carers is completed once — Record visit times every carer on it), so each carer's travel
 * is worked out from their previous visit. Then reads back each carer's pay, charge, travel and
 * mileage. Visits already done, or short of carers, are skipped.
 */
export async function runCompleteVisits(
  input: CompleteVisitsInput,
  { dryRun, log }: CompleteVisitsRunOptions,
): Promise<CarerCompletionResult[]> {
  const byJob = new Map<string, CarerVisit>()
  for (const c of input.carers) for (const v of c.visits) byJob.set(v.jobId, v)
  const visits = [...byJob.values()].sort((a, b) => a.plannedStart.localeCompare(b.plannedStart))
  log(
    `${dryRun ? 'CHECK — nothing saved. ' : ''}${input.carers.length} carer(s), ${visits.length} visit(s), ${SCENARIO_LABELS[input.scenario].toLowerCase()}`,
  )

  // 1–2) Each visit once: tasks, then Record visit.
  const done = new Map<string, VisitCompletionResult>()
  for (const v of visits) done.set(v.jobId, await completeVisit(v, input.date, input.scenario, dryRun, log))

  // 3) Each carer's own pay record for each of their visits.
  const out: CarerCompletionResult[] = []
  for (const c of input.carers) {
    const results = c.visits
      .slice()
      .sort((a, b) => a.plannedStart.localeCompare(b.plannedStart))
      .map((v) => ({ ...done.get(v.jobId)! }))
    if (!dryRun && results.some((r) => r.completed)) {
      log(`Reading ${c.name}'s pay, charge, travel and mileage…`)
      await readPay(c.employeeId, input.date, results, log)
    }
    out.push({ employeeId: c.employeeId, name: c.name, results })
  }
  return out
}

async function completeVisit(
  v: CarerVisit,
  date: string,
  scenario: CompletionScenario,
  dryRun: boolean,
  log: (line: string) => void,
): Promise<VisitCompletionResult> {
  const label = `${hm(v.plannedStart)} ${v.jobName}`
  const planned = `${hm(v.plannedStart)}–${hm(v.plannedEnd)}`
  log(`━━ ${label}`)
  if (v.blockedReason) {
    log(`  skipped: ${v.blockedReason}`)
    return {
      jobId: v.jobId,
      label,
      planned,
      actual: '—',
      outcome: `Skipped: ${v.blockedReason}`,
      completed: false,
      tasksDone: [],
      tasksLeft: [],
      medicinesGiven: [],
      medicinesLeft: [],
    }
  }
  const times = actualTimes(v, scenario)
  const actual = `${hm(times.start)}–${hm(times.end)}`
  try {
    // Tasks — as Record visit does: load, tick, save the whole list.
    const taskData = (await api<VisitJobTasksResponse>('GET', `/scheduled-jobs-housekeeping/jobs/${v.jobId}/visit-tasks`)).data
    const tasks = taskData?.tasks ?? []
    const { rows, done, left } = tasksAsDone(tasks)
    if (!dryRun && taskData?.medicationRoundCode && tasks.length) {
      await api('PATCH', `/scheduled-jobs-housekeeping/jobs/${v.jobId}/visit-tasks`, { tasks: rows.map(mapVisitJobTaskForSave) })
      log(`  tasks saved: ${done.length} done${left.length ? `, ${left.length} left for you` : ''}`)
    }

    // Medicines due on the visit — recorded on the MAR as given, as the Medication tab does.
    // A problem here never stops the visit being completed; it is listed on the result.
    let medicines: { given: string[]; left: string[] }
    try {
      medicines = await recordVisitMedicines(v, date, times.start, dryRun, log)
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      log(`  medicines not recorded: ${message}`)
      medicines = { given: [], left: [`Medicines not recorded: ${message}`] }
    }

    // Complete — actual times (each carer's on a double-up), and the reasons the dialog asks for.
    const multiCarer = v.requiredCarers > 1 || v.allocations.length > 1
    const body: Record<string, unknown> = {
      status: 'COMPLETED',
      notes: `Reason (Completed): Recorded from Scripts → Visit Completion — ${SCENARIO_LABELS[scenario].toLowerCase()}`,
      actualStartDateTime: times.start,
      actualEndDateTime: times.end,
      careNotDelivered: false,
      ...(multiCarer
        ? { carerActuals: v.allocations.map((a) => ({ allocationId: a.id, actualStartDateTime: times.start, actualEndDateTime: times.end })) }
        : {}),
      ...(scenario === 'LATE_START'
        ? { timingExceptionReasonCode: 'TRAFFIC_OR_ROAD_CLOSURE', timingExceptionNotes: 'Started late (traffic)' }
        : {}),
      ...(scenario === 'OVERRUN'
        ? {
            overrunReason: 'Client needed more time',
            timingExceptionReasonCode: 'CLIENT_REQUEST_OR_NEED',
            timingExceptionNotes: 'Client needed more time',
          }
        : {}),
    }
    if (!dryRun) {
      await api('PATCH', `/scheduled-jobs-housekeeping/jobs/${v.jobId}/complete`, body)
      log(`  completed ${actual}`)
    } else {
      log(`  would complete ${actual}; tasks: ${done.length} done${left.length ? `, ${left.length} left` : ''}`)
    }
    return {
      jobId: v.jobId,
      label,
      planned,
      actual,
      outcome: dryRun ? 'Would be completed' : 'Completed',
      completed: !dryRun,
      tasksDone: done,
      tasksLeft: left,
      medicinesGiven: medicines.given,
      medicinesLeft: medicines.left,
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    log(`  ✖ ${message}`)
    return {
      jobId: v.jobId,
      label,
      planned,
      actual,
      outcome: `Not completed: ${message}`,
      completed: false,
      tasksDone: [],
      tasksLeft: [],
      medicinesGiven: [],
      medicinesLeft: [],
    }
  }
}

/** Pay, charge, travel and mileage — as the app priced each completed visit for this carer. */
async function readPay(employeeId: string, date: string, results: VisitCompletionResult[], log: (line: string) => void) {
  const list =
    (
      await api<Array<{ id: string; scheduledJobId: string; employeeId: string | null }>>(
        'GET',
        `/billing/visit-reconciliations?employeeId=${employeeId}&dateFrom=${date}&dateTo=${date}&limit=100`,
      )
    ).data ?? []
  for (const r of results.filter((x) => x.completed)) {
    const recon = list.find((x) => x.scheduledJobId === r.jobId && x.employeeId === employeeId)
    if (!recon) {
      r.outcome += ' — pay record not found yet (see Billing → Visit reconciliations)'
      continue
    }
    type Detail = {
      status: string
      approvedPayable: string
      approvedBillable: string
      payableAmount: unknown
      billableAmount: unknown
      currency: string
      travelMiles: number | null
      travelMinutes: number | null
      exceptions?: Array<{ code?: string; message?: string } | string> | null
      travelPay?: {
        mileage: { amount: number; explanation: string } | null
        travel: { amount: number; explanation: string } | null
      } | null
      previousVisit?: { serviceUserName: string; startDateTime: string } | null
    }
    const d = (await api<Detail>('GET', `/billing/visit-reconciliations/${recon.id}`)).data
    if (!d) continue
    r.pay = {
      status: d.status,
      payable: d.approvedPayable,
      billable: d.approvedBillable,
      payAmount: amount(d.payableAmount),
      chargeAmount: amount(d.billableAmount),
      currency: d.currency || 'GBP',
      travelMinutes: d.travelMinutes,
      travelMiles: d.travelMiles,
      mileageAmount: d.travelPay?.mileage?.amount ?? null,
      mileageExplanation: d.travelPay?.mileage?.explanation ?? null,
      travelAmount: d.travelPay?.travel?.amount ?? null,
      travelExplanation: d.travelPay?.travel?.explanation ?? null,
      fromPreviousVisit: d.previousVisit ? `${d.previousVisit.serviceUserName} at ${hm(d.previousVisit.startDateTime)}` : null,
      exceptions: (d.exceptions ?? []).map((x) => (typeof x === 'string' ? x : x.message || x.code || '')).filter(Boolean),
    }
    log(`  ${r.label}: pay ${r.pay.payAmount ?? '—'} · charge ${r.pay.chargeAmount ?? '—'} · travel ${r.pay.travelMinutes ?? 0} min, ${r.pay.travelMiles ?? 0} mi`)
  }
}
