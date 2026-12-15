import { describe, expect, it } from 'vitest'
import { ROTA_MODE_OPTIONS, rotaModeShortLabel } from './ComplianceTypesSettingsPanel'

describe('W-4 compliance type: on the rota', () => {
  it('offers follow the organisation, block and warn only', () => {
    expect(ROTA_MODE_OPTIONS.map(o => o.value)).toEqual(['ORGANISATION', 'BLOCK', 'WARN'])
  })
  it('shows the mode in the list in plain words', () => {
    expect(rotaModeShortLabel('BLOCK')).toBe('Blocks')
    expect(rotaModeShortLabel('WARN')).toBe('Warns')
    expect(rotaModeShortLabel(null)).toBe('Organisation setting')
  })
})
