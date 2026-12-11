import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OfficeAuthorisedBadge } from './EcmVisitQueueCard'
import { AttendanceTrustLines } from './EcmVisitDetailPanel'
import type { EcmAttendanceTrust, EcmExceptionRow } from '@/features/ecm/types/ecm.types'

const trust = (over: Partial<EcmAttendanceTrust> = {}): EcmAttendanceTrust => ({
  method: 'MANUAL',
  officeAuthorised: true,
  authorisedByName: 'Abeeha Office',
  mockLocation: false,
  outsideArea: true,
  headline: 'Manual, authorised by office (GPS not working)',
  badge: 'Office authorised Manual · by Abeeha Office',
  confidenceLabel:
    'Partly verified: Manual check-in authorised by the office (location not checked)',
  lines: ['Manual, authorised by office (GPS not working)', 'Authorised by Abeeha Office'],
  ...over,
})

describe('attendance trust (RC2: A3, A8)', () => {
  it('the queue card says the office authorised the Manual check-in, and by whom', () => {
    render(<OfficeAuthorisedBadge rows={[{ attendanceTrust: trust() } as EcmExceptionRow]} />)
    expect(screen.getByTestId('ecm-office-authorised-badge')).toHaveTextContent(
      'Office authorised Manual · by Abeeha Office',
    )
  })

  it('no badge for a carer who was not authorised', () => {
    const { container } = render(
      <OfficeAuthorisedBadge
        rows={[
          { attendanceTrust: trust({ officeAuthorised: false, badge: null }) } as EcmExceptionRow,
        ]}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('the visit detail reads the confidence in words, never a bare "Rejected"', () => {
    render(
      <AttendanceTrustLines
        trust={trust({
          officeAuthorised: false,
          mockLocation: true,
          confidenceLabel: 'Location not trusted: mock location detected',
          lines: ["Location can't be trusted (mock location)"],
        })}
      />,
    )
    expect(screen.getByText('Location not trusted: mock location detected')).toBeInTheDocument()
    expect(screen.getByText("Location can't be trusted (mock location)")).toBeInTheDocument()
  })
})
