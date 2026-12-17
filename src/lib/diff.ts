/* Made By Aditya Singh */
/* Snapshot diffing, the 48-hour urgency queue and the .ics builder. */

import type { Announcement, Assignment, AttendanceSession, MoodleSnapshot, Resource } from '../shared/types'

export type ChangeKind = 'announcement' | 'assignment' | 'resource' | 'attendance' | 'grade'

export interface Change {
  id: string
  kind: ChangeKind
  title: string
  body: string
  url: string
  courseName: string
  at: string
}

const STORAGE_KEY = 'sip:notifications:v1'

export interface NotificationItem extends Change {
  read: boolean
  seenAt: string
}

export interface Prefs {
  /** Master switch: realtime alerts on this device. */
  live: boolean
  announcements: boolean
  assignments: boolean
  resources: boolean
  attendance: boolean
  quietHours: { enabled: boolean; start: number; end: number }
}

export const defaultPrefs: Prefs = {
  live: true,
  announcements: true,
  assignments: true,
  resources: true,
  attendance: true,
  quietHours: { enabled: false, start: 22, end: 7 },
}

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem('sip:prefs:v1')
    if (!raw) return defaultPrefs
    return { ...defaultPrefs, ...(JSON.parse(raw) as Partial<Prefs>) }
  } catch {
    return defaultPrefs
  }
}

export function savePrefs(prefs: Prefs): void {
  try {
    localStorage.setItem('sip:prefs:v1', JSON.stringify(prefs))
  } catch {
    /* private mode: preferences last for the session only */
  }
}

function mirrored(): NotificationItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? (parsed as NotificationItem[]) : []
  } catch {
    return []
  }
}

/** Keep the browser's copy of the drawer, so it still opens without a network. */
export function rememberNotifications(items: NotificationItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 120)))
  } catch {
    /* private mode: the mirror lasts for the session only */
  }
}

/** Sign-out clears the browser copy. The rows stay in Postgres. */
export function forgetNotifications(): void {
  rememberNotifications([])
}

/**
 * The notification centre is stored in Postgres by the Worker (table: alerts).
 * The local mirror is the fallback, so an offline tab still shows what it had.
 */
export async function loadNotifications(): Promise<NotificationItem[]> {
  try {
    const response = await fetch('/api/alerts', {
      credentials: 'same-origin',
      headers: { accept: 'application/json' },
    })
    if (!response.ok) return mirrored()
    const body = (await response.json()) as { items?: unknown }
    if (!Array.isArray(body.items)) return mirrored()
    const items = body.items as NotificationItem[]
    rememberNotifications(items)
    return items
  } catch {
    return mirrored()
  }
}

/** Store the alerts a sync just raised. The Worker inserts the new ids only. */
export async function createNotifications(items: NotificationItem[]): Promise<void> {
  if (items.length === 0) return
  try {
    await fetch('/api/alerts', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ items: items.slice(0, 120) }),
    })
  } catch {
    /* the mirror keeps the row; the next sync has nothing to re-insert */
  }
}

/** Mark one alert, or every alert, as read. */
export async function markNotificationsRead(ids: string[] | 'all'): Promise<void> {
  try {
    await fetch('/api/alerts/read', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(ids === 'all' ? { all: true } : { ids }),
    })
  } catch {
    /* read state stays local until the next load */
  }
}

function inQuietHours(prefs: Prefs, now = new Date()): boolean {
  if (!prefs.quietHours.enabled) return false
  const hour = now.getHours()
  const { start, end } = prefs.quietHours
  return start <= end ? hour >= start && hour < end : hour >= start || hour < end
}

/** True when a change category is allowed to make noise right now. */
export function allows(kind: ChangeKind, prefs: Prefs): boolean {
  if (!prefs.live) return false
  if (inQuietHours(prefs)) return false
  if (kind === 'announcement') return prefs.announcements
  if (kind === 'assignment' || kind === 'grade') return prefs.assignments
  if (kind === 'resource') return prefs.resources
  return prefs.attendance
}

/**
 * Compare the previous snapshot with the new one. A first sync (no previous
 * snapshot) produces only the 48-hour urgency queue: we do not shout about
 * every file that was already there before the student installed the app.
 */
