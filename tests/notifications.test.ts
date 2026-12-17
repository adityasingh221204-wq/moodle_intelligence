/* Made By Aditya Singh */
import { describe, expect, it } from 'vitest'

import {
  DEADLINE_THRESHOLDS,
  classReminderJson,
  mapNativePermission,
  notificationId,
  permissionMessage,
  permissionRequestAction,
  planClassAlerts,
  planDeadlineAlerts,
} from '../src/lib/notificationPlan'
import type { Assignment } from '../src/shared/types'
import type { TimetableClass } from '../src/lib/timetable'

const NOW = Date.parse('2026-12-15T08:00:00.000Z')
const HOUR = 3_600_000

function assignment(patch: Partial<Assignment> = {}): Assignment {
  return {
    id: 'a1',
    courseId: '12',
    courseName: 'Data Structures',
    name: 'Lab report 1',
    dueAt: new Date(NOW + 30 * HOUR).toISOString(),
    status: 'not-submitted',
    grade: null,
    url: 'https://lms.sitpune.edu.in/mod/assign/view.php?id=501',
    kind: 'assignment',
    ...patch,
  }
}

describe('phone notification permission mapping', () => {
  it('maps Capacitor permission states to the browser shape', () => {
    expect(mapNativePermission({ display: 'granted' })).toBe('granted')
    expect(mapNativePermission({ display: 'denied' })).toBe('denied')
    expect(mapNativePermission({ display: 'prompt' })).toBe('default')
    expect(mapNativePermission({ display: 'prompt-with-rationale' })).toBe('default')
    expect(mapNativePermission('granted')).toBe('granted')
    expect(mapNativePermission(null)).toBe('default')
    expect(mapNativePermission({ display: 'something-new' })).toBe('default')
  })

  it('asks on the first request, never twice automatically, and sends a phone no to settings', () => {
    expect(permissionRequestAction({ native: true, current: 'default', askedInSession: false })).toBe('request')
    expect(permissionRequestAction({ native: true, current: 'default', askedInSession: true })).toBe('skip')
    // A clear no on the phone is final for this session: Android stops showing the dialog.
    expect(permissionRequestAction({ native: true, current: 'denied', askedInSession: false })).toBe('blocked')
    expect(permissionRequestAction({ native: true, current: 'denied', askedInSession: true })).toBe('blocked')
    expect(permissionRequestAction({ native: true, current: 'granted', askedInSession: false })).toBe('already-granted')
    expect(permissionRequestAction({ native: true, current: 'unsupported', askedInSession: false })).toBe('blocked')

    // Browser: ask once per session when the permission is still undecided or blocked.
    expect(permissionRequestAction({ native: false, current: 'default', askedInSession: false })).toBe('request')
    expect(permissionRequestAction({ native: false, current: 'default', askedInSession: true })).toBe('skip')
    expect(permissionRequestAction({ native: false, current: 'denied', askedInSession: true })).toBe('skip')
    expect(permissionRequestAction({ native: false, current: 'granted', askedInSession: false })).toBe('already-granted')
  })

  it('always asks on a manual tap on Allow notifications while the state is still prompt', () => {
    // Regression: the button turned into a silent no-op after the session flag was set.
    expect(
      permissionRequestAction({ native: true, current: 'default', askedInSession: true, manual: true }),
    ).toBe('request')
    expect(
      permissionRequestAction({ native: false, current: 'default', askedInSession: true, manual: true }),
    ).toBe('request')
    // A manual tap still respects granted, unsupported and a clear phone no.
    expect(
      permissionRequestAction({ native: true, current: 'granted', askedInSession: true, manual: true }),
    ).toBe('already-granted')
    expect(
      permissionRequestAction({ native: true, current: 'denied', askedInSession: true, manual: true }),
    ).toBe('blocked')
    expect(
      permissionRequestAction({ native: true, current: 'unsupported', askedInSession: false, manual: true }),
    ).toBe('blocked')
  })

  it('prints an honest state line for the app and the browser', () => {
    expect(permissionMessage('denied', true)).toBe('Phone notifications are off for this app.')
    expect(permissionMessage('denied', false)).toMatch(/blocked/i)
    expect(permissionMessage('granted', true)).toBe('Phone notifications are on.')
    expect(permissionMessage('granted', false)).toMatch(/allowed/i)
    expect(permissionMessage('default', true)).toMatch(/allow notifications/i)
    expect(permissionMessage('unsupported', true)).toMatch(/cannot show/i)
  })
})

