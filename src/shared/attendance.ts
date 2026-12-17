/* Made By Aditya Singh */
/*
  Attendance maths. One implementation, imported by both the dashboard and any
  server-side check, so the numbers can never disagree.

  - Present and late count as attended.
  - Excused sessions are removed from the denominator (the college does not
    penalise them).
  - Unmarked sessions are held apart: they are neither attended nor held
    against the student, because the faculty has not marked them yet.
*/
import type { AttendanceSession, CourseAttendance } from './types'

export type Risk = 'unknown' | 'safe' | 'watch' | 'risk' | 'critical'

export interface AttendanceStats {
  attended: number
  /** Sessions that count toward the percentage (present + late + absent). */
  total: number
  absent: number
  late: number
  excused: number
  /** Conducted but not yet marked. Shown separately, never folded in. */
  pending: number
  /** Self-calculated percentage, null when no session is marked. */
  percent: number | null
  officialPercent: number | null
  /** official − calculated, in percentage points. Null if either is missing. */
  delta: number | null
  target: number
  /** Whole classes that can be missed and still stay >= target. */
  safeBunks: number
  /** Whole consecutive classes to attend to climb back to target. */
  mustAttend: number
  /** Classes needed to reach target if every future class is attended. */
  status: Risk
}

export function isAttended(status: AttendanceSession['status']): boolean {
  return status === 'present' || status === 'late'
}

/** True when Moodle gave this course readable attendance rows or a printed percentage. */
export function hasAttendanceData(course: CourseAttendance): boolean {
  if (course.available === false) return false
  if (course.officialPercent !== null && course.officialPercent !== undefined) return true
  if (course.officialAttended !== null && course.officialAttended !== undefined && course.officialTotal !== null && course.officialTotal !== undefined) return true
  return course.sessions.some((session) => session.status !== 'unmarked' && !session.id.startsWith('mark:'))
}

/** Safe bunks: floor((A − t·N) / t), clamped at zero. */
export function safeBunks(attended: number, total: number, target: number): number {
  if (total <= 0) return 0
  const value = (attended - target * total) / target
  return Math.max(0, Math.floor(value + 1e-9))
}

/** Must attend: ceil((t·N − A) / (1 − t)), clamped at zero. */
export function mustAttend(attended: number, total: number, target: number): number {
  if (total <= 0) return 0
  const value = (target * total - attended) / (1 - target)
  return Math.max(0, Math.ceil(value - 1e-9))
}

export function statsFor(course: CourseAttendance, target = 0.75): AttendanceStats {
  let attended = 0
  let absent = 0
  let late = 0
  let excused = 0
  let pending = 0
  for (const session of course.sessions) {
    // Old v2.4 manual marks are ignored: attendance is read-only from Moodle.
    if (session.id.startsWith('mark:')) continue
    if (session.status === 'present') attended += 1
    else if (session.status === 'late') {
      late += 1
      attended += 1
    } else if (session.status === 'absent') absent += 1
    else if (session.status === 'excused') excused += 1
    else pending += 1
  }
  const total = attended + absent
  const percent = total > 0 ? (attended / total) * 100 : null
  const officialPercent = course.available === false ? null : course.officialPercent
  const delta = percent !== null && officialPercent !== null ? officialPercent - percent : null
  const targetPct = target * 100

  let status: Risk = 'unknown'
  if (percent !== null) {
    const margin = percent - targetPct
    if (margin >= 5) status = 'safe'
    else if (margin >= 0) status = 'watch'
    else if (margin > -10) status = 'risk'
    else status = 'critical'
  }

  return {
    attended,
    total,
    absent,
    late,
    excused,
    pending,
    percent,
    officialPercent,
    delta,
    target,
    safeBunks: safeBunks(attended, total, target),
    mustAttend: mustAttend(attended, total, target),
    status,
  }
}

export interface Aggregate {
  courses: number
  withData: number
  attended: number
  total: number
  pending: number
  percent: number | null
  officialPercent: number | null
  safeBunks: number
  mustAttend: number
}

export function aggregate(list: CourseAttendance[], target = 0.75): Aggregate {
  let attended = 0
  let total = 0
  let pending = 0
  let officialSum = 0
  let officialWeight = 0
  let withData = 0
  for (const course of list) {
    if (!hasAttendanceData(course)) continue
    const s = statsFor(course, target)
    if (s.total > 0) withData += 1
    attended += s.attended
    total += s.total
    pending += s.pending
    if (s.officialPercent !== null && s.total > 0) {
      officialSum += s.officialPercent * s.total
      officialWeight += s.total
    }
  }
  return {
    courses: list.length,
    withData,
    attended,
    total,
    pending,
    percent: total > 0 ? (attended / total) * 100 : null,
    officialPercent: officialWeight > 0 ? officialSum / officialWeight : null,
    safeBunks: safeBunks(attended, total, target),
    mustAttend: mustAttend(attended, total, target),
  }
}

/** Preview the percentage after missing `miss` and attending `attend` classes. */
export function project(attended: number, total: number, attend: number, miss: number): number | null {
  const futureTotal = total + attend + miss
  if (futureTotal <= 0) return null
  return ((attended + attend) / futureTotal) * 100
}

export function formatPercent(value: number | null, digits = 1): string {
  if (value === null || Number.isNaN(value)) return '—'
  return `${value.toFixed(digits)}%`
}

export function thresholdLabel(target: number): string {
  return `${Math.round(target * 100)}%`
}
