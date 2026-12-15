import { describe, expect, it } from 'vitest'

import {
  DEADLINE_THRESHOLDS,
  mapNativePermission,
  notificationId,
  permissionMessage,
  permissionRequestAction,
  planDeadlineAlerts,
} from '../src/lib/notificationPlan'
import type { Assignment } from '../src/shared/types'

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

  it('asks on the first request, never twice in one session, and sends a phone no to settings', () => {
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

  it('prints an honest state line for the app and the browser', () => {
    expect(permissionMessage('denied', true)).toBe('Phone notifications are off for this app.')
    expect(permissionMessage('denied', false)).toMatch(/blocked/i)
    expect(permissionMessage('granted', true)).toBe('Phone notifications are on.')
    expect(permissionMessage('granted', false)).toMatch(/allowed/i)
    expect(permissionMessage('default', true)).toMatch(/allow notifications/i)
    expect(permissionMessage('unsupported', true)).toMatch(/cannot show/i)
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
