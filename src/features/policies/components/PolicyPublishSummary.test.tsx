import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PolicyPublishSummary } from '@/features/policies/components/PolicyPublishSummary'

describe('PolicyPublishSummary key points warning', () => {
  it('warns, without blocking, when the version has no key points for staff', () => {
    render(<PolicyPublishSummary title="Falls" reference="POL-1" hasKeyPoints={false} />)
    expect(screen.getByTestId('policy-publish-no-key-points')).toHaveTextContent('You can still publish it.')
  })

  it('shows no warning when key points exist or are not known', () => {
    const { rerender } = render(<PolicyPublishSummary title="Falls" reference="POL-1" hasKeyPoints />)
    expect(screen.queryByTestId('policy-publish-no-key-points')).not.toBeInTheDocument()
    rerender(<PolicyPublishSummary title="Falls" reference="POL-1" />)
    expect(screen.queryByTestId('policy-publish-no-key-points')).not.toBeInTheDocument()
  })
})
