import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CarePolicyRow } from '@/features/settings/api/care-policies.api'

const row = (key: string, label: string, group: string): CarePolicyRow => ({
  rule: {
    key,
    group,
    label,
    description: `${label} description`,
    levels: ['ORGANISATION'],
    decision: 'D57',
    kind: 'choice',
    default: 'AUTO_FROM_MAR',
    options: [
      { value: 'AUTO_FROM_MAR', label: 'Auto-complete from MAR' },
      { value: 'SEPARATE_SIGN_OFF', label: 'Require separate sign-off' },
    ],
  },
  ownValue: null,
  isSetHere: false,
  inherited: { key, value: 'AUTO_FROM_MAR', source: 'DEFAULT' },
  effective: { key, value: 'AUTO_FROM_MAR', source: 'DEFAULT' },
})

vi.mock('@/features/settings/api/care-policies.api', async importOriginal => ({
  ...(await importOriginal<typeof import('@/features/settings/api/care-policies.api')>()),
  useCarePolicies: () => ({
    isLoading: false,
    isError: false,
    data: {
      groups: { MEDICINES: 'Medicines', CARER_APP: 'Carer app' },
      rules: [
        row('MEDICATION_PROMPT_TASK', 'Medication prompt task', 'MEDICINES'),
        row('MED_FULLY_MET_DOSES', 'Doses needed to close a visit as Fully met', 'MEDICINES'),
      ],
    },
  }),
  useSaveCarePolicy: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
}))

import { CarePoliciesPanel } from './CarePoliciesPanel'

/** X22: General Settings › Medication Task Settings shows just that setting, on the care-policy save path. */
describe('CarePoliciesPanel with ruleKeys (X22)', () => {
  it('shows only the chosen rule, under the section title', () => {
    render(
      <CarePoliciesPanel
        level="ORGANISATION"
        ruleKeys={['MEDICATION_PROMPT_TASK']}
        title="Medication Task Settings"
      />,
    )
    expect(screen.getByText('Medication Task Settings')).toBeInTheDocument()
    expect(screen.getByText('Medication prompt task')).toBeInTheDocument()
    expect(screen.queryByText('Doses needed to close a visit as Fully met')).not.toBeInTheDocument()
  })

  it('without ruleKeys every rule shows, grouped as before', () => {
    render(<CarePoliciesPanel level="ORGANISATION" />)
    expect(screen.getByText('Medicines')).toBeInTheDocument()
    expect(screen.getByText('Doses needed to close a visit as Fully met')).toBeInTheDocument()
  })
})
