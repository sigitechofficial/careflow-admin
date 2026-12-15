/**
 * GEN-2 / H-1: one rule for counts and "all clear" messages on every page.
 *
 * A figure is known only once its first answer has arrived. Until then a page shows that it is
 * loading (never 0, "None missed" or "No jobs scheduled"); if the request failed it says so.
 * Reassurance is only shown for a real 0.
 *
 * - `loading`: waiting for the first answer.
 * - `error`: the request failed and there is nothing to show.
 * - `unavailable`: the request is switched off (e.g. no permission or nothing chosen yet).
 * - `ready`: there is an answer (a later refresh keeps showing it).
 */
export type FigureStatus = 'loading' | 'error' | 'unavailable' | 'ready'

/** The parts of a react-query result the rule needs. */
export type FigureQuery = {
  data?: unknown
  isError?: boolean
  fetchStatus?: 'fetching' | 'paused' | 'idle'
}

export function figureStatus(query: FigureQuery): FigureStatus {
  if (query.data !== undefined) return 'ready'
  if (query.isError) return 'error'
  if (query.fetchStatus === 'idle') return 'unavailable'
  return 'loading'
}

/** Status of a figure made from several requests: ready only when all of them are. */
export function combinedFigureStatus(...statuses: FigureStatus[]): FigureStatus {
  for (const s of ['error', 'loading', 'unavailable'] as const) if (statuses.includes(s)) return s
  return 'ready'
}

export const FIGURE_PLACEHOLDER: Record<Exclude<FigureStatus, 'ready'>, { value: string; detail: string }> = {
  loading: { value: '…', detail: 'Loading…' },
  error: { value: '–', detail: 'Could not load. Refresh to try again.' },
  unavailable: { value: '–', detail: 'Not available' },
}
