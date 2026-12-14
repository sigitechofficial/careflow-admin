import { describe, expect, it } from 'vitest'
import { EMPTY_REPORTER, reporterError, reporterPayload } from './incident-reporter'
import {
  buildIncidentsListSearch,
  EMPTY_INCIDENTS_LIST_URL_STATE,
  parseIncidentsListSearch,
} from './utils/incidents-list-url-state'

describe('reporterError', () => {
  it('asks for what each kind of reporter needs', () => {
    expect(reporterError(EMPTY_REPORTER)).toBe('Select the staff member who reported it')
    expect(reporterError({ ...EMPTY_REPORTER, type: 'SERVICE_USER' })).toBe('Select the service user who reported it')
    expect(reporterError({ ...EMPTY_REPORTER, type: 'FAMILY', name: ' ' })).toBe('Enter the name of the person who reported it')
    expect(reporterError({ ...EMPTY_REPORTER, type: 'PROFESSIONAL' })).toBe('Enter the name of the person who reported it')
    expect(reporterError({ ...EMPTY_REPORTER, type: 'PUBLIC' })).toBeNull()
    expect(reporterError({ ...EMPTY_REPORTER, type: 'ANONYMOUS' })).toBeNull()
  })
})

describe('reporterPayload', () => {
  const filled = {
    ...EMPTY_REPORTER,
    employeeId: 'e1',
    serviceUserId: 's1',
    name: ' Sarah Jones ',
    relationship: 'Daughter',
    organisation: 'Greenwich Surgery',
    contact: '07700 900123',
    channel: 'PHONE',
    wantsUpdate: true,
  }

  it('sends only the fields of the chosen type, so leftovers from another choice are dropped', () => {
    expect(reporterPayload({ ...filled, type: 'STAFF' })).toEqual({
      reporterType: 'STAFF',
      reportChannel: 'PHONE',
      reporterEmployeeId: 'e1',
    })
    expect(reporterPayload({ ...filled, type: 'FAMILY' })).toEqual({
      reporterType: 'FAMILY',
      reportChannel: 'PHONE',
      reporterName: 'Sarah Jones',
      reporterRelationship: 'Daughter',
      reporterContact: '07700 900123',
      reporterWantsUpdate: true,
    })
    expect(reporterPayload({ ...filled, type: 'PROFESSIONAL' })).toMatchObject({ reporterOrganisation: 'Greenwich Surgery' })
    expect(reporterPayload({ ...filled, type: 'ANONYMOUS' })).toEqual({ reporterType: 'ANONYMOUS', reportChannel: 'PHONE' })
  })

  it('does not promise an update to a member of the public with no way to reach them', () => {
    expect(reporterPayload({ ...filled, type: 'PUBLIC', contact: '' }).reporterWantsUpdate).toBe(false)
    expect(reporterPayload({ ...filled, type: 'PUBLIC' }).reporterWantsUpdate).toBe(true)
  })
})

describe('incidents list "who reported it" filter in the URL', () => {
  it('round-trips a reporter type and ignores unknown values', () => {
    const search = buildIncidentsListSearch({ ...EMPTY_INCIDENTS_LIST_URL_STATE, reporterType: 'FAMILY' })
    expect(search.rt).toBe('FAMILY')
    expect(parseIncidentsListSearch(search).reporterType).toBe('FAMILY')
    expect(parseIncidentsListSearch({ rt: 'NEIGHBOUR' }).reporterType).toBe('')
  })
})
