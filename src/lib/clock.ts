/* Made By Aditya Singh */
/*
  Live clock text helpers. Pure, so the formats can be tested.
  Default is the 24-hour look; the 12-hour choice is saved in localStorage.
  Made By Aditya Singh
*/

import { classEndMinutes, minutesOf } from './timetable'
import type { TimetableClass } from './timetable'

export type ClockFormat = '24' | '12'

export const CLOCK_FORMAT_KEY = 'sip:clockFormat'

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Read the saved clock choice. Anything else falls back to 24 hour. */
export function loadClockFormat(): ClockFormat {
  try {
    return localStorage.getItem(CLOCK_FORMAT_KEY) === '12' ? '12' : '24'
  } catch {
    return '24'
  }
}

export function saveClockFormat(format: ClockFormat): void {
  try {
    localStorage.setItem(CLOCK_FORMAT_KEY, format)
  } catch {
    /* private mode: the choice lasts for this session only */
  }
}

/** HH:MM:SS in 24-hour local time. */
export function formatClock(date: Date, format: ClockFormat = '24'): string {
  if (format === '12') {
    const hour = date.getHours() % 12 || 12
    const suffix = date.getHours() < 12 ? 'am' : 'pm'
    return `${pad(hour)}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ${suffix}`
  }
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

/** Short clock without seconds: "09:05" or "09:05 am". */
export function formatClockShort(date: Date, format: ClockFormat = '24'): string {
  if (format === '12') {
    const hour = date.getHours() % 12 || 12
    const suffix = date.getHours() < 12 ? 'am' : 'pm'
    return `${pad(hour)}:${pad(date.getMinutes())} ${suffix}`
  }
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** Convert a stored HH:MM (always 24-hour in the timetable) to the display format. */
export function formatTimeOfDay(hhmm: string, format: ClockFormat = '24'): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!match) return hhmm
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (format !== '12' || minutes > 59 || hours > 23) return `${pad(hours)}:${pad(minutes)}`
  const hour12 = hours % 12 || 12
  const suffix = hours < 12 ? 'am' : 'pm'
  return `${pad(hour12)}:${pad(minutes)} ${suffix}`
}

/** "09:00 – 10:00" (24h) or "09:00 am – 10:00 am" (12h). */
export function formatTimeRange(start: string, end: string, format: ClockFormat = '24'): string {
  return `${formatTimeOfDay(start, format)} – ${formatTimeOfDay(end, format)}`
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
