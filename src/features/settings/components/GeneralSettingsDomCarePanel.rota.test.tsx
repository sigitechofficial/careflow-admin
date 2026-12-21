import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

const panel = readFileSync('src/features/settings/components/GeneralSettingsDomCarePanel.tsx', 'utf8')

describe('Dom Care settings (SET-2)', () => {
  it('starts each rota setting at how the system worked before it was built', () => {
    for (const line of [
      'domFutureVisitsDays: 0,',
      'domShowAllEmployeesAcrossZones: false,',
      "carerPickerOrder: 'NAME',",
      'domLateVisitZoneAlertsEnabled: false,',
      'domEmailTomorrowsSchedule: false,',
    ])
      expect(panel).toContain(line)
  })
})
