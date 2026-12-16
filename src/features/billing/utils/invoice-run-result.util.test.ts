import { describe, expect, it } from 'vitest'
import { describeInvoiceRunCalculation } from './invoice-run-result.util'

const run = (over: object = {}) => ({
  serviceUsers: 0,
  netTotal: '£0.00',
  visitsNotOnRun: { waitingForApproval: 0, waitingOtherCadence: 0, onAnotherRun: 0 },
  cadenceExclusions: null,
  ...over,
})

describe('what Calculate says (BL-3)', () => {
  it('an empty run with nothing in the period', () => {
    expect(describeInvoiceRunCalculation(run())).toEqual({
      empty: true,
      title: 'Calculated: nothing to invoice for this period',
      description: 'There are no approved visit times or agreed charges in this period.',
    })
  })

  it('an empty run because visits wait for approval or are elsewhere', () => {
    expect(describeInvoiceRunCalculation(run({ visitsNotOnRun: { waitingForApproval: 3, waitingOtherCadence: 0, onAnotherRun: 1 } })).description).toBe(
      '3 visits in this period still need approving for invoice. 1 visit in this period is already on another invoice run.',
    )
  })

  it('people invoiced on the other cadence', () => {
    const r = run({ cadenceExclusions: { runCadence: 'MONTHLY', count: 2, serviceUsers: [] } })
    expect(describeInvoiceRunCalculation(r).description).toBe(
      '2 people with approved visits are not invoiced monthly, so are not on this run.',
    )
  })

  it('waiting visits of people invoiced weekly, on a monthly run', () => {
    const r = run({
      visitsNotOnRun: { waitingForApproval: 0, waitingOtherCadence: 7, onAnotherRun: 0 },
      cadenceExclusions: { runCadence: 'MONTHLY', count: 0, serviceUsers: [] },
    })
    expect(describeInvoiceRunCalculation(r).description).toBe(
      '7 visits waiting for approval are for people who are not invoiced monthly, so they go on another run.',
    )
  })

  it('a run with people says how many and how much', () => {
    expect(describeInvoiceRunCalculation(run({ serviceUsers: 1, netTotal: '£120.00' }))).toEqual({
      empty: false,
      title: 'Calculated: 1 service user, £120.00',
      description: undefined,
    })
  })
})