export function diffSnapshots(previous: MoodleSnapshot | null, next: MoodleSnapshot): Change[] {
  const changes: Change[] = []
  const now = new Date().toISOString()

  if (!previous) {
    for (const level of urgencyQueue(next.assignments)) {
      changes.push({
        id: `urgent:${level.assignment.id}:${level.bucket}`,
        kind: 'assignment',
        title: `${level.bucket}h window: ${level.assignment.name}`,
        body: `Due in about ${Math.max(0, Math.round(level.hoursLeft))} hours — ${level.assignment.courseName}`,
        url: level.assignment.url,
        courseName: level.assignment.courseName,
        at: now,
      })
    }
    return changes
  }

  const oldAnnouncements = new Set(previous.announcements.map((item) => item.id))
  const oldResources = new Set(previous.resources.map((item) => item.id))
  const oldAssignments = new Map(previous.assignments.map((item) => [item.id, item]))
  const oldSessions = new Map<string, AttendanceSession>(
    previous.attendance.flatMap((course) =>
      course.sessions.map((session): [string, AttendanceSession] => [`${course.courseId}:${session.id}`, session]),
    ),
  )

  for (const item of next.announcements) {
    if (!oldAnnouncements.has(item.id)) changes.push(announcementChange(item))
  }
  for (const item of next.resources) {
    if (!oldResources.has(item.id)) changes.push(resourceChange(item))
  }
  for (const item of next.assignments) {
    const before = oldAssignments.get(item.id)
    if (!before) {
      changes.push({
        id: `assignment:new:${item.id}`,
        kind: 'assignment',
        title: `New ${item.kind}: ${item.name}`,
        body: item.dueAt ? `Due ${new Date(item.dueAt).toLocaleString()}` : 'No due date shown yet',
        url: item.url,
        courseName: item.courseName,
        at: now,
      })
      continue
    }
    if (before.status !== item.status) {
      const graded = item.status === 'graded'
      changes.push({
        id: `assignment:status:${item.id}:${item.status}`,
        kind: graded ? 'grade' : 'assignment',
        title: graded ? `Graded: ${item.name}` : `Submission updated: ${item.name}`,
        body: `${item.courseName}${item.grade ? ` · score ${item.grade}` : ''}`,
        url: item.url,
        courseName: item.courseName,
        at: now,
      })
    }
    if (before.dueAt !== item.dueAt && item.dueAt) {
      changes.push({
        id: `assignment:due:${item.id}:${item.dueAt}`,
        kind: 'assignment',
        title: `Deadline moved: ${item.name}`,
        body: `Now due ${new Date(item.dueAt).toLocaleString()}`,
        url: item.url,
        courseName: item.courseName,
        at: now,
      })
    }
  }
  for (const course of next.attendance) {
    for (const session of course.sessions) {
      const key = `${course.courseId}:${session.id}`
      const before = oldSessions.get(key)
      if (!before) {
        changes.push({
          id: `attendance:new:${key}`,
          kind: 'attendance',
          title: `Session marked: ${course.courseName}`,
          body: `${session.status.toUpperCase()} · ${new Date(session.date).toLocaleDateString()}${session.description ? ` · ${session.description}` : ''}`,
          url: course.sourceUrl ?? '',
          courseName: course.courseName,
          at: now,
        })
      } else if (before.status !== session.status) {
        changes.push({
          id: `attendance:change:${key}:${session.status}`,
          kind: 'attendance',
          title: `Attendance changed: ${course.courseName}`,
          body: `${before.status} → ${session.status} on ${new Date(session.date).toLocaleDateString()}`,
          url: course.sourceUrl ?? '',
          courseName: course.courseName,
          at: now,
        })
      }
    }
  }
  return changes
}

function announcementChange(item: Announcement): Change {
  return {
    id: `announcement:${item.id}`,
    kind: 'announcement',
    title: item.title,
    body: `${item.courseName}${item.author ? ` · ${item.author}` : ''}${item.excerpt ? ` — ${item.excerpt.slice(0, 140)}` : ''}`,
    url: item.url,
    courseName: item.courseName,
    at: new Date().toISOString(),
  }
}

function resourceChange(item: Resource): Change {
  return {
    id: `resource:${item.id}`,
    kind: 'resource',
    title: `New ${item.kind}: ${item.name}`,
    body: item.courseName,
    url: item.url,
    courseName: item.courseName,
    at: new Date().toISOString(),
  }
}

export interface UrgentItem {
  assignment: Assignment
  hoursLeft: number
  /** The highest escalation step that applies right now. */
  bucket: 48 | 24 | 6 | 1
}

export function urgencyQueue(assignments: Assignment[], now = Date.now()): UrgentItem[] {
  const items: UrgentItem[] = []
  for (const assignment of assignments) {
    if (!assignment.dueAt) continue
    if (assignment.status === 'submitted' || assignment.status === 'graded') continue
    const diffHours = (Date.parse(assignment.dueAt) - now) / 3_600_000
    if (!(diffHours > 0 && diffHours <= 48)) continue
    const bucket: UrgentItem['bucket'] = diffHours <= 1 ? 1 : diffHours <= 6 ? 6 : diffHours <= 24 ? 24 : 48
    items.push({ assignment, hoursLeft: diffHours, bucket })
  }
  return items.sort((a, b) => a.hoursLeft - b.hoursLeft)
}

