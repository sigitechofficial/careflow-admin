import { describe, expect, it } from 'vitest'
import {
  isSkippableIncompleteBlock,
  partitionSubmitValidationBlocks,
  type ValidationIssue,
} from '@/features/service-users/initial-assessment/utils/submit-validation'

// A3: consent and assessor sign-off are hard blocks unless Settings › General › Pre-assessment
// "Allow submitting an assessment without consent and assessor sign-off" is on.
const missingAnswer: ValidationIssue = { message: 'Required: Next of kin', sectionNumber: 1, blocking: true }
const missingConsent: ValidationIssue = {
  message: 'Required: Consent to share information',
  sectionNumber: 2,
  blocking: true,
  kind: 'consent',
}
const missingSignOff: ValidationIssue = {
  message: 'Assessor sign-off required: sign and date the assessment',
  sectionNumber: 14,
  blocking: true,
  kind: 'sign_off',
}
const hardRule: ValidationIssue = { message: 'Assessment date is in the future', sectionNumber: 1, blocking: true }

describe('consent and sign-off submit rule', () => {
  it('blocks consent and sign-off when the setting is off (default)', () => {
    const { hardBlocks, skippableBlocks } = partitionSubmitValidationBlocks([
      missingAnswer,
      missingConsent,
      missingSignOff,
      hardRule,
    ])
    expect(hardBlocks).toEqual([missingConsent, missingSignOff, hardRule])
    expect(skippableBlocks).toEqual([missingAnswer])
  })

  it('lets them be skipped as incomplete when the setting is on', () => {
    const { hardBlocks, skippableBlocks } = partitionSubmitValidationBlocks(
      [missingAnswer, missingConsent, missingSignOff, hardRule],
      true,
    )
    expect(hardBlocks).toEqual([hardRule])
    expect(skippableBlocks).toEqual([missingAnswer, missingConsent, missingSignOff])
  })

  it('never makes a non-skippable rule skippable', () => {
    expect(isSkippableIncompleteBlock(hardRule, true)).toBe(false)
  })
})
