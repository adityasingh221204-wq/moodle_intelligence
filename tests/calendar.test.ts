/* Made By Aditya Singh */
import { describe, expect, it } from 'vitest'

import {
  dayKey,
  eventsFromFeed,
  eventsFromLocal,
  eventsFromSnapshot,
  eventTimeLabel,
  googleCalendarUrl,
  groupByDay,
  mergeEvents,
  nextCalendarEvent,
} from '../src/lib/calendar'
import type { LocalEvent } from '../src/lib/localEvents'

const snapshot = {
  assignments: [
    {
      id: 'a1',
      courseId: '12',
      courseName: 'Data Structures',
      name: 'Lab report 1',
      dueAt: '2026-12-16T18:29:00.000Z',
      status: 'not-submitted' as const,
      grade: null,
      url: 'https://lms.sitpune.edu.in/mod/assign/view.php?id=501',
      kind: 'assignment' as const,
    },
    {
      id: 'a2',
      courseId: '12',
      courseName: 'Data Structures',
      name: 'Unit 3 quiz',
      dueAt: '2026-12-22T09:30:00.000Z',
      status: 'submitted' as const,
      grade: null,
      url: 'https://lms.sitpune.edu.in/mod/quiz/view.php?id=601',
      kind: 'quiz' as const,
    },
    {
      id: 'a3',
      courseId: '12',
      courseName: 'Data Structures',
      name: 'No date task',
      dueAt: null,
      status: 'not-submitted' as const,
      grade: null,
      url: 'https://lms.sitpune.edu.in/mod/assign/view.php?id=502',
      kind: 'assignment' as const,
    },
  ],
  announcements: [
    {
      id: 'n1',
      courseId: '12',
      courseName: 'Data Structures',
      title: 'Class shifted to C-204',
      excerpt: '',
      postedAt: '2026-12-14T06:00:00.000Z',
      author: 'Prof. Rao',
      url: 'https://lms.sitpune.edu.in/mod/forum/discuss.php?d=301',
    },
  ],
}

const feed = [
  {
    id: 'e1',
    title: 'Data Structures lecture',
    start: '2026-12-18T10:00:00.000Z',
    end: '2026-12-18T11:00:00.000Z',
    allDay: false,
    location: 'SIT Pune, C-204',
    description: null,
    recurring: false,
  },
  {
    id: 'e2',
    title: 'Mid-semester exam',
    start: '2026-12-20T04:00:00.000Z',
    end: null,
    allDay: true,
    location: null,
    description: null,
    recurring: true,
  },
]

const own: LocalEvent = {
  id: 'own1',
  title: 'Project review',
  date: '2026-12-18',
  start: '11:00',
  end: '12:00',
  location: 'SIT Pune, C-204',
  note: '',
  kind: 'personal',
}

describe('eventsFromSnapshot', () => {
  it('turns dated assignments and notices into events and skips undated items', () => {
    const events = eventsFromSnapshot(snapshot)
    expect(events.map((event) => event.id)).toEqual(['notice:n1', 'due:a1', 'due:a2'])
    expect(events[1]).toMatchObject({
      title: 'Lab report 1',
      course: 'Data Structures',
      kind: 'deadline',
      source: 'moodle',
      submitted: false,
    })
    expect(events[1].at).toBe('2026-12-16T18:29:00.000Z')
    expect(events[2]).toMatchObject({ kind: 'quiz', submitted: true })
    expect(events[0]).toMatchObject({ kind: 'notice', source: 'moodle' })
  })

  it('returns an empty list for a missing snapshot', () => {
    expect(eventsFromSnapshot(null)).toEqual([])
  })
})

describe('eventsFromFeed', () => {
  it('keeps time, end and location, and labels exam words as exam', () => {
    const events = eventsFromFeed(feed)
    expect(events).toHaveLength(2)
    expect(events[0]).toMatchObject({
      id: 'cal:e1',
      title: 'Data Structures lecture',
      course: 'SIT Pune, C-204',
      kind: 'class',
      source: 'calendar',
      end: '2026-12-18T11:00:00.000Z',
      location: 'SIT Pune, C-204',
      allDay: false,
    })
    expect(events[1]).toMatchObject({
      kind: 'exam',
      source: 'calendar',
      course: 'Your calendar',
      allDay: true,
    })
  })
})

