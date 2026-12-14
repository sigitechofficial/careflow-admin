import { describe, expect, it } from 'vitest'
import {
  DEFAULT_RAISE_REQUIREMENTS,
  missingRaiseFields,
} from '@/features/safeguarding/safeguarding-raise-requirements'

const empty = { hasPerson: false, category: '', riskLevel: '', description: '' }

describe('missingRaiseFields (SG-2)', () => {
  it('by default lists the person, category, risk and description', () => {
    expect(missingRaiseFields(DEFAULT_RAISE_REQUIREMENTS, empty)).toEqual([
      'who the concern is about',
      'the category',
      'the risk level',
      'what the concern is',
    ])
  })

  it('"Category and risk level" does not ask for the person', () => {
    const req = { rule: 'CATEGORY_RISK' as const, person: false, category: true, riskLevel: true }
    expect(missingRaiseFields(req, { ...empty, category: 'NEGLECT', description: 'x' })).toEqual([
      'the risk level',
    ])
  })

  it('"Only what the concern is" needs only the description', () => {
    const req = { rule: 'DESCRIPTION_ONLY' as const, person: false, category: false, riskLevel: false }
    expect(missingRaiseFields(req, empty)).toEqual(['what the concern is'])
    expect(missingRaiseFields(req, { ...empty, description: 'Bruise on arm' })).toEqual([])
  })
})
