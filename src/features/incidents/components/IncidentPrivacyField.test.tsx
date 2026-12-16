import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { useAuthStore } from '@/features/auth/store'
import { IncidentPrivacyField, canOpenPrivacyLevel, privacyChoices } from './IncidentPrivacyField'

/** I-7: an incident can be marked highly confidential, but never above what the person can view. */
const initial = useAuthStore.getState()
const as = (...keys: string[]) => {
  const can = ((k: string) => keys.includes(k)) as typeof initial.can
  useAuthStore.setState({ can } as Partial<typeof initial>)
  return can
}
const MANAGER = ['incidents.set_privacy', 'incidents.view_confidential']
const REGISTERED_MANAGER = [...MANAGER, 'incidents.view_highly_confidential']

describe('incident privacy choice', () => {
  beforeEach(() => useAuthStore.setState(initial, true))

  it('is not offered without the permission, or to someone who can only view normal incidents', () => {
    as('incidents.view_highly_confidential')
    const { container, rerender } = render(<IncidentPrivacyField name="p" value="NORMAL" onChange={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
    as('incidents.set_privacy')
    rerender(<IncidentPrivacyField name="p" value="NORMAL" onChange={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('a Manager can choose Restricted; the Registered Manager also Highly confidential', () => {
    expect(privacyChoices(as(...MANAGER))).toEqual(['NORMAL', 'RESTRICTED'])
    as(...REGISTERED_MANAGER)
    const onChange = vi.fn()
    render(<IncidentPrivacyField name="p" value="NORMAL" onChange={onChange} />)
    fireEvent.click(screen.getByRole('radio', { name: /highly confidential \(/i }))
    expect(onChange).toHaveBeenCalledWith('HIGHLY_CONFIDENTIAL')
  })

  it('only someone who can view highly confidential incidents can lower a level', () => {
    expect(privacyChoices(as(...MANAGER), 'RESTRICTED')).toEqual(['RESTRICTED'])
    expect(privacyChoices(as(...REGISTERED_MANAGER), 'HIGHLY_CONFIDENTIAL')).toHaveLength(3)
  })

  it('knows when the person who reported it cannot open it', () => {
    const can = as(...MANAGER)
    expect(canOpenPrivacyLevel(can, 'RESTRICTED')).toBe(true)
    expect(canOpenPrivacyLevel(can, 'HIGHLY_CONFIDENTIAL')).toBe(false)
  })
})
