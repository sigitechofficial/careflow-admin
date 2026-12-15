import { describe, expect, it } from 'vitest'
import type { CarePolicyRule } from '@/features/settings/api/care-policies.api'
import { carePolicyValueSummary, isTierBelowFloor } from './care-policy-summary'
import { distinctLocations } from './BranchCarePoliciesPanel'

const base = {
  group: 'ALERTS',
  label: 'L',
  description: 'D',
  levels: ['ORGANISATION'],
  decision: 'D21',
} as const
const alertRule: CarePolicyRule = {
  ...base,
  levels: ['ORGANISATION', 'BRANCH', 'SERVICE_USER'],
  key: 'ALERT_ROUTING_NEWS2_EMERGENCY',
  kind: 'alertRoute',
  default: { tier: 'URGENT', carerAction: 'CALL_999', dialog: true },
  minTier: 'BELL',
  tierOptions: [
    { value: 'URGENT', label: 'Urgent alert' },
    { value: 'BELL', label: 'Bell' },
    { value: 'DIGEST', label: 'Daily digest' },
    { value: 'NONE', label: 'Not told' },
  ],
  carerActionOptions: [
    { value: 'NONE', label: 'Nothing' },
    { value: 'CALL_999', label: 'Call 999' },
  ],
}

describe('care policy summaries (RC14)', () => {
  it('describes an alert route with its labels', () => {
    expect(carePolicyValueSummary(alertRule, alertRule.default)).toBe(
      'Urgent alert · carer: Call 999 · office pop-up',
    )
    expect(
      carePolicyValueSummary(alertRule, {
        tier: 'BELL',
        carerAction: 'NONE',
        dialog: false,
      }),
    ).toBe('Bell')
  })

  it('describes numbers, off and the incident window', () => {
    const num: CarePolicyRule = {
      ...base,
      key: 'N',
      kind: 'number',
      default: 15,
      min: 5,
      max: 240,
      unit: 'minutes',
      allowOff: true,
    }
    expect(carePolicyValueSummary(num, 30)).toBe('30 minutes')
    expect(carePolicyValueSummary(num, null)).toBe('Off')
    const lb: CarePolicyRule = {
      ...base,
      key: 'INCIDENT_VISIT_LOOKBACK',
      kind: 'incidentLookback',
      default: { mode: 'TODAY', days: 7 },
      modeOptions: [{ value: 'TODAY', label: "Today's visits" }],
    }
    expect(carePolicyValueSummary(lb, { mode: 'TODAY', days: 7 })).toBe("Today's visits")
    expect(carePolicyValueSummary(lb, { mode: 'LAST_DAYS', days: 3 })).toBe(
      'Visits from the last 3 days',
    )
  })

  it('blocks tiers below the safety floor only', () => {
    expect(isTierBelowFloor(alertRule, 'DIGEST')).toBe(true)
    expect(isTierBelowFloor(alertRule, 'NONE')).toBe(true)
    expect(isTierBelowFloor(alertRule, 'BELL')).toBe(false)
    expect(isTierBelowFloor({ ...alertRule, minTier: 'NONE' }, 'NONE')).toBe(false)
  })
})

describe('distinctLocations (RC14 branch picker)', () => {
  it('lists each client location once, from branches and zones, sorted', () => {
    const zone = (
      locationId: string | null,
      branches: { locationId: string | null; name: string }[],
      name = 'Zone',
    ) =>
      ({
        name,
        locationId,
        locationName: null,
        branches: branches.map(b => ({ ...b, locationName: null })),
      }) as never
    expect(
      distinctLocations([
        zone(
          'z1',
          [
            { locationId: 'b1', name: 'Leeds' },
            { locationId: null, name: 'No location' },
          ],
          'North',
        ),
        zone(null, [
          { locationId: 'b1', name: 'Leeds again' },
          { locationId: 'b2', name: 'Bradford' },
        ]),
      ]),
    ).toEqual([
      { locationId: 'b2', name: 'Bradford' },
      { locationId: 'b1', name: 'Leeds' },
      { locationId: 'z1', name: 'North' },
    ])
  })
})

describe('choice rules (X18 leaving checks)', () => {
  it('shows the chosen option label', () => {
    const rule: CarePolicyRule = {
      ...base,
      key: 'LEAVING_CHECK_HOME_SECURE',
      kind: 'choice',
      default: 'REQUIRED_NO_WITH_NOTE',
      options: [
        { value: 'OFF', label: 'Off: not asked' },
        { value: 'REQUIRED_NO_WITH_NOTE', label: 'Required: Yes, or No with a note' },
      ],
    }
    expect(carePolicyValueSummary(rule, 'REQUIRED_NO_WITH_NOTE')).toBe(
      'Required: Yes, or No with a note',
    )
    expect(carePolicyValueSummary(rule, 'OFF')).toBe('Off: not asked')
  })
})

describe('reason lists (TK7)', () => {
  it('lists the reasons in use, not the retired ones', () => {
    const rule: CarePolicyRule = {
      kind: 'reasonList',
      key: 'TASK_OUTCOME_REASONS',
      group: 'CARE_RECORDS',
      label: 'Reasons a task was partial or declined',
      description: '',
      levels: ['ORGANISATION'],
      decision: 'D22',
      default: [],
      maxItems: 30,
    }
    expect(
      carePolicyValueSummary(rule, [
        { code: 'REFUSED', label: 'Refused by the person', needsNote: false, active: true },
        { code: 'OLD', label: 'Old reason', needsNote: false, active: false },
        { code: 'OTHER', label: 'Other', needsNote: true, active: true },
      ]),
    ).toBe('Refused by the person, Other')
    expect(carePolicyValueSummary(rule, [])).toBe('No reasons in use')
  })
})

describe('multiChoice summary (HR-2)', () => {
  const rule = {
    key: 'VACANCY_PUBLISH_REQUIRED',
    group: 'RECRUITMENT',
    label: 'Required before publishing a vacancy',
    description: '',
    levels: ['ORGANISATION'],
    decision: '',
    kind: 'multiChoice',
    default: [],
    options: [
      { value: 'DESCRIPTION', label: 'A description of the job' },
      { value: 'PAY', label: 'The pay' },
    ],
  } as const
  it('lists the ticked items in the list order, or None', () => {
    expect(carePolicyValueSummary(rule as never, ['PAY', 'DESCRIPTION'])).toBe('A description of the job, The pay')
    expect(carePolicyValueSummary(rule as never, [])).toBe('None')
  })
})
