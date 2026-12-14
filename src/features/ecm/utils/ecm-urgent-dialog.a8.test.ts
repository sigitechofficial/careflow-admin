import { describe, expect, it } from 'vitest'
import {
  displayedUrgentOfficeJobId,
  emptyUrgentOfficeDialogState,
  enqueueUrgentOfficeDialog,
  removeUrgentOfficeDialogKind,
  type UrgentOfficeDialogAlert,
} from './ecm-urgent-dialog.util'

function alert(partial: Partial<UrgentOfficeDialogAlert> & Pick<UrgentOfficeDialogAlert, 'kind'>): UrgentOfficeDialogAlert {
  return {
    exceptionId: partial.exceptionId ?? `${partial.kind}-1`,
    scheduledJobId: partial.scheduledJobId ?? 'job-1',
    title: partial.title ?? partial.kind,
    message: partial.message ?? 'msg',
    createdAt: partial.createdAt ?? '2026-12-14T10:00:00.000Z',
    kind: partial.kind,
  }
}

const sosOn = (jobId: string, id = `sos-${jobId}`, createdAt?: string) =>
  alert({ kind: 'CARER_SOS', scheduledJobId: jobId, exceptionId: id, createdAt })

describe('A8: a live SOS stands aside while its visit is open in ECM', () => {
  it('shows the SOS anywhere else, and hides it while that visit is open in ECM', () => {
    const state = enqueueUrgentOfficeDialog(emptyUrgentOfficeDialogState(), sosOn('job-1'))
    expect(displayedUrgentOfficeJobId(state, null)).toBe('job-1')
    expect(displayedUrgentOfficeJobId(state, 'job-1')).toBeNull()
    expect(displayedUrgentOfficeJobId(state, 'job-other')).toBe('job-1')
  })

  it('the SOS stays queued and unacknowledged: leaving the visit brings the popup back', () => {
    const state = enqueueUrgentOfficeDialog(emptyUrgentOfficeDialogState(), sosOn('job-1'))
    expect(displayedUrgentOfficeJobId(state, 'job-1')).toBeNull()
    expect(state.visits[0]?.deferred).toBe(false)
    expect(state.visits[0]?.alerts.map(a => a.exceptionId)).toEqual(['sos-job-1'])
    expect(displayedUrgentOfficeJobId(state, null)).toBe('job-1')
  })

  it('a new SOS on another visit still pops up over the ECM visit', () => {
    let state = enqueueUrgentOfficeDialog(emptyUrgentOfficeDialogState(), sosOn('job-1'))
    state = enqueueUrgentOfficeDialog(state, sosOn('job-2', 'sos-2', '2026-12-14T10:05:00.000Z'))
    expect(displayedUrgentOfficeJobId(state, 'job-1')).toBe('job-2')
  })

  it('an older SOS on another visit is shown while the user is on this one', () => {
    let state = enqueueUrgentOfficeDialog(emptyUrgentOfficeDialogState(), sosOn('job-2', 'sos-2'))
    state = enqueueUrgentOfficeDialog(state, sosOn('job-1', 'sos-1', '2026-12-14T10:05:00.000Z'))
    expect(state.activeJobId).toBe('job-1')
    expect(displayedUrgentOfficeJobId(state, 'job-1')).toBe('job-2')
  })

  it('acknowledging removes it from the queue, so nothing comes back after leaving', () => {
    let state = enqueueUrgentOfficeDialog(emptyUrgentOfficeDialogState(), sosOn('job-1'))
    state = removeUrgentOfficeDialogKind(state, 'job-1', 'CARER_SOS')
    expect(displayedUrgentOfficeJobId(state, null)).toBeNull()
  })

  it('other alert kinds are unchanged: the popup is not hidden for them by the ECM route', () => {
    const state = enqueueUrgentOfficeDialog(
      emptyUrgentOfficeDialogState(),
      alert({ kind: 'LEFT_VISIT_AREA', scheduledJobId: 'job-1' }),
    )
    expect(displayedUrgentOfficeJobId(state, 'job-1')).toBe('job-1')
  })
})
