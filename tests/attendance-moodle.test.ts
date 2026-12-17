/* Made By Aditya Singh */
import { describe, expect, it } from 'vitest'

import moodleAttendanceHtml from './fixtures/attendance-moodle.html?raw'
import { parseAttendance } from '../src/worker/moodle'
import { mergeAttendance } from '../src/worker/attendanceStore'
import { aggregate, hasAttendanceData, statsFor } from '../src/shared/attendance'
import { missedDays, subjectMatches, weekPlan } from '../src/lib/bunk'
import type { CourseAttendance } from '../src/shared/types'
import type { TimetableClass } from '../src/lib/timetable'

const BASE = 'https://lms.sitpune.edu.in'

function course(id: string, name: string, statuses: CourseAttendance['sessions'][number]['status'][]): CourseAttendance {
  const sessions = statuses.map((status, index) => ({
    id: `${id}:${index}`,
    date: new Date(2026, 11, index + 1, 9, 0).toISOString(),
    time: '09:00',
    description: `Lecture ${index + 1}`,
    status,
  }))
  const attended = statuses.filter((status) => status === 'present' || status === 'late').length
  const absent = statuses.filter((status) => status === 'absent').length
  const total = attended + absent
  return {
    courseId: id,
    courseName: name,
    sessions,
    officialPercent: total > 0 ? (attended / total) * 100 : null,
    officialAttended: attended,
    officialTotal: total,
    sourceUrl: `${BASE}/mod/attendance/view.php?id=${id}`,
    available: true,
  }
}

function cls(partial: Partial<TimetableClass> & Pick<TimetableClass, 'id' | 'day' | 'subject'>): TimetableClass {
  return {
    start: '09:00',
    end: '10:00',
    period: '',
    teacher: 'Faculty',
    room: 'A-101',
    batch: 'A1',
    source: 'sheet',
    ...partial,
  }
}

describe('real Moodle mod_attendance HTML', () => {
  it('reads the student session table: date, start time, status, points and remarks', () => {
    const parsed = parseAttendance(moodleAttendanceHtml, '12', 'Data Structures', `${BASE}/mod/attendance/view.php?id=120`)
    expect(parsed.available).toBe(true)
    expect(parsed.sessions).toHaveLength(5)
    expect(parsed.sessions.map((session) => session.status)).toEqual(['present', 'present', 'late', 'absent', 'excused'])
    expect(parsed.sessions.map((session) => session.time)).toEqual(['09:00', '09:00', '09:00', '09:00', '09:00'])
    expect(parsed.sessions.map((session) => session.description)).toEqual(['Lecture 1', 'Lecture 2', 'Lecture 3', 'Lecture 4', 'Lecture 5'])
    expect(parsed.sessions[2]).toMatchObject({ points: 1, maxPoints: 2, remarks: 'Reached late' })
    expect(parsed.sessions[4]).toMatchObject({ status: 'excused', remarks: 'Medical leave' })
    expect(parsed.sessions[0].date).toBe(new Date(2026, 11, 1, 9, 0).toISOString())
  })

  it('reads Moodle own totals and percentage from the summary table', () => {
    const parsed = parseAttendance(moodleAttendanceHtml, '12', 'Data Structures', `${BASE}/mod/attendance/view.php?id=120`)
    expect(parsed.officialAttended).toBe(6)
    expect(parsed.officialTotal).toBe(10)
    expect(parsed.officialPercent).toBe(60)
  })

  it('marks a page with no readable attendance as not on Moodle yet', () => {
    const empty = parseAttendance('<html><body><p>No attendance yet.</p></body></html>', '13', 'Maths', BASE)
    expect(empty.available).toBe(false)
    expect(hasAttendanceData(empty)).toBe(false)
    expect(empty.officialPercent).toBeNull()
  })
})