describe('phone class reminders', () => {
  const classes: TimetableClass[] = [
    // day 0 = Monday … 6 = Sunday. Android weekday 1 = Sunday, 2 = Monday.
    { id: 'c1', day: 0, start: '09:00', end: '10:00', period: '', subject: 'Data Structures', teacher: 'Prof. Rao', room: 'C-204', batch: 'A1', source: 'sheet' },
    { id: 'c2', day: 1, start: '14:30', end: '15:25', period: '', subject: 'DBMS', teacher: 'Dr. Iyer', room: 'Lab 2', batch: 'B', source: 'sheet' },
    { id: 'c3', day: 2, start: '', end: '', period: 'P4', subject: 'Library', teacher: '', room: '', batch: 'A1', source: 'sheet' },
    { id: 'c4', day: 3, start: '00:05', end: '01:00', period: '', subject: 'Midnight', teacher: '', room: '', batch: 'A1', source: 'sheet' },
    { id: 'c5', day: 6, start: '09:00', end: '10:00', period: '', subject: 'Sunday lab', teacher: '', room: '', batch: 'A1', source: 'sheet' },
  ]

  it('plans a reminder 15 minutes before each class of the chosen batch', () => {
    const plan = planClassAlerts(classes, 'A1')
    expect(plan).toHaveLength(2)
    expect(plan[0]).toMatchObject({
      weekday: 2, // Monday = 2 in Android's Sunday-first week
      hour: 8,
      minute: 45,
      title: 'Class in 15 min: Data Structures',
    })
    expect(plan[1]).toMatchObject({ weekday: 1, hour: 8, minute: 45, title: 'Class in 15 min: Sunday lab' })
    expect(plan[0].body).toContain('09:00')
    expect(plan[0].body).toContain('C-204')
    expect(plan[0].body).toContain('Prof. Rao')
    expect(plan[0].id).toBe(notificationId(plan[0].tag))
    // Batch B sees only its own Tuesday class at 14:15 (weekday 3).
    const b = planClassAlerts(classes, 'B')
    expect(b).toHaveLength(1)
    expect(b[0]).toMatchObject({ weekday: 3, hour: 14, minute: 15, title: 'Class in 15 min: DBMS' })
  })

  it('skips classes without a start time or whose lead time falls on the previous day', () => {
    expect(planClassAlerts(classes, 'A1').map((item) => item.title)).not.toContain('Class in 15 min: Library')
    expect(planClassAlerts(classes, 'A1').map((item) => item.title)).not.toContain('Class in 15 min: Midnight')
  })

  it('builds the JSON payload the Android alarm bridge reads (08:45 for a 09:00 class)', () => {
    const payload = JSON.parse(classReminderJson(classes, 'A1')) as Record<string, unknown>[]
    expect(payload).toHaveLength(2)
    expect(payload[0]).toMatchObject({
      id: notificationId('class:c1:0:09:00'),
      title: 'Class in 15 min: Data Structures',
      weekday: 2,
      hour: 8,
      minute: 45,
    })
    expect(String(payload[0].body)).toContain('C-204')
    expect(JSON.parse(classReminderJson(classes, 'NOPE'))).toEqual([])
  })
})

describe('phone deadline reminders', () => {
  it('plans 24h, 6h and 1h reminders for a future deadline', () => {
    const plan = planDeadlineAlerts([assignment()], NOW)
    expect(DEADLINE_THRESHOLDS).toEqual([24, 6, 1])
    expect(plan).toHaveLength(3)
    expect(plan.map((item) => item.title)).toEqual([
      '24h left: Lab report 1',
      '6h left: Lab report 1',
      '1h left: Lab report 1',
    ])
    expect(plan.map((item) => item.at - NOW)).toEqual([6 * HOUR, 24 * HOUR, 29 * HOUR])
    expect(plan[0].body).toContain('Data Structures')
    expect(plan[0].url).toBe('https://lms.sitpune.edu.in/mod/assign/view.php?id=501')
    const times = plan.map((item) => item.at)
    expect(times).toEqual([...times].sort((a, b) => a - b))
  })

  it('skips thresholds already in the past, finished work and tasks with no due date', () => {
    // Due in 3 hours: only the 1h reminder is still ahead.
    const soon = planDeadlineAlerts([assignment({ id: 'soon', dueAt: new Date(NOW + 3 * HOUR).toISOString() })], NOW)
    expect(soon.map((item) => item.title)).toEqual(['1h left: Lab report 1'])
    expect(soon[0].at).toBe(NOW + 2 * HOUR)

    // Due in 30 minutes: nothing left to schedule; the sync alert covers it.
    expect(planDeadlineAlerts([assignment({ id: 'now', dueAt: new Date(NOW + 0.5 * HOUR).toISOString() })], NOW)).toEqual([])

    expect(planDeadlineAlerts([assignment({ id: 'done', status: 'submitted' })], NOW)).toEqual([])
    expect(planDeadlineAlerts([assignment({ id: 'graded', status: 'graded' })], NOW)).toEqual([])
    expect(planDeadlineAlerts([assignment({ id: 'nodue', dueAt: null })], NOW)).toEqual([])
  })

  it('gives every reminder a stable, distinct phone notification id', () => {
    const plan = planDeadlineAlerts([assignment()], NOW)
    const ids = plan.map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) {
      expect(Number.isInteger(id)).toBe(true)
      expect(id).toBeGreaterThan(0)
      expect(id).toBeLessThanOrEqual(2_147_483_647)
    }
    // Running the plan again produces the same ids, so a re-sync replaces instead of duplicates.
    expect(planDeadlineAlerts([assignment()], NOW).map((item) => item.id)).toEqual(ids)
    expect(notificationId('deadline:a1:24h')).toBe(ids[0])
    expect(notificationId('a')).not.toBe(notificationId('b'))
  })
})
