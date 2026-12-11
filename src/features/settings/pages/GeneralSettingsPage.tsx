import type { LucideIcon } from 'lucide-react'
import {
  AlertTriangle,
  Pill,
  Bell,
  ClipboardCheck,
  ShieldCheck,
  CalendarClock,
  ClipboardList,
  Home,
  Info,
  Megaphone,
  ListChecks,
  Scale,
  Settings,
  Shield,
  Smartphone,
  SlidersHorizontal,
  UserCheck,
  Users,
  Workflow,
} from 'lucide-react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { PageHeader } from '@/shared/ui/page-elements'
import { cn } from '@/shared/lib/utils'
import { GeneralSettingsGeneralPanel } from '@/features/settings/components/GeneralSettingsGeneralPanel'
import { GeneralSettingsEmployeeSection } from '@/features/settings/components/GeneralSettingsEmployeeSection'
import { GeneralSettingsServiceManagementPanel } from '@/features/settings/components/GeneralSettingsServiceManagementPanel'
import { GeneralSettingsDomCarePanel } from '@/features/settings/components/GeneralSettingsDomCarePanel'
import { GeneralSettingsDomCareShiftsPanel } from '@/features/settings/components/GeneralSettingsDomCareShiftsPanel'
import { GeneralSettingsDomRulesPanel } from '@/features/settings/components/GeneralSettingsDomRulesPanel'
import { GeneralSettingsIncidentManagementPanel } from '@/features/settings/components/GeneralSettingsIncidentManagementPanel'
import { GeneralSettingsSupervisionPanel } from '@/features/settings/components/GeneralSettingsSupervisionPanel'
import { GeneralSettingsReviewsPanel } from '@/features/settings/components/GeneralSettingsReviewsPanel'
import { GeneralSettingsOptionalPanel } from '@/features/settings/components/GeneralSettingsOptionalPanel'
import { GeneralSettingsPreAssessmentPanel } from '@/features/settings/components/GeneralSettingsPreAssessmentPanel'
import { GeneralSettingsAlertsPanel } from '@/features/settings/components/GeneralSettingsAlertsPanel'
import { CarePoliciesPanel } from '@/features/settings/care-policies/CarePoliciesPanel'
import { GeneralSettingsCriticalInformationPanel } from '@/features/settings/components/GeneralSettingsCriticalInformationPanel'
import { GeneralSettingsAppSettingPanel } from '@/features/settings/components/GeneralSettingsAppSettingPanel'
import { GeneralSettingsPrivacyPanel } from '@/features/settings/components/GeneralSettingsPrivacyPanel'
import { GeneralSettingsCarerNotificationsPanel } from '@/features/settings/components/GeneralSettingsCarerNotificationsPanel'
import { GeneralSettingsCareStartPanel } from '@/features/settings/components/GeneralSettingsCareStartPanel'
import { GeneralSettingsFinancialApprovalsPanel } from '@/features/settings/components/GeneralSettingsFinancialApprovalsPanel'
import { GeneralSettingsOfficeAlertsPanel } from '@/features/settings/components/GeneralSettingsOfficeAlertsPanel'

export type GeneralSettingsTabId =
  | 'general'
  | 'employee'
  | 'service-management'
  | 'care-start'
  | 'financial-approvals'
  | 'dom-care'
  | 'dom-care-shifts'
  | 'dom-rules'
  | 'incident-management'
  | 'supervision'
  | 'reviews'
  | 'optional'
  | 'pre-assessment'
  | 'alerts'
  | 'care-policies'
  | 'medication-tasks'
  | 'critical-information'
  | 'app-setting'
  | 'carer-notifications'
  | 'privacy'

const GENERAL_SETTINGS_TABS: { id: GeneralSettingsTabId; label: string; Icon: LucideIcon }[] = [
  { id: 'general', label: 'General', Icon: Settings },
  { id: 'employee', label: 'Employee Settings', Icon: Users },
  { id: 'service-management', label: 'Service Management', Icon: Workflow },
  { id: 'care-start', label: 'Care start readiness', Icon: ClipboardCheck },
  { id: 'financial-approvals', label: 'Financial approvals', Icon: ShieldCheck },
  { id: 'dom-care', label: 'Dom Care Settings', Icon: Home },
  { id: 'dom-care-shifts', label: 'Dom Care Shifts & Allocation', Icon: ListChecks },
  { id: 'dom-rules', label: 'Dom Rules', Icon: Scale },
  { id: 'incident-management', label: 'Incident Management', Icon: AlertTriangle },
  { id: 'supervision', label: 'Supervision', Icon: UserCheck },
  { id: 'reviews', label: 'Reviews & reminders', Icon: CalendarClock },
  { id: 'optional', label: 'Optional Settings', Icon: SlidersHorizontal },
  { id: 'pre-assessment', label: 'Pre Assessment', Icon: ClipboardList },
  { id: 'alerts', label: 'Alerts', Icon: Bell },
  { id: 'care-policies', label: 'Care policies', Icon: ShieldCheck },
  { id: 'medication-tasks', label: 'Medication Task Settings', Icon: Pill },
  { id: 'critical-information', label: 'Critical Information', Icon: Info },
  { id: 'app-setting', label: 'App Setting', Icon: Smartphone },
  { id: 'carer-notifications', label: 'Carer Notifications', Icon: Megaphone },
  { id: 'privacy', label: 'Privacy', Icon: Shield },
]

