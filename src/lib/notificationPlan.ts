/* Pure helpers for the phone notification permission and reminder plan.
   Kept free of Capacitor and browser imports so the rules can be tested. */

import type { Assignment } from '../shared/types'

/** The same shape the browser Notification API uses, plus 'unsupported'. */
export type AppPermission = NotificationPermission | 'unsupported'

/** Turn a Capacitor LocalNotifications permission state into the browser shape. */
export function mapNativePermission(state: unknown): AppPermission {
  const display =
    typeof state === 'string'
      ? state
      : state && typeof state === 'object' && 'display' in state
        ? String((state as { display?: unknown }).display ?? '')
        : ''
  if (display === 'granted') return 'granted'
  if (display === 'denied') return 'denied'
  // 'prompt', 'prompt-with-rationale' and anything unknown still can ask.
  return 'default'
}

export type PermissionAction = 'already-granted' | 'blocked' | 'skip' | 'request'

/**
 * Decide what to do when the app or a toggle asks for notification permission.
 *  - granted: nothing to ask.
 *  - unsupported: nothing to ask.
 *  - denied on the phone: the system stops showing the dialog after a clear no,
 *    so the app must send the student to the phone settings instead.
 *  - asked once already in this session: never ask a second time.
 */
export function permissionRequestAction(input: {
  native: boolean
  current: AppPermission
  askedInSession: boolean
}): PermissionAction {
  if (input.current === 'granted') return 'already-granted'
  if (input.current === 'unsupported') return 'blocked'
  if (input.native && input.current === 'denied') return 'blocked'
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
    ? 'Allow notifications so alerts can reach your phone.'
    : 'Ask the browser once, then alerts work in the background.'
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
