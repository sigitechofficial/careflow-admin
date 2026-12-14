import { describe, expect, it } from 'vitest'
import { bodyMapMarkerLocation } from './body-map-location.util'

describe('bodyMapMarkerLocation (RC16 / BM9)', () => {
  it('uses the server label, with the carer detail when asked', () => {
    const m = {
      bodyPart: 'Forearm',
      locationLabel: 'Right forearm (front)',
      locationDisplay: 'Right forearm (front): 2 cm above the wrist',
    }
    expect(bodyMapMarkerLocation(m)).toBe('Right forearm (front)')
    expect(bodyMapMarkerLocation(m, { withDetail: true })).toBe(
      'Right forearm (front): 2 cm above the wrist',
    )
  })

  it('falls back to the body part for older responses', () => {
    expect(bodyMapMarkerLocation({ bodyPart: 'Forearm' })).toBe('Forearm')
    expect(bodyMapMarkerLocation(null)).toBeNull()
  })
})
