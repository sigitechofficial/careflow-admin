import { describe, expect, it } from 'vitest'
import { titleForPath } from './route-title'

const titles = {
  '/safeguarding': 'Safeguarding',
  '/safeguarding/$caseId': 'Safeguarding case',
  '/crm/new': 'New enquiry or referral',
  '/crm/$enquiryId': 'Enquiry',
  '/payroll/runs/$runId': 'UK payroll run',
  '/a/$x/$y': 'Two params',
  '/a/b/$y': 'More fixed',
}

describe('titleForPath (GEN-1)', () => {
  it('names a record page by its route pattern, not the company name', () => {
    expect(titleForPath('/safeguarding/7f3c1b2a', titles)).toBe('Safeguarding case')
    expect(titleForPath('/payroll/runs/run-1', titles)).toBe('UK payroll run')
  })
  it('prefers an exact path, then the pattern with most fixed parts', () => {
    expect(titleForPath('/crm/new', titles)).toBe('New enquiry or referral')
    expect(titleForPath('/crm/e1', titles)).toBe('Enquiry')
    expect(titleForPath('/a/b/c', titles)).toBe('More fixed')
    expect(titleForPath('/a/z/c', titles)).toBe('Two params')
  })
  it('matches nothing for other shapes', () => {
    expect(titleForPath('/safeguarding/x/y', titles)).toBeUndefined()
    expect(titleForPath('/safeguarding/', titles)).toBeUndefined()
  })
})
