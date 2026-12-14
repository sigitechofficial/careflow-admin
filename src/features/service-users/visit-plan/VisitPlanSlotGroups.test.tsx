import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { VisitPlanSlotGroups } from '@/features/service-users/visit-plan/VisitPlanSlotGroups'
import type { VisitPlanSlot } from '@/features/service-users/visit-plan/types'

const rounds = [
  { code: 'MORNING', name: 'Morning', time: '08:00', windowStart: '07:00', windowEnd: '10:00', sortOrder: 1 },
  { code: 'MIDDAY', name: 'Midday', time: '12:00', windowStart: '11:00', windowEnd: '14:00', sortOrder: 2 },
] as never[]

function slot(partial: Partial<VisitPlanSlot>): VisitPlanSlot {
  return {
    slotCode: 'MORNING',
    label: 'Morning',
    daysOfWeek: [1, 2, 3, 4, 5],
    plannedStartTime: '08:00',
    plannedEndTime: '08:30',
    requiredCarers: 1,
    isEnabled: true,
    medicationRoundCode: 'MORNING',
    notes: '',
    sortOrder: 0,
    scheduleFrequency: 'WEEKLY',
    repeatEvery: 1,
    repeatUnit: 'WEEKS',
    timeCritical: false,
    timeToleranceMinutes: 30,
    durationMinutes: 30,
    notesRequired: false,
    photoAllowed: false,
    shareOutcomeWithFamily: false,
    analysisArea: null,
    monthlyDayMode: 'BY_DATE',
    monthlyDaysOfMonth: [],
    monthlyPatternOrdinal: 'FIRST',
    monthlyPatternWeekday: 1,
    linkedCarePlanFormIds: [],
    assignedEmployeeIds: [],
    slotKind: 'STANDARD',
    nightDuty: 'NONE',
    slotEffectiveFrom: null,
    slotEffectiveTo: null,
    oneOffDate: null,
    allowBackfillDays: 0,
    carerAssignments: [],
    exceptions: [],
    ...partial,
  } as VisitPlanSlot
}

function renderGroups(slots: VisitPlanSlot[]) {
  return render(
    <VisitPlanSlotGroups
      rounds={rounds}
      slots={slots}
      employeeNameById={new Map()}
      dateChangeCountBySlotId={new Map()}
      selectedSlotCode=""
      onSelect={vi.fn()}
      onAddVisit={vi.fn()}
      onEditVisit={vi.fn()}
      onRemoveVisit={vi.fn()}
      onOpenDateChanges={vi.fn()}
    />,
  )
}

describe('VisitPlanSlotGroups (A2)', () => {
  it('shows a quote visit in its time slot with its own name', () => {
    renderGroups([slot({ slotCode: 'MORNING', visitName: 'Morning call' })])
    expect(screen.getByTestId('visit-plan-slot-MORNING')).toHaveTextContent('Morning call')
    expect(screen.getByTestId('visit-plan-slot-MORNING')).toHaveTextContent('1 visit planned')
  })

  it('never hides a visit that belongs to no time slot: it goes under "Other visits"', () => {
    renderGroups([slot({ slotCode: 'Q1', medicationRoundCode: null, plannedStartTime: '10:30' })])
    expect(screen.getByText('Other visits')).toBeInTheDocument()
    expect(screen.getByTestId('visit-plan-visit-Q1')).toBeInTheDocument()
  })

  it('has no "Other visits" group when every visit has a time slot', () => {
    renderGroups([slot({})])
    expect(screen.queryByText('Other visits')).toBeNull()
  })
})
