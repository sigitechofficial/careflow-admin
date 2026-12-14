import { describe, expect, it } from 'vitest'
import { formatTabAnsweredMeta, notNeededTabNumbers } from './section-progress'

describe('C11: assessment side-nav wording', () => {
  it('a tool tab with no template questions is an assessment tool, not "No fields"', () => {
    expect(formatTabAnsweredMeta({ kind: 'pain-tool' }, { answered: 0, total: 0 })).toBe('Assessment tool')
    expect(formatTabAnsweredMeta({ kind: 'form-section' }, { answered: 0, total: 0 })).toBe('No fields')
    expect(formatTabAnsweredMeta({ kind: 'must-tool' }, { answered: 2, total: 9 })).toBe('2 of 9 answered')
  })

  it('names the hidden tab numbers', () => {
    expect(notNeededTabNumbers([{ displayNumber: 10 }])).toBe('Tab 10')
    expect(notNeededTabNumbers([{ displayNumber: 14 }, { displayNumber: 10 }])).toBe('Tabs 10, 14')
  })
})
