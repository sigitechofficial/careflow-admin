import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type * as React from 'react'

const { search, pools } = vi.hoisted(() => ({
  search: { current: {} as { templateId?: string; libraryReference?: string } },
  pools: { current: [] as Array<{ templateId: string | null; libraryReference: string | null; copies: number; title: string }> },
}))

vi.mock('@tanstack/react-router', () => ({
  useSearch: () => search.current,
  Link: ({ children, to, search: s }: { children: React.ReactNode; to: string; search?: Record<string, string> }) => (
    <a href={`${to}?${new URLSearchParams(s ?? {})}`}>{children}</a>
  ),
}))
vi.mock('./survey-insight', async () => ({
  ...(await vi.importActual<typeof import('./survey-insight')>('./survey-insight')),
  usePoolOptions: () => ({ data: pools.current, isLoading: false, isError: false, isFetching: false, refetch: vi.fn() }),
  usePooledResults: (by: { templateId?: string }) =>
    by.templateId
      ? { data: { copies: [{}, {}], responsesInFigures: 9, note: 'Pooled note', units: [], questions: [] }, isLoading: false, isError: false, isFetching: false, refetch: vi.fn() }
      : { data: undefined, isLoading: false, isError: false, isFetching: false, refetch: vi.fn() },
}))
vi.mock('./SurveyInsightPanels', () => ({ InsightLinesTable: () => <div data-testid="lines" /> }))

import { SurveyPoolPage } from './SurveyInsightPages'

describe('All copies together (SUR-1)', () => {
  it('with no survey chosen, offers the surveys to pool instead of loading forever', () => {
    search.current = {}
    pools.current = [{ templateId: 't1', libraryReference: null, copies: 3, title: 'Abeeha family survey' }]
    render(<SurveyPoolPage />)
    expect(screen.getByTestId('pool-chooser')).toHaveTextContent('Choose a survey to pool')
    expect(screen.getByRole('link', { name: 'Abeeha family survey' })).toHaveAttribute('href', '/surveys/insight/pool?templateId=t1')
    expect(screen.queryByText(/Loading/)).toBeNull()
  })

  it('says so when no survey has been sent more than once', () => {
    search.current = {}
    pools.current = []
    render(<SurveyPoolPage />)
    expect(screen.getByTestId('pool-chooser')).toHaveTextContent('No survey has been sent more than once yet')
  })

  it('with a survey chosen, shows its pooled results under its name', () => {
    search.current = { templateId: 't1' }
    pools.current = [{ templateId: 't1', libraryReference: null, copies: 2, title: 'Abeeha family survey' }]
    render(<SurveyPoolPage />)
    expect(screen.getByTestId('pooled-results')).toHaveTextContent('2 copies')
    expect(screen.getByText('All copies of “Abeeha family survey” together')).toBeInTheDocument()
  })
})
