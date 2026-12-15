import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const state = vi.hoisted(() => ({
  settings: {} as { fieldStatus?: Record<string, 'LIVE' | 'COMING_SOON'> },
}))
vi.mock('@/features/settings/hooks/useGeneralSettings', () => ({
  useGeneralSettings: () => ({ data: state.settings, isLoading: false, error: null }),
}))

import { ComingSoonSection, GeneralSettingsCard, SettingsRow } from './GeneralSettingsCard'

function Toggle({ onChange }: { onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(true)}>
      Yes
    </button>
  )
}

describe('SET-2: settings the system does not use yet', () => {
  beforeEach(() => {
    state.settings = {
      fieldStatus: { optionalFamilyPortalEnabled: 'COMING_SOON', timezone: 'LIVE', wellbeingLabel1: 'COMING_SOON' },
    }
  })

  it('a Coming soon row shows the badge, and its control is switched off', async () => {
    const onChange = vi.fn()
    render(
      <SettingsRow label="Family Portal Enabled" field="optionalFamilyPortalEnabled">
        <Toggle onChange={onChange} />
      </SettingsRow>,
    )
    const row = screen.getByText('Family Portal Enabled').closest('[data-setting-row]') as HTMLElement
    expect(within(row).getByText('Coming soon')).toBeInTheDocument()
    expect(row).toHaveTextContent('Saved, but not used yet')
    expect(within(row).getByRole('button', { name: 'Yes' })).toBeDisabled()
    await userEvent.click(within(row).getByRole('button', { name: 'Yes' }))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('a live row is unchanged', async () => {
    const onChange = vi.fn()
    render(
      <SettingsRow label="Time zone" field="timezone">
        <Toggle onChange={onChange} />
      </SettingsRow>,
    )
    expect(screen.queryByText('Coming soon')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Yes' }))
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('a card or block is switched off when any of its columns is Coming soon', () => {
    render(
      <>
        <GeneralSettingsCard title="Daily Journal Setting" field={['timezone', 'wellbeingLabel1']}>
          <input aria-label="Label 1" />
        </GeneralSettingsCard>
        <ComingSoonSection fields="optionalFamilyPortalEnabled">
          <input aria-label="Visit info" />
        </ComingSoonSection>
      </>,
    )
    expect(screen.getAllByText('Coming soon')).toHaveLength(2)
    expect(screen.getByLabelText('Label 1')).toBeDisabled()
    expect(screen.getByLabelText('Visit info')).toBeDisabled()
  })

  it('without a status from the API, everything counts as live', () => {
    state.settings = {}
    render(
      <SettingsRow label="Family Portal Enabled" field="optionalFamilyPortalEnabled">
        <input aria-label="Portal" />
      </SettingsRow>,
    )
    expect(screen.queryByText('Coming soon')).toBeNull()
    expect(screen.getByLabelText('Portal')).toBeEnabled()
  })
})
