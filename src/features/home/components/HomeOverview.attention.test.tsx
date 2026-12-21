import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type * as React from 'react'

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router')
  return {
    ...actual,
    Link: ({ children, to, params, ...rest }: { children: React.ReactNode; to: string; params?: Record<string, string>; [k: string]: unknown }) => (
      <a href={`${to}${params ? JSON.stringify(params) : ''}`} {...rest}>
        {children}
      </a>
    ),
  }
})

const ok = <T,>(data: T) => ({ data, isLoading: false })

vi.mock('@/features/safeguarding/hooks/useSafeguarding', () => ({
  useSafeguardingSummary: () => ok({ open: 6, noLead: 2, laPending: 1, cqcPending: 1, reviewsOverdue: 3 }),
  useMissedVisitsForReview: () =>
    ok([{ scheduledJobId: 'j1', serviceUserName: 'Ann Smith', visitName: 'Morning call', scheduledStart: '2026-12-08T08:00:00Z' }]),
}))
vi.mock('@/features/complaints/hooks/useComplaints', () => ({
  useFeedbackSummary: () => ok({ openComplaints: 4, overdueComplaints: 2 }),
}))
vi.mock('@/features/cqc-notifications/hooks', () => ({
  useCqcNotificationSummary: () => ok({ drafts: 1, ready: 2, dueSoon: 3, overdue: 1, submittedThisMonth: 0 }),
}))
vi.mock('@/features/supervision/hooks', () => ({
  useSupervisionOverview: () =>
    ok({ activeStaff: 10, dueSoonDays: 14, supervision: { overdue: 2, dueSoon: 1, noRecord: 3 }, otherReviews: { overdue: 0, dueSoon: 2 }, supervisedLast3Months: 5, awaitingSignOff: 0 }),
}))
vi.mock('@/features/cqc-mock-inspection/hooks', () => ({
  useMockActionsSummary: () => ok({ open: 5, overdue: 2, dueSoon: 1, noDueDate: 2 }),
}))
vi.mock('@/features/incidents/hooks/useIncidents', () => ({
  useIncidentStats: () => ok(undefined),
  useOpenCarerSuspensions: () =>
    ok(
      new Map([
        ['e1', { employeeId: 'e1', status: 'ACTIVE', suspendFrom: '2026-11-01', suspendTo: '2026-12-01', reviewDue: true, incidentReference: 'INC-7' }],
        ['e2', { employeeId: 'e2', status: 'ACTIVE', suspendFrom: '2026-12-01', suspendTo: '2026-12-30', reviewDue: false, incidentReference: 'INC-8' }],
      ]),
    ),
}))
vi.mock('@/features/service-users/onboarding/useOnboarding', () => ({
  useOnboardingQueue: () =>
    ok({
      rows: [
        { serviceUserId: 's1', name: 'Bob Jones', stageLabel: 'Funding', daysInStage: 12 },
        { serviceUserId: 's2', name: 'Cara Lee', stageLabel: 'Care plan', daysInStage: 2 },
      ],
      byStage: {},
    }),
}))
vi.mock('@/features/ecm/hooks/useEcm', () => ({
  useEcmLiveDashboard: () =>
    ok({
      summary: { total: 4, completed: 1, missingCheckIn: 0, missingCheckout: 0 },
      openFromEarlierDays: {
        total: 1,
        visits: [{ scheduledJobId: 'open', serviceUserName: 'Samuel Abeeha', jobName: 'Morning', actualCheckInAt: '2026-12-14T07:41:00Z' }],
      },
    }),
  useEcmExceptions: () =>
    ok([
      { id: 'x1', kind: 'WELFARE_ON_ARRIVAL', serviceUserName: 'Dan Fox', jobName: 'Lunch call', createdAt: '2026-12-09T12:00:00Z', overdue: false },
      { id: 'x2', kind: 'CARER_SOS', serviceUserName: 'Eve Hart', jobName: 'Tea call', createdAt: '2026-12-09T16:00:00Z', overdue: false },
    ]),
}))

