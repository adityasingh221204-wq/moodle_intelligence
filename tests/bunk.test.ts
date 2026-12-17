/* Made By Aditya Singh */
import { describe, expect, it } from 'vitest'

import { safeBunks, statsFor, mustAttend } from '../src/shared/attendance'
import {
  TARGET_CHOICES,
  batchStrength,
  courseForSubject,
  markCheapestDay,
  matchCourse,
  missedDays,
  plannedClassesForDay,
  plannerCourses,
  recoverySteps,
  skipEffect,
  subjectMatches,
  thresholdRequirements,
  weekPlan,
} from '../src/lib/bunk'
import { isLocalMark, stripManualMarks } from '../src/lib/marks'
import type { CourseAttendance, MoodleSnapshot } from '../src/shared/types'
import type { TimetableClass } from '../src/lib/timetable'

function course(id: string, name: string, present: number, absent: number): CourseAttendance {
  const sessions = []
  for (let i = 0; i < present; i += 1) sessions.push({ id: `${id}:p${i}`, date: `2026-11-${String((i % 28) + 1).padStart(2, '0')}`, description: 'Class', status: 'present' as const })
  for (let i = 0; i < absent; i += 1) sessions.push({ id: `${id}:a${i}`, date: `2026-10-${String((i % 28) + 1).padStart(2, '0')}`, description: 'Class', status: 'absent' as const })
  return { courseId: id, courseName: name, sessions, officialPercent: null, officialAttended: null, officialTotal: null, sourceUrl: null }
}

function cls(partial: Partial<TimetableClass> & Pick<TimetableClass, 'id' | 'day' | 'subject'>): TimetableClass {
  return {
    start: '09:00',
    end: '10:00',
    period: '',
    teacher: 'Mr. Mayur Gaikwad',
    room: 'A-101',
    batch: '',
    source: 'sheet',
    ...partial,
  }
}

function snapshot(attendance: CourseAttendance[]): MoodleSnapshot {
  return {
    fetchedAt: '2026-12-17T00:00:00.000Z',
    baseUrl: 'https://lms.sitpune.edu.in',
    user: { fullName: 'Aditya Singh', username: 'aditya' },
    courses: [],
    attendance,
    assignments: [],
    announcements: [],
    resources: [],
    calendarEvents: [],
    warnings: [],
  }
}

