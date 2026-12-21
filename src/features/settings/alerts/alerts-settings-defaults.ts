import type { OrganisationAlertsSettings } from '@/features/settings/types'

export const DEFAULT_ALERTS_SETTINGS: OrganisationAlertsSettings = {
  actionsOverdueEnabled: false,
  actionsOverdueMinutes: 30,
  requiredCheckNotTicked: true,
  requiredMedicationNotGiven: true,
}

export const ALERTS_TOOLTIPS = {
  actionsOverdue:
    'Yes: when an action on an open incident passes its due date, the managers who may open that incident get one alert. It closes when the action is done, moved or removed.\nNo: overdue actions only show on the incident and the incidents list.',
  actionsOverdueMinutes:
    'How long after the due date the alert is sent. An action due on a day is overdue when that day ends.',
  requiredCheckNotTicked:
    'Yes: when a carer clocks out without the leaving checks (an older app) and Care policies › "Clock-out without leaving checks" is set to flag it, the office gets a "Clocked out without leaving checks" alert.\nNo: no alert for that, anywhere.\nA No answered on a leaving check always alerts the office; how is set in Care policies.',
  requiredMedicationNotGiven:
    'Yes: the office is notified when a dose is recorded as missed or refused.\nNo: no notification for missed or refused doses.\nControlled drugs and PRN doses over their limits always notify the office.',
} as const

export function alertsSettingsToPayload(s: OrganisationAlertsSettings) {
  return {
    alertActionsOverdueEnabled: s.actionsOverdueEnabled,
    alertActionsOverdueMinutes: s.actionsOverdueMinutes,
    alertRequiredCheckNotTicked: s.requiredCheckNotTicked,
    alertRequiredMedicationNotGiven: s.requiredMedicationNotGiven,
  }
}

export function clampAlertsDraft(s: OrganisationAlertsSettings): OrganisationAlertsSettings {
  return {
    ...s,
    actionsOverdueMinutes: Math.min(1440, Math.max(1, Math.round(s.actionsOverdueMinutes) || 30)),
  }
}
