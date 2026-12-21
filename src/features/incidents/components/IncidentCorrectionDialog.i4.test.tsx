import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { IncidentDetail } from '@/features/incidents/types'

const none = { data: { rows: [] }, isLoading: false }
const correct = { mutate: vi.fn(), reset: vi.fn(), isPending: false }
vi.mock('@/features/service-users/hooks/useServiceUsers', () => ({ useServiceUsers: () => none }))
vi.mock('@/features/employees/hooks/useEmployees', () => ({ useEmployees: () => none }))
vi.mock('@/features/settings/hooks/useLocationManagement', () => ({ useServiceUserLocations: () => ({ data: { zones: [] } }) }))
vi.mock('@/features/incidents/hooks/useIncidents', () => ({
  useCorrectIncident: () => correct,
  useIncidentCategories: () => ({ data: [] }),
}))
vi.mock('@/features/incidents/components/IncidentVisitPicker', () => ({ IncidentVisitPicker: () => null, NOT_DURING_VISIT: 'NONE' }))
vi.mock('@/features/incidents/components/IncidentStaffMultiSelect', () => ({ IncidentStaffMultiSelect: () => null }))
vi.mock('@/features/incidents/components/IncidentPrivacyField', () => ({ IncidentPrivacyField: () => null }))

import { IncidentCorrectionDialog } from './IncidentCorrectionDialog'

const incident = {
  id: 'i1',
  occurredAt: '2026-11-01T10:00:00.000Z',
  category: { id: 'c1', key: 'OTHER', label: 'General / Other Incident' },
  subtype: null,
  affectedPersonKinds: [],
  locationKey: 'OTHER',
  locationDetail: 'Garden',
  immediateActionCodes: [],
  whoInformedKeys: [],
  severity: 'LOW',
  privacyLevel: 'NORMAL',
} as unknown as IncidentDetail

describe('IncidentCorrectionDialog (I-4)', () => {
  it('clears each message as its field is put right, next to Save as well', () => {
    render(<IncidentCorrectionDialog incident={incident} open onOpenChange={() => {}} />)
    const where = screen.getByLabelText(/Describe where/)
    fireEvent.change(where, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(screen.getByText(/Please fix 2 things/)).toBeTruthy()
    expect(correct.mutate).not.toHaveBeenCalled()

    fireEvent.change(where, { target: { value: 'Front garden' } })
    expect(screen.queryByText(/Please fix/)).toBeNull()
    expect(screen.queryByText(/Describe where it happened/)).toBeNull()
    expect(screen.getAllByText(/Say why the details are being corrected/).length).toBeGreaterThan(0)
  })
})
