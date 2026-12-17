/*
  Made By Aditya Singh
  Old v2.4 manual class marks (attended / bunked / cancelled) are no longer
  used. Attendance is read-only from Moodle now. Old `mark:` sessions that are
  still inside a cached snapshot are ignored and removed on load and sync, so
  they can never change a percentage again.
*/
import type { AttendanceSession, MoodleSnapshot } from '../shared/types'

export const MARK_PREFIX = 'mark:'

export function isLocalMark(session: AttendanceSession): boolean {
  return session.id.startsWith(MARK_PREFIX)
}

/** Drop every old manual mark from a snapshot. Returns the same object when none exist. */
export function stripManualMarks(snapshot: MoodleSnapshot): MoodleSnapshot {
  let changed = false
  const attendance = snapshot.attendance.map((course) => {
    if (!course.sessions.some(isLocalMark)) return course
    changed = true
    return { ...course, sessions: course.sessions.filter((session) => !isLocalMark(session)) }
  })
  return changed ? { ...snapshot, attendance } : snapshot
}
