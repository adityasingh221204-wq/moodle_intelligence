/* Made By Aditya Singh */
/* Calendar model built from the live snapshot plus the subscribed iCal feed,
   and Google Calendar links. No event is invented: an item only appears when
   Moodle or the calendar prints a date. */

import type { CalendarEventDto } from './api'
import type { MoodleCalendarEvent, MoodleSnapshot } from '../shared/types'
import { localEventInstant } from './localEvents'
import type { LocalEvent } from './localEvents'
import { timetableInstances } from './timetable'
import type { TimetableClass } from './timetable'

export type EventKind = 'deadline' | 'quiz' | 'notice' | 'class' | 'exam' | 'personal' | 'timetable' | 'event'

/** Own dot colour for weekly timetable classes. */
export const TIMETABLE_COLOUR = '#0EA5A4'

export interface CalendarEvent {
  id: string
  /** ISO timestamp. */
  at: string
  end?: string | null
  title: string
  course: string
  kind: EventKind
  url: string
  /** Deadline items only. */
  submitted?: boolean
  /** Where the event came from: Moodle, a subscribed calendar, your timetable, or you. */
  source: 'moodle' | 'calendar' | 'local' | 'timetable'
  location?: string | null
  allDay?: boolean
  /** Timetable classes only: the teacher and the batch printed by the sheet. */
  teacher?: string | null
  batch?: string | null
}

const EXAM_WORDS = /exam|viva|mid.?sem|end.?sem|test|practical|assessment/i

type SnapshotEvents = Pick<MoodleSnapshot, 'assignments' | 'announcements'> & {
  calendarEvents?: MoodleCalendarEvent[]
}

export function eventsFromSnapshot(snapshot: SnapshotEvents | null): CalendarEvent[] {
  if (!snapshot) return []
  const events: CalendarEvent[] = []
  for (const item of snapshot.assignments) {
    if (!item.dueAt) continue
    const time = Date.parse(item.dueAt)
    if (Number.isNaN(time)) continue
    events.push({
      id: `due:${item.id}`,
      at: new Date(time).toISOString(),
      title: item.name,
      course: item.courseName,
      kind: item.kind === 'quiz' ? 'quiz' : 'deadline',
      url: item.url,
      submitted: item.status === 'submitted' || item.status === 'graded',
      source: 'moodle',
    })
  }
  for (const item of snapshot.announcements) {
    if (!item.postedAt) continue
    const time = Date.parse(item.postedAt)
    if (Number.isNaN(time)) continue
    events.push({
      id: `notice:${item.id}`,
      at: new Date(time).toISOString(),
      title: item.title,
      course: item.courseName,
      kind: 'notice',
      url: item.url,
      source: 'moodle',
    })
  }
  // Dated entries read from the Moodle calendar page (classes, tests, events).
  for (const item of snapshot.calendarEvents ?? []) {
    const time = Date.parse(item.start)
    if (Number.isNaN(time)) continue
    events.push({
      id: `mcal:${item.id}`,
      at: new Date(time).toISOString(),
      end: item.end,
      title: item.title,
      course: item.courseName?.trim() || 'Moodle calendar',
      kind: 'event',
      url: item.url,
      source: 'moodle',
      location: item.location,
      allDay: item.allDay,
    })
  }
  return events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}

/** Turn the Worker's clean iCal list into calendar events. */
export function eventsFromFeed(feed: CalendarEventDto[]): CalendarEvent[] {
  const events: CalendarEvent[] = []
  for (const item of feed) {
    const time = Date.parse(item.start)
    if (Number.isNaN(time)) continue
    events.push({
      id: `cal:${item.id}`,
      at: new Date(time).toISOString(),
      end: item.end,
      title: item.title,
      course: item.location?.trim() || 'Your calendar',
      kind: EXAM_WORDS.test(item.title) ? 'exam' : 'class',
      url: '',
      source: 'calendar',
      location: item.location,
      allDay: item.allDay,
    })
  }
  return events
}

/** Turn the events you added in this browser into calendar events. */
export function eventsFromLocal(list: LocalEvent[]): CalendarEvent[] {
  const events: CalendarEvent[] = []
  for (const item of list) {
    const instant = localEventInstant(item)
    if (Number.isNaN(Date.parse(instant))) continue
    events.push({
      id: `local:${item.id}`,
      at: instant,
      end: item.end ? new Date(`${item.date}T${item.end}:00`).toISOString() : null,
      title: item.title,
      course: item.note || 'My event',
      kind: item.kind === 'personal' ? 'personal' : item.kind,
      url: '',
      source: 'local',
      location: item.location || null,
      allDay: !item.start,
    })
  }
  return events
}

