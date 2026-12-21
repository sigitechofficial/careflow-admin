import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultAboutMe, hiddenAboutMeTabs } from '@/features/service-users/service-user-about-me'
import type { CareStartGate } from './care-start.types'

const mutate = vi.fn()
vi.mock('./useCareStart', () => ({ useRecordCareStartAnswer: () => ({ mutate, isPending: false }) }))
import { CareStartAnswers } from './CareStartAnswers'

const gate = (code: CareStartGate['code'], met = false): CareStartGate => ({
  code, label: code, mode: 'BLOCK', met, detail: met ? 'Recorded' : 'Not recorded', fix: null, override: null,
})

describe('care-start answers (SET-2)', () => {
  beforeEach(() => mutate.mockClear())

  it('records "takes no medicines" in one click, and is not asked when there is a list', () => {
    const view = render(<CareStartAnswers gates={[gate('MEDICINE_LIST')]} serviceUserId="p" />)
    fireEvent.click(screen.getByRole('button', { name: 'They take no medicines' }))
    expect(mutate.mock.calls[0][0]).toEqual({ topic: 'MEDICINES', answer: false })
    view.rerender(<CareStartAnswers gates={[gate('MEDICINE_LIST', true)]} serviceUserId="p" />)
    expect(screen.queryByTestId('care-start-answers')).toBeNull()
  })

  it('needs the details before a yes can be saved', () => {
    render(<CareStartAnswers gates={[gate('MHA_STATUS')]} serviceUserId="p" />)
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }))
    const save = screen.getByRole('button', { name: 'Save' })
    expect(save).toHaveProperty('disabled', true)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Section 17 leave' } })
    fireEvent.click(save)
    expect(mutate.mock.calls[0][0]).toEqual({ topic: 'MHA', answer: true, details: 'Section 17 leave' })
  })
})

describe('About Me sections (SET-2)', () => {
  const off = [{ key: 'interests', enabled: false }, { key: 'daily_routine', enabled: false }]
  it('hides a switched-off section, but never one that holds information', () => {
    expect([...hiddenAboutMeTabs(off, defaultAboutMe())]).toEqual(['interests', 'routine'])
    const about = { ...defaultAboutMe(), hobbiesAndInterests: 'Gardening' }
    expect([...hiddenAboutMeTabs(off, about)]).toEqual(['routine'])
    expect(hiddenAboutMeTabs(undefined, about).size).toBe(0)
  })
})
