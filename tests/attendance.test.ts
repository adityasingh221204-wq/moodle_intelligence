/* Made By Aditya Singh */
import { describe, expect, it } from 'vitest'

import {
  aggregate,
  formatPercent,
  isAttended,
  mustAttend,
  project,
  safeBunks,
  statsFor,
  thresholdLabel,
} from '../src/shared/attendance'
import type { AttendanceSession, CourseAttendance } from '../src/shared/types'

function session(status: AttendanceSession['status'], id: string = status): AttendanceSession {
  return { id, date: '2026-11-02T09:00:00.000Z', description: 'Lecture', status }
}

function course(sessions: AttendanceSession[], officialPercent: number | null = null): CourseAttendance {
  return {
    courseId: '12',
    courseName: 'Data Structures',
    sessions,
    officialPercent,
    officialAttended: null,
    officialTotal: null,
    sourceUrl: null,
  }
}

describe('safeBunks', () => {
  it('floors the classes you can miss and never rounds up', () => {
    // 18 of 25 at 75%: (18 - 18.75) / 0.75 = -1 -> 0
    expect(safeBunks(18, 25, 0.75)).toBe(0)
    // 40 of 50 at 75%: (40 - 37.5) / 0.75 = 3.33 -> 3
    expect(safeBunks(40, 50, 0.75)).toBe(3)
    // 39 of 50 at 75%: (39 - 37.5) / 0.75 = 2 exactly
    expect(safeBunks(39, 50, 0.75)).toBe(2)
  })

  it('handles a full house and an empty course', () => {
    expect(safeBunks(10, 10, 0.75)).toBe(3)
    expect(safeBunks(0, 0, 0.75)).toBe(0)
  })

  it('is tighter at an 85% target', () => {
    expect(safeBunks(40, 50, 0.8)).toBe(0)
    expect(safeBunks(45, 50, 0.85)).toBe(2)
  })
})

describe('mustAttend', () => {
  it('ceils the consecutive classes needed to reach the target', () => {
    // 18 of 25 at 75%: (18.75 - 18) / 0.25 = 3
    expect(mustAttend(18, 25, 0.75)).toBe(3)
    // 60 of 100 at 75%: (75 - 60) / 0.25 = 60
    expect(mustAttend(60, 100, 0.75)).toBe(60)
    // 10 of 13 at 75%: (9.75 - 10) / 0.25 < 0 -> 0
    expect(mustAttend(10, 13, 0.75)).toBe(0)
  })

  it('uses ceiling, not rounding', () => {
    // 1 of 4 at 75%: (3 - 1) / 0.25 = 8
    expect(mustAttend(1, 4, 0.75)).toBe(8)
    // 7 of 10 at 80%: (8 - 7) / 0.2 = 5
    expect(mustAttend(7, 10, 0.8)).toBe(5)
  })

  it('handles an empty course', () => {
    expect(mustAttend(0, 0, 0.75)).toBe(0)
  })
})

