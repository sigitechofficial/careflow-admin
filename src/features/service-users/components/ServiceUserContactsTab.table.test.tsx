import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import type { ServiceUserDetailContact } from '@/features/service-users/api/service-users.api'
import { ContactTableSection } from './ServiceUserContactsTab'

const sam = {
  id: 'c1',
  firstName: 'Sam',
  lastName: 'Worker',
  isProfessional: true,
  organisation: 'RBG Adult Social Care',
  role: 'Social worker',
  professionalReference: 'ASC-77812',
  relationshipType: { id: 'rel-sw', code: 'SOCIAL_WORKER', name: 'Social worker' },
  phone: '020 8000 0000',
  mobile: null,
  canReceiveUpdates: false,
} as unknown as ServiceUserDetailContact

const noop = () => undefined

describe('RP-64 professional contacts table', () => {
  it('shows each professional with their organisation, role and reference', () => {
    render(
      <ContactTableSection title="Professional Contacts" variant="professional" rows={[sam]} onAdd={noop} onEdit={noop} onDelete={noop} canCreate canUpdate canDelete />,
    )
    const headers = screen.getAllByRole('columnheader').map((h) => h.textContent)
    expect(headers).toEqual(['Name', 'Organisation', 'Role', 'Their reference', 'Phone', 'Other Phone', 'Portal Access', 'Action'])
    const row = screen.getByText('Sam Worker').closest('tr')!
    expect(within(row).getByTestId('professional-contact-organisation')).toHaveTextContent('RBG Adult Social Care')
    expect(within(row).getByTestId('professional-contact-role')).toHaveTextContent('Social worker')
    expect(within(row).getByTestId('professional-contact-reference')).toHaveTextContent('ASC-77812')
  })

  it('falls back to the relationship for the role, and shows a dash for what is not recorded', () => {
    const gp = { ...sam, id: 'c2', role: null, organisation: null, professionalReference: null, relationshipType: { id: 'r', code: 'OT', name: 'Occupational therapist' } } as unknown as ServiceUserDetailContact
    render(<ContactTableSection title="Professional Contacts" variant="professional" rows={[gp]} onAdd={noop} onEdit={noop} onDelete={noop} canCreate canUpdate canDelete />)
    expect(screen.getByTestId('professional-contact-role')).toHaveTextContent('Occupational therapist')
    expect(screen.getByTestId('professional-contact-organisation')).toHaveTextContent('—')
  })

  it('an empty list spans every column', () => {
    render(<ContactTableSection title="Professional Contacts" variant="professional" rows={[]} onAdd={noop} onEdit={noop} onDelete={noop} canCreate canUpdate canDelete />)
    expect(screen.getByText('No contacts in this category.')).toHaveAttribute('colspan', '8')
  })
})
