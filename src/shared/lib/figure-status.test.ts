import { describe, expect, it } from 'vitest'
import { combinedFigureStatus, figureStatus } from './figure-status'

/** GEN-2 / H-1: counts and "all clear" messages wait for the first answer. */
describe('figureStatus', () => {
  it('is loading until the first answer arrives', () => {
    expect(figureStatus({ data: undefined, isError: false, fetchStatus: 'fetching' })).toBe('loading')
    expect(figureStatus({ data: undefined, isError: false, fetchStatus: 'paused' })).toBe('loading')
  })

  it('is ready with an answer, even a real 0 or an empty list, and while refreshing', () => {
    expect(figureStatus({ data: 0, fetchStatus: 'idle' })).toBe('ready')
    expect(figureStatus({ data: [], fetchStatus: 'idle' })).toBe('ready')
    expect(figureStatus({ data: { total: 3 }, fetchStatus: 'fetching' })).toBe('ready')
  })

  it('says when the request failed or is switched off', () => {
    expect(figureStatus({ data: undefined, isError: true, fetchStatus: 'idle' })).toBe('error')
    expect(figureStatus({ data: undefined, isError: false, fetchStatus: 'idle' })).toBe('unavailable')
  })

  it('combines several requests: ready only when all are', () => {
    expect(combinedFigureStatus('ready', 'ready')).toBe('ready')
    expect(combinedFigureStatus('ready', 'loading')).toBe('loading')
    expect(combinedFigureStatus('loading', 'error')).toBe('error')
    expect(combinedFigureStatus('unavailable', 'ready')).toBe('unavailable')
  })
})
