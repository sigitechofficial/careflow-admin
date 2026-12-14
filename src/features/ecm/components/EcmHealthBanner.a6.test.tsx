import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EcmChannelWarnings } from './EcmHealthBanner'

describe('alert channel warnings (A6 / A12)', () => {
  it('names each channel that is not set up', () => {
    render(
      <EcmChannelWarnings
        channels={{
          email: { mode: 'log', configured: false, warning: 'Email is not set up' },
          text: { mode: 'live', configured: true, warning: null },
        }}
      />,
    )
    expect(screen.getByText('Alerts outside CareFlow are not set up')).toBeInTheDocument()
    expect(screen.getByText('Email is not set up')).toBeInTheDocument()
  })

  it('shows nothing when both are set up', () => {
    const { container } = render(
      <EcmChannelWarnings
        channels={{
          email: { mode: 'smtp', configured: true, warning: null },
          text: { mode: 'live', configured: true, warning: null },
        }}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
