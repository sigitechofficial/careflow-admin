import type { OrganisationAlertsSettings } from '@/features/settings/types'

export const DEFAULT_ALERTS_SETTINGS: OrganisationAlertsSettings = {
  actionsOverdueEnabled: true,
  actionsOverdueMinutes: 30,
  requiredCheckNotTicked: true,
  requiredMedicationNotGiven: true,
  scheduleJobsBeforeHours: 24,
  beepOnNewAlert: true,
  fluidAlertsEnabled: false,
}

export const ALERTS_TOOLTIPS = {
  actionsOverdue:
    'Organisation setting for incident follow-up overdue timing. Independent notification behaviour is unchanged.',
  actionsOverdueMinutes:
    'Stored threshold (minutes) for incident follow-up overdue timing.',
  requiredCheckNotTicked:
    'Yes: when a carer clocks out without the leaving checks (an older app) and Care policies › "Clock-out without leaving checks" is set to flag it, the office gets a "Clocked out without leaving checks" alert.\nNo: no alert for that, anywhere.\nA No answered on a leaving check always alerts the office; how is set in Care policies.',
  requiredMedicationNotGiven:
    'Yes: the office is notified when a dose is recorded as missed or refused.\nNo: no notification for missed or refused doses.\nControlled drugs and PRN doses over their limits always notify the office.',
  scheduleJobsBeforeHours:
    'Persisted setting for operations dashboards.',
  beepOnNewAlert:
    'Persisted setting for operations dashboard sound.',
  fluidAlerts:
    'Persisted organisation setting for fluid-alert preferences.',
} as const

export function alertsSettingsToPayload(s: OrganisationAlertsSettings) {
  return {
    alertActionsOverdueEnabled: s.actionsOverdueEnabled,
    alertActionsOverdueMinutes: s.actionsOverdueMinutes,
    alertRequiredCheckNotTicked: s.requiredCheckNotTicked,
    alertRequiredMedicationNotGiven: s.requiredMedicationNotGiven,
    alertScheduleJobsBeforeHours: s.scheduleJobsBeforeHours,
    alertBeepOnNewAlert: s.beepOnNewAlert,
    alertFluidAlertsEnabled: s.fluidAlertsEnabled,
  }
}

export function clampAlertsDraft(s: OrganisationAlertsSettings): OrganisationAlertsSettings {
  return {
    ...s,
    actionsOverdueMinutes: Math.min(1440, Math.max(1, Math.round(s.actionsOverdueMinutes) || 30)),
    scheduleJobsBeforeHours: Math.min(168, Math.max(1, Math.round(s.scheduleJobsBeforeHours) || 24)),
  }
}
