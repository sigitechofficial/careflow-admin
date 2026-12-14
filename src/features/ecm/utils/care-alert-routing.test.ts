import { describe, expect, it } from 'vitest'
import { notificationDialogKind, notificationRingsOffice } from './ecm-urgent-alert.util'
import {
  dialogHeadline,
  emptyUrgentOfficeDialogState,
  enqueueUrgentOfficeDialog,
  urgentDialogAlertFromNotification,
} from './ecm-urgent-dialog.util'

const base = {
  title: 'Critical reading: Oxygen saturation 88 % — Joan',
  message: 'Oxygen saturation 88 %.',
  createdAt: '2026-12-09T10:00:00.000Z',
  recordId: 'exc-1',
}

describe('care alerts: the server decides ringing and the popup (RC4)', () => {
  it('rings when the server says urgent, whatever the kind', () => {
    expect(notificationRingsOffice({ kind: 'OBSERVATION_CRITICAL', urgent: true })).toBe(true)
  })

  it('does not ring when the server says not urgent, even for a kind on the old list', () => {
    expect(notificationRingsOffice({ kind: 'UNABLE_TO_START', urgent: false })).toBe(false)
  })

  it('falls back to the kind lists for notifications without the flag', () => {
    expect(notificationRingsOffice({ kind: 'CARER_SOS' })).toBe(true)
    expect(notificationRingsOffice({ kind: 'OBSERVATION_CRITICAL' })).toBe(false)
  })

  it('opens the popup for a care alert only when the server says dialog', () => {
    expect(notificationDialogKind({ kind: 'NEWS2_EMERGENCY', dialog: true })).toBe('NEWS2_EMERGENCY')
    expect(notificationDialogKind({ kind: 'BODY_MAP_HIGH_RISK', dialog: false })).toBeNull()
    expect(notificationDialogKind({ kind: 'NEWS2_EMERGENCY' })).toBeNull()
  })

  it('never opens the popup for a kind it cannot show', () => {
    expect(notificationDialogKind({ kind: 'MISSED_VISIT', dialog: true })).toBeNull()
  })

  it('queues two critical readings on the same visit as two alerts', () => {
    const a = urgentDialogAlertFromNotification({
      ...base,
      metadata: { kind: 'OBSERVATION_CRITICAL', dialog: true, scheduledJobId: 'job-1' },
    })!
    const b = urgentDialogAlertFromNotification({
      ...base,
      recordId: 'exc-2',
      metadata: { kind: 'NEWS2_EMERGENCY', dialog: true, scheduledJobId: 'job-1' },
    })!
    const state = enqueueUrgentOfficeDialog(enqueueUrgentOfficeDialog(emptyUrgentOfficeDialogState(), a), b)
    expect(state.visits[0].alerts).toHaveLength(2)
    // Most serious first in the headline.
    expect(dialogHeadline(state.visits[0])).toBe('NEWS2 emergency (+1 more)')
  })
})