export function mergeEvents(
  snapshot: SnapshotEvents | null,
  feed: CalendarEventDto[],
  local: LocalEvent[] = [],
  timetable: TimetableClass[] = [],
  batch = '',
  now = new Date(),
): CalendarEvent[] {
  return [
    ...eventsFromSnapshot(snapshot),
    ...eventsFromFeed(feed),
    ...eventsFromLocal(local),
    ...eventsFromTimetable(timetable, batch, now),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}

/** Weekly timetable classes as repeating calendar events for the visible window. */
export function eventsFromTimetable(
  classes: TimetableClass[],
  batch: string,
  now = new Date(),
): CalendarEvent[] {
  if (classes.length === 0) return []
  const from = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const to = new Date(now.getFullYear(), now.getMonth() + 4, 0, 23, 59, 59)
  return timetableInstances(classes, batch, { from, to }).map(({ cls, start, end, allDay }) => ({
    id: `timetable:${cls.id}:${dayKey(start)}`,
    at: start.toISOString(),
    end: end ? end.toISOString() : null,
    title: cls.subject,
    course: cls.teacher || (cls.batch ? `Batch ${cls.batch}` : 'Timetable'),
    kind: 'timetable',
    url: '',
    source: 'timetable',
    location: cls.room || null,
    allDay,
    teacher: cls.teacher || null,
    batch: cls.batch || batch || null,
  }))
}

/** The nearest calendar event that has not finished yet. */
export function nextCalendarEvent(events: CalendarEvent[], now = Date.now()): CalendarEvent | null {
  for (const event of events) {
    if (event.source !== 'calendar') continue
    const end = event.end ? Date.parse(event.end) : Date.parse(event.at) + 30 * 60_000
    if (Number.isFinite(end) && end >= now) return event
  }
  return null
}

export function dayKey(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function groupByDay(events: CalendarEvent[]): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>()
  for (const event of events) {
    const key = dayKey(event.at)
    const list = map.get(key) ?? []
    list.push(event)
    map.set(key, list)
  }
  return map
}

/** Six weeks of cells, Monday first, so the grid never jumps height. */
export function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1)
  const offset = (first.getDay() + 6) % 7
  const start = new Date(year, month, 1 - offset)
  return Array.from({ length: 42 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index))
}

function compact(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function dayStamp(date: Date): string {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`
}

/** A real "add this event" link for Google Calendar. */
export function googleCalendarUrl(event: CalendarEvent): string {
  const start = new Date(event.at)
  const end = event.end
    ? new Date(event.end)
    : new Date(start.getTime() + (event.allDay ? 86_400_000 : 30 * 60_000))
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text:
      event.source === 'moodle'
        ? `${event.kind === 'notice' ? 'Notice' : 'Due'}: ${event.title}`
        : event.title,
    dates: event.allDay ? `${dayStamp(start)}/${dayStamp(end)}` : `${compact(start)}/${compact(end)}`,
    details:
      event.source === 'moodle'
        ? `${event.course} · from SIT Zine`
        : [event.course, event.location].filter(Boolean).join(' · '),
    location:
      event.location || (event.source === 'moodle' ? 'SIT Pune · Moodle' : ''),
  })
  if (event.source === 'moodle') params.set('spp', 'SIT Zine')
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export function eventLabel(kind: EventKind): string {
  if (kind === 'quiz') return 'Quiz'
  if (kind === 'notice') return 'Notice'
  if (kind === 'class') return 'Calendar'
  if (kind === 'exam') return 'Exam'
  if (kind === 'personal') return 'Mine'
  if (kind === 'timetable') return 'Class'
  if (kind === 'event') return 'Moodle event'
  return 'Due'
}

export function eventTimeLabel(event: CalendarEvent): string {
  if (event.allDay) return 'All day'
  const start = new Date(event.at)
  const startText = start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (!event.end) return startText
  const end = new Date(event.end)
  if (Number.isNaN(end.getTime())) return startText
  return `${startText} – ${end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
}