describe('statsFor', () => {
  it('counts present and late as attended, and keeps unmarked and excused apart', () => {
    const s = statsFor(
      course(
        [
          session('present', 'a'),
          session('present', 'b'),
          session('late', 'c'),
          session('absent', 'd'),
          session('excused', 'e'),
          session('unmarked', 'f'),
          session('unmarked', 'g'),
        ],
        80,
      ),
      0.75,
    )
    expect(s.attended).toBe(3)
    expect(s.absent).toBe(1)
    expect(s.late).toBe(1)
    expect(s.excused).toBe(1)
    expect(s.pending).toBe(2)
    // Excused and unmarked stay out of the denominator.
    expect(s.total).toBe(4)
    expect(s.percent).toBeCloseTo(75, 10)
    expect(s.officialPercent).toBe(80)
    expect(s.delta).toBeCloseTo(5, 10)
    expect(s.safeBunks).toBe(0)
    expect(s.mustAttend).toBe(0)
    expect(s.status).toBe('watch')
  })

  it('returns null percent and unknown status when nothing is marked', () => {
    const s = statsFor(course([session('unmarked')]))
    expect(s.total).toBe(0)
    expect(s.percent).toBeNull()
    expect(s.delta).toBeNull()
    expect(s.status).toBe('unknown')
    expect(s.safeBunks).toBe(0)
    expect(s.mustAttend).toBe(0)
  })

  it('sets the risk band from the margin to the target', () => {
    const sessions = (present: number, absent: number) => [
      ...Array.from({ length: present }, (_, i) => session('present', `p${i}`)),
      ...Array.from({ length: absent }, (_, i) => session('absent', `a${i}`)),
    ]
    expect(statsFor(course(sessions(90, 10)), 0.75).status).toBe('safe')
    expect(statsFor(course(sessions(80, 20)), 0.75).status).toBe('safe')
    expect(statsFor(course(sessions(79, 21)), 0.75).status).toBe('watch')
    expect(statsFor(course(sessions(75, 25)), 0.75).status).toBe('watch')
    expect(statsFor(course(sessions(74, 26)), 0.75).status).toBe('risk')
    expect(statsFor(course(sessions(70, 30)), 0.75).status).toBe('risk')
    expect(statsFor(course(sessions(64, 36)), 0.75).status).toBe('critical')
  })

  it('treats late as attended in isAttended', () => {
    expect(isAttended('present')).toBe(true)
    expect(isAttended('late')).toBe(true)
    expect(isAttended('absent')).toBe(false)
    expect(isAttended('excused')).toBe(false)
    expect(isAttended('unmarked')).toBe(false)
  })
})

describe('aggregate', () => {
  it('weights the official percentage by marked sessions', () => {
    const a = statsFor(course([session('present', '1'), session('present', '2')], 100), 0.75)
    expect(a.percent).toBe(100)
    expect(a.total).toBe(2)

    const first = course(
      [
        ...Array.from({ length: 18 }, (_, i) => session('present', `p${i}`)),
        ...Array.from({ length: 7 }, (_, i) => session('absent', `a${i}`)),
      ],
      72,
    )
    const second = course(
      [
        ...Array.from({ length: 9 }, (_, i) => session('present', `p${i}`)),
        session('absent', 'a0'),
      ],
      90,
    )
    const total = aggregate([first, second], 0.75)
    expect(total.courses).toBe(2)
    expect(total.withData).toBe(2)
    expect(total.attended).toBe(27)
    expect(total.total).toBe(35)
    expect(total.percent).toBeCloseTo((27 / 35) * 100, 10)
    // (72 * 25 + 90 * 10) / 35 = 77.142...
    expect(total.officialPercent).toBeCloseTo((72 * 25 + 90 * 10) / 35, 10)
    expect(total.pending).toBe(0)
  })

  it('ignores courses with no marked sessions', () => {
    const empty = course([session('unmarked')], 50)
    const marked = course([session('present')], null)
    const total = aggregate([empty, marked], 0.75)
    expect(total.courses).toBe(2)
    expect(total.withData).toBe(1)
    expect(total.percent).toBe(100)
    expect(total.officialPercent).toBeNull()
    expect(total.pending).toBe(1)
  })

  it('returns null figures for an empty list', () => {
    const total = aggregate([], 0.75)
    expect(total.percent).toBeNull()
    expect(total.officialPercent).toBeNull()
    expect(total.safeBunks).toBe(0)
    expect(total.mustAttend).toBe(0)
  })
})

describe('project', () => {
  it('projects attend and miss changes', () => {
    // 18 of 25: attend 5, miss 0 -> 23/30
    expect(project(18, 25, 5, 0)).toBeCloseTo((23 / 30) * 100, 10)
    // attend 0, miss 5 -> 18/30
    expect(project(18, 25, 0, 5)).toBeCloseTo((18 / 30) * 100, 10)
    expect(project(0, 0, 0, 0)).toBeNull()
    expect(project(0, 0, 1, 0)).toBe(100)
  })
})

describe('formatting helpers', () => {
  it('formats percentages and thresholds', () => {
    expect(formatPercent(66.666)).toBe('66.7%')
    expect(formatPercent(72, 0)).toBe('72%')
    expect(formatPercent(null)).toBe('—')
    expect(formatPercent(Number.NaN)).toBe('—')
    expect(thresholdLabel(0.75)).toBe('75%')
    expect(thresholdLabel(0.8)).toBe('80%')
  })
})