describe('eventsFromLocal', () => {
  it('turns an own event into a personal event in local time', () => {
    const events = eventsFromLocal([own])
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      id: 'local:own1',
      title: 'Project review',
      course: 'My event',
      kind: 'personal',
      source: 'local',
      location: 'SIT Pune, C-204',
      allDay: false,
    })
    expect(events[0].at).toBe(new Date('2026-12-18T11:00:00').toISOString())
    expect(events[0].end).toBe(new Date('2026-12-18T12:00:00').toISOString())
  })

  it('treats an own event with no start time as all day at local noon', () => {
    const events = eventsFromLocal([{ ...own, start: '', end: '' }])
    expect(events[0].allDay).toBe(true)
    expect(events[0].at).toBe(new Date('2026-12-18T12:00:00').toISOString())
  })
})

describe('mergeEvents and the calendar views', () => {
  it('merges Moodle, feed and own events in time order', () => {
    const merged = mergeEvents(snapshot, feed, [own])
    expect(merged).toHaveLength(6)
    const sorted = [...merged].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    expect(merged).toEqual(sorted)
    expect(merged.map((event) => event.source)).toContain('calendar')
    expect(merged.map((event) => event.source)).toContain('local')
  })

  it('groups events by local day and builds a day key', () => {
    const date = new Date(2026, 11, 18, 10, 0)
    expect(dayKey(date)).toBe('2026-12-18')
    const grouped = groupByDay(eventsFromFeed(feed))
    expect(grouped.get(dayKey('2026-12-18T10:00:00.000Z'))).toHaveLength(1)
    expect(grouped.get(dayKey('2026-12-20T04:00:00.000Z'))).toHaveLength(1)
  })

  it('finds the next upcoming calendar event, skipping Moodle items and finished events', () => {
    const merged = mergeEvents(snapshot, feed, [own])
    const next = nextCalendarEvent(merged, Date.parse('2026-12-15T00:00:00.000Z'))
    expect(next?.id).toBe('cal:e1')
    // After the first event finishes, the second one takes over.
    const later = nextCalendarEvent(merged, Date.parse('2026-12-18T12:00:00.000Z'))
    expect(later?.id).toBe('cal:e2')
    // After everything, there is nothing left.
    expect(nextCalendarEvent(merged, Date.parse('2027-01-01T00:00:00.000Z'))).toBeNull()
  })

  it('labels event time as all day, a time, or a time range', () => {
    const [timed, allDay] = eventsFromFeed(feed)
    expect(eventTimeLabel(allDay)).toBe('All day')
    const label = eventTimeLabel(timed)
    expect(label).not.toBe('All day')
    expect(label).toContain('–')
  })
})

describe('googleCalendarUrl', () => {
  it('builds a real template link with the right prefix per source', () => {
    const [deadline, quiz] = eventsFromSnapshot(snapshot).slice(1)
    const deadlineUrl = new URL(googleCalendarUrl(deadline))
    expect(deadlineUrl.hostname).toBe('calendar.google.com')
    expect(deadlineUrl.searchParams.get('action')).toBe('TEMPLATE')
    expect(deadlineUrl.searchParams.get('text')).toBe('Due: Lab report 1')
    expect(deadlineUrl.searchParams.get('location')).toBe('SIT Pune · Moodle')
    expect(deadlineUrl.searchParams.get('spp')).toBe('SIT Zine')

    const quizUrl = new URL(googleCalendarUrl(quiz))
    expect(quizUrl.searchParams.get('text')).toBe('Due: Unit 3 quiz')

    const classEvent = eventsFromFeed(feed)[0]
    const classUrl = new URL(googleCalendarUrl(classEvent))
    expect(classUrl.searchParams.get('text')).toBe('Data Structures lecture')
    expect(classUrl.searchParams.get('location')).toBe('SIT Pune, C-204')
    expect(classUrl.searchParams.get('spp')).toBeNull()
  })
})
