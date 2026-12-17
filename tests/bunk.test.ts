/* Made By Aditya Singh */
import { describe, expect, it } from 'vitest'

import { safeBunks, statsFor, mustAttend } from '../src/shared/attendance'
import {
  TARGET_CHOICES,
  batchStrength,
  courseForSubject,
  markCheapestDay,
  plannedClassesForDay,
  plannerCourses,
  recoverySteps,
  skipEffect,
  weekPlan,
} from '../src/lib/bunk'
import { applyMark, mergeManualSessions } from '../src/lib/marks'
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
    expect(Object.keys(plannerCourses([c], 0.8)[0])).toEqual(['course', 'stats', 'recovery'])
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

describe('local class marks use the existing snapshot store', () => {
  it('updates the course stats live and survives the next Moodle sync', () => {
    const base = snapshot([course('a', 'Course A', 8, 2)])
    const marked = applyMark(base, {
      courseId: 'a',
      status: 'excused',
      id: 'mark:a:2026-12-17',
      date: '2026-12-17T09:00:00',
      description: 'Course A · 09:00',
    })
    const stats = statsFor(marked.attendance[0], 0.8)
    // Excused is removed from the denominator: 8/10 stays 80% and does not hurt.
    expect(stats.attended).toBe(8)
    expect(stats.total).toBe(10)
    expect(stats.excused).toBe(1)

    const bunked = applyMark(marked, {
      courseId: 'a',
      status: 'absent',
      id: 'mark:a:2026-12-17',
      date: '2026-12-17T09:00:00',
      description: 'Course A · 09:00',
    })
    const afterBunk = statsFor(bunked.attendance[0], 0.8)
    expect(afterBunk.total).toBe(11)
    expect(afterBunk.percent).toBeCloseTo((8 / 11) * 100, 5)
    expect(afterBunk.mustAttend).toBe(4)

    const fresh = snapshot([course('a', 'Course A', 9, 1)])
    const merged = mergeManualSessions(fresh, bunked)
    expect(merged.attendance[0].sessions.some((session) => session.id === 'mark:a:2026-12-17')).toBe(true)
    expect(merged.attendance[0].sessions).toHaveLength(11)
    expect(mergeManualSessions(fresh, null)).toBe(fresh)
  })
})
