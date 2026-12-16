/* Live clock text helpers. Pure, so the formats can be tested. */

import { classEndMinutes, minutesOf } from './timetable'
import type { TimetableClass } from './timetable'

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** HH:MM:SS in 24-hour local time. */
export function formatClock(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

/** DD-MM-YYYY in local time. */
export function formatDateDMY(date: Date): string {
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`
}

/**
 * Short countdown for one class against the ticking clock:
 * "12 min left" while it runs, "starts in 12 min" before it starts.
 */
export function classCountdown(item: TimetableClass, now: Date): string {
  const start = minutesOf(item.start)
  if (start === null) return ''
  const end = classEndMinutes(item)
  const seconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()
  const startSeconds = start * 60
  const endSeconds = (end ?? start + 60) * 60
  if (seconds >= startSeconds && seconds < endSeconds) {
    const left = Math.max(0, Math.ceil((endSeconds - seconds) / 60))
    return `${left} min left`
  }
  if (seconds < startSeconds) {
    const until = Math.ceil((startSeconds - seconds) / 60)
    return `starts in ${until} min`
  }
  return ''
}