describe('Moodle attendance maths', () => {
  it('counts present and late as attended, keeps excused out of held, and shows both percentages', () => {
    const data = course('ads', 'ADS', ['present', 'present', 'late', 'absent', 'excused'])
    const stats = statsFor(data, 0.8)
    expect(stats.attended).toBe(3)
    expect(stats.total).toBe(4)
    expect(stats.excused).toBe(1)
    expect(stats.percent).toBeCloseTo(75, 6)
    expect(stats.safeBunks).toBe(0)
    expect(stats.mustAttend).toBe(1) // 4/5 = 80%
  })

  it('sums attended and held across courses and leaves unmatched courses out', () => {
    const a = course('a', 'A', ['present', 'present', 'present', 'absent']) // 3/4
    const b = course('b', 'B', ['present', 'present', 'late', 'late']) // 4/4
    const missing: CourseAttendance = {
      courseId: 'c',
      courseName: 'C',
      sessions: [],
      officialPercent: null,
      officialAttended: null,
      officialTotal: null,
      sourceUrl: null,
      available: false,
    }
    const totals = aggregate([a, b, missing], 0.8)
    expect(totals.courses).toBe(3)
    expect(totals.withData).toBe(2)
    expect(totals.attended).toBe(7)
    expect(totals.total).toBe(8)
    expect(totals.percent).toBeCloseTo(87.5, 6)
    expect(totals.safeBunks).toBe(0) // 7/9 = 77.8 < 80
    const at75 = aggregate([a, b, missing], 0.75)
    expect(at75.safeBunks).toBe(1) // 7/9 = 77.8 >= 75
  })

  it('lists missed days newest first with course, time and status', () => {
    const a = course('a', 'Data Structures', ['present', 'absent', 'late', 'excused'])
    const b = course('b', 'Physics Lab', ['present', 'absent', 'present', 'present'])
    const days = missedDays([a, b])
    expect(days.map((day) => day.key)).toEqual(['2026-12-04', '2026-12-03', '2026-12-02'])
    expect(days[0].entries[0]).toMatchObject({ courseName: 'Data Structures', time: '09:00', status: 'excused' })
    expect(days[1].entries[0]).toMatchObject({ courseName: 'Data Structures', status: 'late' })
    expect(days[2].entries.map((entry) => entry.courseName).sort()).toEqual(['Data Structures', 'Physics Lab'])
  })

  it('keeps the week planner on Moodle numbers and matches labs first', () => {
    const theory = course('phy', 'Physics', ['present', 'present', 'present', 'present', 'present', 'present', 'present', 'present', 'absent', 'absent'])
    const lab = course('phl', 'Physics Laboratory', ['present', 'present', 'present', 'present', 'present'])
    const timetable = [
      cls({ id: 'phy', day: 0, subject: 'Physics', start: '09:00' }),
      cls({ id: 'phl', day: 1, subject: 'Physics Lab', start: '09:00' }),
    ]
    const matches = subjectMatches(timetable, 'A1', [theory, lab])
    expect(matches.find((entry) => entry.subject === 'Physics')?.match?.course.courseId).toBe('phy')
    expect(matches.find((entry) => entry.subject === 'Physics Lab')?.match?.course.courseId).toBe('phl')
    const plan = weekPlan(timetable, 'A1', [theory, lab], 0.8, new Date(2026, 11, 14), 7)
    expect(plan[0].effects[0].after).toBeCloseTo((8 / 11) * 100, 5) // Physics: 8/10 then skip Monday
    expect(plan[1].effects[0].after).toBeCloseTo((5 / 6) * 100, 5) // Lab: 5/5 then skip Tuesday
    expect(plan[0].safe).toBe(false)
    expect(plan[1].safe).toBe(true)
  })
})

describe('saved attendance merge', () => {
  it('keeps the last good course when a new scrape has no readable data', () => {
    const previous = [course('a', 'A', ['present', 'present'])]
    const incoming: CourseAttendance[] = [
      {
        courseId: 'a',
        courseName: 'A',
        sessions: [],
        officialPercent: null,
        officialAttended: null,
        officialTotal: null,
        sourceUrl: `${BASE}/mod/attendance/view.php?id=1`,
        available: false,
      },
    ]
    const merged = mergeAttendance(previous, incoming)
    expect(merged.attendance[0].sessions).toHaveLength(2)
    expect(merged.keptPrevious).toEqual(['A'])
    expect(merged.attendance[0].available).toBe(true)
  })

  it('replaces a course when the fresh scrape has data and keeps old courses skipped by budget', () => {
    const previous = [course('a', 'A', ['present']), course('b', 'B', ['absent'])]
    const fresh = [course('a', 'A', ['present', 'present'])]
    const merged = mergeAttendance(previous, fresh)
    expect(merged.attendance.map((item) => item.courseId).sort()).toEqual(['a', 'b'])
    expect(merged.attendance.find((item) => item.courseId === 'a')?.sessions).toHaveLength(2)
    expect(merged.keptPrevious).toEqual([])
  })
})
