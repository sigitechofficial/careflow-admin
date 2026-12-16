import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'

const save = vi.hoisted(() => vi.fn())
const state = vi.hoisted(() => ({ settings: {} as Record<string, unknown> }))
vi.mock('@tanstack/react-router', () => ({ Link: (p: { children?: ReactNode }) => <a href="#x">{p.children}</a> }))
vi.mock('@/shared/lib/toast', () => ({ toastSuccess: vi.fn(), toastApiError: vi.fn() }))
vi.mock('@/features/auth/store', () => ({ useAuthStore: (pick: (s: unknown) => unknown) => pick({ can: () => true }) }))
vi.mock('@/features/settings/hooks/useGeneralSettings', () => ({
  useGeneralSettings: () => ({ data: state.settings, isLoading: false, error: null }),
  useUpdateGeneralSettings: () => ({ mutateAsync: save, isPending: false }),
}))

import { GeneralSettingsAlertsPanel } from './GeneralSettingsAlertsPanel'
import { GeneralSettingsIncidentManagementPanel } from './GeneralSettingsIncidentManagementPanel'

const row = (label: string) => screen.getByText(label).closest('[data-setting-row]') as HTMLElement

describe('SET-2 wave 2 settings', () => {
  beforeEach(() => {
    save.mockReset().mockImplementation(async () => state.settings)
    state.settings = {
      incidentEditLimitEnabled: false,
      incidentDetailsEditableMinutes: 60,
      incidentDisplayLimitEnabled: false,
      incidentDisplayHours: 12,
      alertsSettings: {
        actionsOverdueEnabled: false,
        actionsOverdueMinutes: 30,
        requiredCheckNotTicked: true,
        requiredMedicationNotGiven: true,
      },
    }
  })

  it('incident limits start off; the number opens when the limit is switched on', async () => {
    render(<GeneralSettingsIncidentManagementPanel />)
    const minutes = screen.getByLabelText('Minutes incident details remain editable')
    expect(minutes).toBeDisabled()
    fireEvent.click(within(row('Limit how long carers can change their report')).getByRole('switch'))
    expect(minutes).toBeEnabled()
    fireEvent.change(minutes, { target: { value: '90' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    const sent = save.mock.calls[0]![0] as Record<string, unknown>
    expect(sent).toMatchObject({
      incidentEditLimitEnabled: true,
      incidentDetailsEditableMinutes: 90,
      incidentDisplayLimitEnabled: false,
    })
    expect(sent).not.toHaveProperty('incidentDefaultStatus')
    expect(sent).not.toHaveProperty('incidentTypeSettings')
  })

  it('alerts: settings that another setting decides are not offered or sent', async () => {
    render(<GeneralSettingsAlertsPanel />)
    expect(screen.queryByText('Beep on new alert?')).toBeNull()
    expect(screen.getAllByText('Open Care policies')).toHaveLength(2)
    fireEvent.click(within(row('Alert when incident actions are overdue')).getByRole('switch'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0]![0]).toEqual({
      alertActionsOverdueEnabled: true,
      alertActionsOverdueMinutes: 30,
      alertRequiredCheckNotTicked: true,
      alertRequiredMedicationNotGiven: true,
    })
  })
})