export default function GeneralSettingsPage() {
  const navigate = useNavigate()
  const search = useRouterState({ select: s => s.location.search as { tab?: string } })
  const activeTab =
    search.tab && GENERAL_SETTINGS_TABS.some(t => t.id === search.tab)
      ? (search.tab as GeneralSettingsTabId)
      : 'general'

  const setTab = (tab: GeneralSettingsTabId) => {
    void navigate({ to: '/settings/general', search: { tab } as Record<string, string> })
  }

  return (
    <div className="flex flex-col gap-4" data-testid="general-settings-page">
      <PageHeader
        className="shrink-0"
        title="General Settings"
        description="Organisation-wide care rules, time display, and module configuration."
        icon={<Settings className="h-4 w-4 text-muted-foreground" aria-hidden />}
        breadcrumb={[
          { label: 'Home', href: '/' },
          { label: 'Settings', href: '/settings' },
          { label: 'General Settings' },
        ]}
      />

      <div className="flex flex-col rounded-xl border border-border bg-card shadow-sm md:flex-row">
        <nav
          className={cn(
            'flex shrink-0 gap-0.5 overflow-x-auto',
            'border-b border-border bg-muted/30 p-2',
            'md:sticky md:top-0 md:h-fit md:max-h-[calc(100dvh-5rem)] md:w-64 md:flex-col md:overflow-y-auto md:overflow-x-visible',
            'md:border-b-0 md:border-r',
          )}
          aria-label="General settings sections"
          data-testid="general-settings-tabs"
        >
          {GENERAL_SETTINGS_TABS.map(tab => {
            const isActive = tab.id === activeTab
            const Icon = tab.Icon
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`general-settings-tab-${tab.id}`}
                onClick={() => setTab(tab.id)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors md:w-full',
                  isActive
                    ? 'bg-card text-foreground shadow-sm ring-1 ring-border md:border-l-2 md:border-l-primary md:pl-[10px] md:ring-0'
                    : 'text-muted-foreground hover:bg-card/70 hover:text-foreground',
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive ? 'text-primary' : 'text-muted-foreground',
                  )}
                  aria-hidden
                />
                <span className="min-w-0">{tab.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="min-w-0 flex-1 p-5">
          {activeTab === 'general' && <GeneralSettingsGeneralPanel />}
          {activeTab === 'employee' && <GeneralSettingsEmployeeSection />}
          {activeTab === 'service-management' && <GeneralSettingsServiceManagementPanel />}
          {activeTab === 'care-start' && <GeneralSettingsCareStartPanel />}
          {activeTab === 'financial-approvals' && <GeneralSettingsFinancialApprovalsPanel />}
          {activeTab === 'dom-care' && <GeneralSettingsDomCarePanel />}
          {activeTab === 'dom-care-shifts' && <GeneralSettingsDomCareShiftsPanel />}
          {activeTab === 'dom-rules' && <GeneralSettingsDomRulesPanel />}
          {activeTab === 'incident-management' && <GeneralSettingsIncidentManagementPanel />}
          {activeTab === 'supervision' && <GeneralSettingsSupervisionPanel />}
          {activeTab === 'reviews' && <GeneralSettingsReviewsPanel />}
          {activeTab === 'optional' && <GeneralSettingsOptionalPanel />}
          {activeTab === 'pre-assessment' && <GeneralSettingsPreAssessmentPanel />}
          {activeTab === 'alerts' && (
            <div className="space-y-6">
              <GeneralSettingsAlertsPanel />
              <GeneralSettingsOfficeAlertsPanel />
            </div>
          )}
          {activeTab === 'care-policies' && <CarePoliciesPanel level="ORGANISATION" />}
          {activeTab === 'medication-tasks' && (
            <CarePoliciesPanel
              level="ORGANISATION"
              ruleKeys={['MEDICATION_PROMPT_TASK']}
              title="Medication Task Settings"
              description="How the visit's Medication prompt task is completed in the carer app. Auto-complete from MAR closes it once every dose due on the visit is recorded on the MAR (Partial, naming any dose not given). Require separate sign-off leaves it for the carer to save. A client can have their own setting on their profile's Care policies tab."
            />
          )}
          {activeTab === 'critical-information' && <GeneralSettingsCriticalInformationPanel />}
          {activeTab === 'app-setting' && <GeneralSettingsAppSettingPanel />}
          {activeTab === 'carer-notifications' && (
            <div className="space-y-6">
              <GeneralSettingsCarerNotificationsPanel />
              <CarePoliciesPanel
                level="ORGANISATION"
                ruleKeys={['CARER_NOTIFICATION_RETENTION_DAYS']}
                title="Carer notification inbox"
                description="Every notification sent to a carer is kept in the app's notification list (the bell) for this long, read or not."
              />
            </div>
          )}
          {activeTab === 'privacy' && <GeneralSettingsPrivacyPanel />}
        </div>
      </div>
    </div>
  )
}