describe('bunk planner maths', () => {
  it('counts safe bunks at 80% from attended and held classes', () => {
    expect(safeBunks(8, 10, 0.8)).toBe(0)
    expect(safeBunks(9, 10, 0.8)).toBe(1)
    expect(safeBunks(16, 20, 0.8)).toBe(0)
    expect(safeBunks(17, 20, 0.8)).toBe(1)
    const stats = statsFor(course('b', 'Course B', 9, 1), 0.8)
    expect(stats.percent).toBe(90)
    expect(stats.safeBunks).toBe(1)
    expect(stats.mustAttend).toBe(0)
    expect(TARGET_CHOICES).toEqual([0.65, 0.75, 0.8, 0.85])
  })

  it('shows how many classes in a row to attend and the % after each', () => {
    expect(mustAttend(7, 10, 0.8)).toBe(5)
    const steps = recoverySteps(7, 10, 0.8)
    expect(steps).toHaveLength(5)
    expect(steps.map((step) => step.step)).toEqual([1, 2, 3, 4, 5])
    expect(steps[0].percent).toBeCloseTo((8 / 11) * 100, 5)
    expect(steps[4]).toMatchObject({ attended: 12, total: 15, reached: true })
    expect(steps[4].percent).toBeCloseTo(80, 5)
    expect(steps.slice(0, 4).every((step) => !step.reached)).toBe(true)
    expect(recoverySteps(8, 10, 0.8)).toEqual([])
  })

  it('recalculates safe bunks and recovery when the target changes', () => {
    const c = course('c', 'Course C', 9, 3) // 9/12 = 75%
    const at75 = statsFor(c, 0.75)
    const at65 = statsFor(c, 0.65)
    const at85 = statsFor(c, 0.85)
    expect(at75.percent).toBe(75)
    expect(at75.safeBunks).toBe(0)
    expect(at75.mustAttend).toBe(0)
    expect(at65.safeBunks).toBe(1) // 9/13 = 69.2%, still >= 65
    expect(at65.mustAttend).toBe(0)
    expect(at85.safeBunks).toBe(0)
    expect(at85.mustAttend).toBe(8) // 17/20 = 85%
    const steps = recoverySteps(9, 12, 0.85)
    expect(steps).toHaveLength(8)
    expect(steps[steps.length - 1]).toMatchObject({ attended: 17, total: 20, reached: true })
    expect(Object.keys(plannerCourses([c], 0.8)[0])).toEqual(['course', 'stats', 'recovery', 'thresholds', 'hasData'])
    expect(plannerCourses([c], 0.75)[0].recovery).toEqual([])
    expect(plannerCourses([course('d', 'Course D', 7, 3)], 0.8)[0].recovery).toHaveLength(5)
  })

  it('lets a batch lab beat a common class in the same slot', () => {
    const classes: TimetableClass[] = [
      cls({ id: 'common-1', day: 0, start: '09:00', subject: 'Physics', batch: '' }),
      cls({ id: 'lab-a1', day: 0, start: '09:00', end: '11:00', subject: 'Physics Lab', batch: 'A1' }),
      cls({ id: 'common-2', day: 0, start: '10:00', subject: 'Maths', batch: '' }),
      cls({ id: 'lab-a2', day: 0, start: '10:00', subject: 'Physics Lab', batch: 'A2' }),
      cls({ id: 'lab-a', day: 1, start: '09:00', subject: 'Chemistry Lab', batch: 'A' }),
      cls({ id: 'common-3', day: 1, start: '09:00', subject: 'Chemistry', batch: '' }),
    ]
    expect(batchStrength('', 'A1')).toBe(0)
    expect(batchStrength('A', 'A1')).toBe(1)
    expect(batchStrength('A1', 'A1')).toBe(2)
    expect(batchStrength('A2', 'A1')).toBe(-1)

    const a1 = plannedClassesForDay(classes, 'A1', 0).map((item) => item.subject)
    expect(a1).toEqual(['Physics Lab', 'Maths'])
    const a2 = plannedClassesForDay(classes, 'A2', 0).map((item) => item.subject)
    expect(a2).toEqual(['Physics', 'Physics Lab'])
    const b = plannedClassesForDay(classes, 'B', 0).map((item) => item.subject)
    expect(b).toEqual(['Physics', 'Maths'])
    const a = plannedClassesForDay(classes, 'A', 1).map((item) => item.subject)
    expect(a).toEqual(['Chemistry Lab'])
  })

  it('matches timetable subject names to Moodle attendance courses', () => {
    const courses = [course('ads', 'Advanced Data Structures (ADS)', 8, 2), course('phy', 'PHY101 Physics Laboratory', 15, 5)]
    expect(courseForSubject('ADS Lab', courses)?.courseId).toBe('ads')
    expect(courseForSubject('Physics Lab', courses)?.courseId).toBe('phy')
    expect(courseForSubject('Unknown Subject', courses)).toBeUndefined()
  })

  it('marks the cheapest safe day and keeps a risky day out of it', () => {
    // 2026-12-14 is a Monday.
    const monday = new Date(2026, 11, 14)
    expect(monday.getDay()).toBe(1)
    const courses = [course('a', 'Course A', 8, 2), course('b', 'Course B', 18, 2)]
    const classes: TimetableClass[] = [
      cls({ id: 'mon-b', day: 0, subject: 'Course B', start: '09:00' }),
      cls({ id: 'tue-a', day: 1, subject: 'Course A', start: '09:00' }),
      cls({ id: 'wed-b1', day: 2, subject: 'Course B', start: '09:00' }),
      cls({ id: 'wed-b2', day: 2, subject: 'Course B', start: '11:00' }),
    ]
    const plan = weekPlan(classes, 'A1', courses, 0.8, monday, 7)
    expect(plan).toHaveLength(7)
    expect(plan[0].weekday).toBe('Monday')
    expect(plan[0].safe).toBe(true)
    expect(plan[0].cheapest).toBe(true)
    expect(plan[0].effects[0].before).toBeCloseTo(90, 5)
    expect(plan[0].effects[0].after).toBeCloseTo((18 / 21) * 100, 5)
    expect(plan[1].safe).toBe(false)
    expect(plan[1].effects[0].after).toBeCloseTo((8 / 11) * 100, 5)
    expect(plan[2].effects[0].skipped).toBe(2)
    expect(plan[2].effects[0].after).toBeCloseTo((18 / 22) * 100, 5)
    expect(plan[2].safe).toBe(true)
    expect(plan[2].cheapest).toBe(false)
    expect(plan[3].free).toBe(true)
    expect(plan[3].safe).toBe(true)
    expect(plan.filter((day) => day.cheapest)).toHaveLength(1)
    expect(plan[0].effects[0].safe).toBe(true)
    expect(skipEffect(courses[0], 1, 0.8).safe).toBe(false)
    expect(skipEffect(course('x', 'Empty', 0, 0), 1, 0.8).safe).toBeNull()
    expect(plan[0].key).toBe('2026-12-14')
    // Only one cheapest flag even after re-marking.
    expect(markCheapestDay(plan).filter((day) => day.cheapest)).toHaveLength(1)
  })
})