import {
  CarerSuspensionReviewRow,
  ComplaintsOverdueRow,
  CqcNotificationDecisionRow,
  CqcNotificationDueRow,
  OpenEarlierVisitsRow,
  MockActionRow,
  OnboardingStuckRow,
  SafeguardingDecisionRows,
  SafeguardingReviewRow,
  SupervisionRows,
  WelfareOnArrivalRow,
} from './HomeOverview'

const rowValue = (testId: string) => within(screen.getByTestId(testId)).getAllByText(/^\d+$/)[0].textContent

describe('Home: things a manager would otherwise have to look for', () => {
  it('shows safeguarding cases with no lead, referrals not sent and missed visits to decide', () => {
    render(<ul><SafeguardingDecisionRows locationId={null} /><SafeguardingReviewRow locationId={null} /></ul>)
    expect(rowValue('home-safeguarding-no-lead')).toBe('2')
    expect(rowValue('home-safeguarding-referrals')).toBe('2')
    expect(screen.getByText('1 local authority · 1 CQC referral not made yet')).toBeTruthy()
    expect(rowValue('home-safeguarding-missed-visits')).toBe('1')
    expect(rowValue('home-safeguarding-reviews')).toBe('3')
    fireEvent.click(within(screen.getByTestId('home-safeguarding-missed-visits')).getByText('Who'))
    expect(screen.getByText('Ann Smith')).toBeTruthy()
  })

  it('shows overdue complaints and CQC notifications overdue and due soon', () => {
    render(<ul><ComplaintsOverdueRow /><CqcNotificationDecisionRow /><CqcNotificationDueRow /></ul>)
    expect(rowValue('home-complaints-overdue')).toBe('2')
    expect(rowValue('home-cqc-notifications-overdue')).toBe('1')
    expect(rowValue('home-cqc-notifications-due')).toBe('3')
  })

  it('shows visits never clocked out of on an earlier day, and who they are for', () => {
    render(<ul><OpenEarlierVisitsRow locationId={null} /></ul>)
    expect(rowValue('home-open-earlier-visits')).toBe('1')
    fireEvent.click(within(screen.getByTestId('home-open-earlier-visits')).getByText('Who'))
    expect(screen.getByText('Samuel Abeeha')).toBeTruthy()
  })

  it('counts only welfare-on-arrival alerts, not SOS', () => {
    render(<ul><WelfareOnArrivalRow locationId={null} /></ul>)
    expect(rowValue('home-welfare-on-arrival')).toBe('1')
  })

  it('counts only carer suspensions past their end date', () => {
    render(<ul><CarerSuspensionReviewRow /></ul>)
    expect(rowValue('home-carer-suspensions')).toBe('1')
    fireEvent.click(within(screen.getByTestId('home-carer-suspensions')).getByText('Who'))
    expect(screen.getByText('Incident INC-7')).toBeTruthy()
    expect(screen.queryByText('Incident INC-8')).toBeNull()
  })

  it('adds overdue and due-soon supervisions, reviews and mock inspection actions', () => {
    render(<ul><SupervisionRows locationId={null} /><MockActionRow locationId={null} /></ul>)
    expect(rowValue('home-supervision')).toBe('3')
    expect(screen.getByText('2 already overdue · 3 staff never supervised')).toBeTruthy()
    expect(rowValue('home-other-reviews')).toBe('2')
    expect(rowValue('home-mock-actions')).toBe('3')
    expect(screen.getByText('2 already overdue · 2 with no due date')).toBeTruthy()
  })

  it('counts people stuck at one onboarding stage for a week or more', () => {
    render(<ul><OnboardingStuckRow locationId={null} /></ul>)
    expect(rowValue('home-onboarding-stuck')).toBe('1')
    fireEvent.click(within(screen.getByTestId('home-onboarding-stuck')).getByText('Who'))
    expect(screen.getByText('Bob Jones')).toBeTruthy()
    expect(screen.queryByText('Cara Lee')).toBeNull()
  })
})
