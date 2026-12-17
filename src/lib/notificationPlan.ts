/* Made By Aditya Singh */
/* Pure helpers for the phone notification permission and reminder plan.
   Kept free of Capacitor and browser imports so the rules can be tested. */

import type { Assignment } from '../shared/types'
import { filterClasses, minutesOf } from './timetable'
import type { TimetableClass } from './timetable'

/** The same shape the browser Notification API uses, plus 'unsupported'. */
export type AppPermission = NotificationPermission | 'unsupported'

/** Turn a Capacitor or native bridge permission state into the browser shape. */
export function mapNativePermission(state: unknown): AppPermission {
  const display =
    typeof state === 'string'
      ? state
      : state && typeof state === 'object' && 'display' in state
        ? String((state as { display?: unknown }).display ?? '')
        : ''
  if (display === 'granted') return 'granted'
  if (display === 'denied') return 'denied'
  // 'prompt', 'prompt-with-rationale', 'requested' and anything unknown can still ask.
  return 'default'
}

export type PermissionAction = 'already-granted' | 'blocked' | 'skip' | 'request'

/**
 * Decide what to do when the app or a toggle asks for notification permission.
 *  - granted: nothing to ask.
 *  - unsupported: nothing to ask.
 *  - denied on the phone: the system stops showing the dialog after a clear no,
 *    so the app must send the student to the phone settings instead.
 *  - manual: a tap on "Allow notifications" always asks (Android may still show
 *    the dialog after one no with a rationale), never a silent no-op.
 *  - asked once already in this session (auto prompt): never ask a second time.
 */
export function permissionRequestAction(input: {
  native: boolean
  current: AppPermission
  askedInSession: boolean
  manual?: boolean
}): PermissionAction {
  if (input.current === 'granted') return 'already-granted'
  if (input.current === 'unsupported') return 'blocked'
  if (input.native && input.current === 'denied') return 'blocked'
  if (input.manual) return 'request'
  if (input.askedInSession) return 'skip'
  return 'request'
}

/** Short honest line about the notification state. */
export function permissionMessage(permission: AppPermission, native: boolean): string {
  if (permission === 'granted') return native ? 'Phone notifications are on.' : 'Web notifications are allowed.'
  if (permission === 'denied') {
    return native
      ? 'Phone notifications are off for this app.'
      : 'Notifications are blocked for this site in your browser.'
  }
  if (permission === 'unsupported') {
    return native ? 'This phone cannot show system notifications.' : 'This browser does not support notifications.'
  }
  return native
    ? 'Allow notifications so class reminders and alerts can reach your phone.'
    : 'Ask the browser once, then alerts work in the background.'
}

/** Minutes before class start when the phone raises a class reminder. */
export const CLASS_REMINDER_LEAD_MINUTES = 15

/** One weekly phone reminder for a class. Feeds Capacitor's `on` schedule. */
export interface ClassReminder {
  id: number
  tag: string
  title: string
  body: string
  /** Android/Capacitor weekday: 1 = Sunday … 7 = Saturday. */
  weekday: number
  /** Local hour and minute when the reminder fires (class start minus lead). */
  hour: number
  minute: number
}

function clockText(hhmm: string): string {
  return hhmm
}

/**
 * Weekly class reminders: each class in the chosen batch gets a reminder
 * `leadMinutes` before it starts (15 min: 08:45 for a 09:00 class). The phone
 * keeps firing them every week through the OS, even when the app is closed.
 * Classes without a start time are skipped.
 */
export function planClassAlerts(
  classes: TimetableClass[],
  batch = '',
  leadMinutes = CLASS_REMINDER_LEAD_MINUTES,
): ClassReminder[] {
  const out: ClassReminder[] = []
  const seen = new Set<string>()
  for (const item of filterClasses(classes, batch)) {
    const start = minutesOf(item.start)
    if (start === null) continue
    const remindAt = start - leadMinutes
    if (remindAt < 0) continue
    const hour = Math.floor(remindAt / 60)
    const minute = remindAt % 60
    // Android/Capacitor weekday: Sunday = 1, Monday = 2 … Saturday = 7.
    // item.day is 0 = Monday … 6 = Sunday, so Monday maps to 2, not 1.
    const weekday = ((item.day + 1) % 7) + 1
    const tag = `class:${item.id}:${item.day}:${item.start}`
    if (seen.has(tag)) continue
    seen.add(tag)
    const end = minutesOf(item.end ?? '')
    const range = end !== null ? `${clockText(item.start)} – ${clockText(item.end)}` : clockText(item.start)
    const details = [range, item.room, item.teacher].filter(Boolean).join(' · ')
    out.push({
      id: notificationId(tag),
      tag,
      title: `Class in ${leadMinutes} min: ${item.subject}`,
      body: details,
      weekday,
      hour,
      minute,
    })
  }
  return out
}

/**
 * The JSON list the native Android alert bridge takes. Keeping it pure lets
 * the tests check the exact payload (e.g. Monday 09:00 → weekday 2, 08:45).
 */
export function classReminderJson(classes: TimetableClass[], batch = ''): string {
  const payload = planClassAlerts(classes, batch).map((item) => ({
    id: item.id,
    title: item.title,
    body: item.body,
    weekday: item.weekday,
    hour: item.hour,
    minute: item.minute,
  }))
  return JSON.stringify(payload)
}

export interface PhoneAlert {
  /** Stable int32 id, so re-syncing replaces a reminder instead of cloning it. */
  id: number
  tag: string
  title: string
  body: string
  /** Local milliseconds when the phone should show it. */
  at: number
  url: string
}

/** FNV-1a hash into a positive 31-bit number: Capacitor needs an int id. */
export function notificationId(key: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0) % 2_147_483_647 || 1
}

/** Hours before a deadline when the phone should raise a reminder. */
export const DEADLINE_THRESHOLDS = [24, 6, 1] as const

/**
 * Reminders to hand to the phone OS so they arrive even when the app is
 * closed. Only future thresholds are planned; submitted and graded work and
 * tasks without a due date are skipped.
 */
export function planDeadlineAlerts(assignments: Assignment[], now = Date.now()): PhoneAlert[] {
  const out: PhoneAlert[] = []
  for (const item of assignments) {
    if (!item.dueAt) continue
    if (item.status === 'submitted' || item.status === 'graded') continue
    const due = Date.parse(item.dueAt)
    if (Number.isNaN(due)) continue
    for (const hours of DEADLINE_THRESHOLDS) {
      const at = due - hours * 3_600_000
      // Alerts for thresholds that already passed are posted by the sync loop.
      if (at <= now + 60_000) continue
      const tag = `deadline:${item.id}:${hours}h`
      out.push({
        id: notificationId(tag),
        tag,
        title: `${hours}h left: ${item.name}`,
        body: `${item.courseName} · due ${new Date(due).toLocaleString([], {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })}`,
        at,
        url: item.url,
      })
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 60)
}