describe('75% and 80% thresholds', () => {
  it('shows how many classes in a row are needed for each threshold when below', () => {
    // 7/10 = 70%: 75% needs 2 (9/12), 80% needs 5 (12/15).
    const reqs = thresholdRequirements(7, 10)
    expect(reqs.map((item) => item.threshold)).toEqual([0.75, 0.8])
    expect(reqs[0]).toMatchObject({ below: true, mustAttend: 2, safeBunks: 0 })
    expect(reqs[1]).toMatchObject({ below: true, mustAttend: 5, safeBunks: 0 })
  })

  it('shows safe bunks at each threshold when above', () => {
    // 16/20 = 80%: at 80% no bunk; at 75% can miss 1 (16/21 = 76.2).
    const reqs = thresholdRequirements(16, 20)
    expect(reqs[0]).toMatchObject({ below: false, mustAttend: 0, safeBunks: 1 })
    expect(reqs[1]).toMatchObject({ below: false, mustAttend: 0, safeBunks: 0 })
    expect(thresholdRequirements(0, 0).every((item) => item.percent === null && item.mustAttend === 0)).toBe(true)
  })
})

describe('missed days and matches', () => {
  it('groups absent, late and excused sessions by date, newest first, with slot time', () => {
    const list: CourseAttendance[] = [
      {
        courseId: 'phy',
        courseName: 'Physics',
        officialPercent: null,
        officialAttended: null,
        officialTotal: null,
        sourceUrl: null,
        available: true,
        sessions: [
          { id: 'a', date: new Date(2026, 11, 1, 9, 0).toISOString(), time: '09:00', description: 'Lecture', status: 'absent' },
          { id: 'b', date: new Date(2026, 11, 3, 11, 0).toISOString(), time: '11:00', description: 'Lab', status: 'late' },
          { id: 'c', date: new Date(2026, 11, 2, 10, 0).toISOString(), time: '10:00', description: 'Lecture', status: 'excused' },
          { id: 'd', date: new Date(2026, 11, 4, 9, 0).toISOString(), time: '09:00', description: 'Lecture', status: 'present' },
        ],
      },
    ]
    const days = missedDays(list)
    expect(days.map((day) => day.key)).toEqual(['2026-12-03', '2026-12-02', '2026-12-01'])
    expect(days[0].entries[0]).toMatchObject({ courseName: 'Physics', time: '11:00', status: 'late' })
    expect(days[1].entries[0].status).toBe('excused')
    expect(days[2].entries[0].status).toBe('absent')
  })

  it('prefers a Moodle lab course for a lab subject and reports unmatched subjects', () => {
    const theory = course('phy', 'Physics', 8, 2)
    const lab: CourseAttendance = { ...course('phl', 'Physics Laboratory', 15, 5), available: true }
    expect(matchCourse('Physics Lab', [theory, lab])?.course.courseId).toBe('phl')
    expect(matchCourse('Physics', [theory, lab])?.course.courseId).toBe('phy')
    expect(matchCourse('Unknown Subject', [theory, lab])).toBeNull()
    const classes = [
      cls({ id: 'p', day: 0, subject: 'Physics', start: '09:00' }),
      cls({ id: 'pl', day: 1, subject: 'Physics Lab', start: '09:00' }),
      cls({ id: 'u', day: 2, subject: 'Unknown Subject', start: '09:00' }),
    ]
    const matches = subjectMatches(classes, 'A1', [theory, lab])
    expect(matches.find((entry) => entry.subject === 'Physics')?.match?.reason).toContain('name')
    expect(matches.find((entry) => entry.subject === 'Physics Lab')?.match?.course.courseId).toBe('phl')
    expect(matches.find((entry) => entry.subject === 'Unknown Subject')?.match).toBeNull()
  })
})

describe('old manual marks are ignored and removed', () => {
  it('drops mark: sessions from a cached snapshot and from stats', () => {
    const base = snapshot([
      {
        ...course('a', 'Course A', 8, 2),
        sessions: [
          ...course('a', 'Course A', 8, 2).sessions,
          { id: 'mark:a:2026-12-17', date: '2026-12-17T09:00:00', description: 'Old tap', status: 'absent' },
        ],
      },
    ])
    expect(isLocalMark(base.attendance[0].sessions[10])).toBe(true)
    expect(statsFor(base.attendance[0], 0.8).total).toBe(10)
    const clean = stripManualMarks(base)
    expect(clean.attendance[0].sessions).toHaveLength(10)
    expect(clean).not.toBe(base)
    expect(stripManualMarks(clean)).toBe(clean)
  })
})
