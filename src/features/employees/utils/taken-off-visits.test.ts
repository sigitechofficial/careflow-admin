import { describe, expect, it } from 'vitest'
import { takenOffVisits } from './taken-off-visits'

describe('takenOffVisits', () => {
  it('names the visits that need cover', () => {
    const visits = Array.from({ length: 7 }, (_, i) => ({
      scheduledJobId: `j${i}`,
      jobName: `Call ${i + 1}`,
      start: '2027-01-04T09:00:00Z',
    }))
    const text = takenOffVisits({ jobsCancelled: 0, jobsUnallocated: 7, jobIds: [], visits })
    expect(text).toContain('Taken off 7 visits, which now need cover: Call 1 ')
    expect(text).toContain('and 2 more')
    expect(text).not.toContain('Call 6')
  })

  it('says nothing when no visit was affected', () => {
    expect(takenOffVisits(undefined)).toBeNull()
    expect(takenOffVisits({ jobsCancelled: 0, jobsUnallocated: 0, jobIds: [] })).toBeNull()
  })
})