function escapeIcs(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

function stamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

import { DEFAULT_CLASS_MINUTES, dayOfWeek, filterClasses, minutesOf, sortClasses } from './timetable'
import type { TimetableClass } from './timetable'

/** A real .ics built from the live snapshot: deadlines, notices and weekly timetable classes. */
export function buildIcs(
  snapshot: MoodleSnapshot,
  options: { timetable?: TimetableClass[]; batch?: string; now?: Date } = {},
): string {
  const now = options.now ?? new Date()
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SIT Zine//Moodle Suite//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:SIT Zine — Moodle',
    'X-WR-TIMEZONE:Asia/Kolkata',
  ]
  for (const assignment of snapshot.assignments) {
    if (!assignment.dueAt) continue
    const start = new Date(assignment.dueAt)
    const end = new Date(start.getTime() + 30 * 60 * 1000)
    lines.push(
      'BEGIN:VEVENT',
      `UID:${escapeIcs(assignment.id)}@sit-intelligence`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(end)}`,
      `SUMMARY:${escapeIcs(`${assignment.kind === 'quiz' ? 'Quiz' : 'Due'}: ${assignment.name}`)}`,
      `DESCRIPTION:${escapeIcs(`${assignment.courseName} — status: ${assignment.status}`)}`,
      `URL:${escapeIcs(assignment.url)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT6H',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcs(assignment.name)}`,
      'END:VALARM',
      'END:VEVENT',
    )
  }
  // Weekly timetable classes from the uploaded sheet. Each class repeats every
  // week on its day; a class without a time is added as an all-day event.
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const todayIndex = dayOfWeek(today)
  const classLines: string[] = []
  for (const item of sortClasses(filterClasses(options.timetable ?? [], options.batch ?? ''))) {
    let offset = (item.day - todayIndex + 7) % 7
    const startMinutes = minutesOf(item.start)
    if (offset === 0 && startMinutes !== null && startMinutes <= now.getHours() * 60 + now.getMinutes()) offset = 7
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset)
    const details = [
      item.teacher ? `Teacher: ${item.teacher}` : '',
      item.room ? `Room: ${item.room}` : '',
      item.batch ? `Batch: ${item.batch}` : '',
      'From the uploaded timetable',
    ]
      .filter(Boolean)
      .join(' — ')
    classLines.push('BEGIN:VEVENT', `UID:timetable-${escapeIcs(item.id)}@sit-intelligence`, `DTSTAMP:${stamp(new Date())}`)
    if (startMinutes !== null) {
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, startMinutes)
      const endMinutes = minutesOf(item.end) ?? startMinutes + DEFAULT_CLASS_MINUTES
      const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, endMinutes)
      classLines.push(`DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`)
    } else {
      const dateStamp = `${day.getFullYear()}${String(day.getMonth() + 1).padStart(2, '0')}${String(day.getDate()).padStart(2, '0')}`
      const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)
      const nextStamp = `${next.getFullYear()}${String(next.getMonth() + 1).padStart(2, '0')}${String(next.getDate()).padStart(2, '0')}`
      classLines.push(`DTSTART;VALUE=DATE:${dateStamp}`, `DTEND;VALUE=DATE:${nextStamp}`)
    }
    classLines.push(
      'RRULE:FREQ=WEEKLY;COUNT=40',
      `SUMMARY:${escapeIcs(item.subject)}`,
      `DESCRIPTION:${escapeIcs(details)}`,
    )
    if (item.room) classLines.push(`LOCATION:${escapeIcs(item.room)}`)
    classLines.push('END:VEVENT')
  }
  lines.push(...classLines)
  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}

export function downloadIcs(
  snapshot: MoodleSnapshot,
  options?: { timetable?: TimetableClass[]; batch?: string },
): void {
  const blob = new Blob([buildIcs(snapshot, options)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'sit-moodle.ics'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

/** Parse a date out of free announcement text ("18th Oct at 10:00 AM"). */
export function extractDate(text: string, reference = new Date()): { date: Date; phrase: string } | null {
  const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
  const pattern =
    /(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+(\d{4}))?(?:[^.\n]{0,24}?(\d{1,2})(?::(\d{2}))?\s*(am|pm))?/i
  const hit = pattern.exec(text)
  if (!hit) {
    const relative = /(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)/i.exec(text)
    if (!relative) return null
    const date = new Date(reference)
    const word = relative[1].toLowerCase()
    if (word === 'today') date.setDate(date.getDate() + 0)
    else if (word === 'tomorrow') date.setDate(date.getDate() + 1)
    else {
      const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
      const target = days.indexOf(word)
      const delta = (target - date.getDay() + 7) % 7 || 7
      date.setDate(date.getDate() + delta)
    }
    date.setHours(9, 0, 0, 0)
    return { date, phrase: relative[0] }
  }
  const day = Number(hit[1])
  const month = months.indexOf(hit[2].toLowerCase())
  let year = hit[3] ? Number(hit[3]) : reference.getFullYear()
  const date = new Date(year, month, day)
  if (!hit[3] && date.getTime() < reference.getTime() - 30 * 24 * 3600 * 1000) {
    year += 1
    date.setFullYear(year)
  }
  if (hit[4]) {
    let hour = Number(hit[4])
    const minute = hit[5] ? Number(hit[5]) : 0
    const meridiem = hit[6]?.toLowerCase()
    if (meridiem === 'pm' && hour < 12) hour += 12
    if (meridiem === 'am' && hour === 12) hour = 0
    date.setHours(hour, minute, 0, 0)
  } else {
    date.setHours(9, 0, 0, 0)
  }
  if (Number.isNaN(date.getTime())) return null
  return { date, phrase: hit[0].trim() }
}
