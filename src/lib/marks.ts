/*
  Made By Aditya Singh
  Local class marks (attended / bunked / cancelled) stored as sessions inside
  the existing cached Moodle snapshot. They survive a sync and update Today,
  Attendance and the Bunk Planner from one source.
*/
import type { AttendanceSession, MoodleSnapshot, SessionStatus } from '../shared/types'

export const MARK_PREFIX = 'mark:'

export type MarkChoice = 'attended' | 'bunked' | 'cancelled'

export const MARK_STATUS: Record<MarkChoice, SessionStatus> = {
  attended: 'present',
  bunked: 'absent',
  cancelled: 'excused',
}

export interface NewMark {
  courseId: string
  status: SessionStatus
  id: string
  date: string
  description: string
}

export function isLocalMark(session: AttendanceSession): boolean {
  return session.id.startsWith(MARK_PREFIX)
}

export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Add or replace one manual session in the existing snapshot. */
export function applyMark(snapshot: MoodleSnapshot, mark: NewMark): MoodleSnapshot {
  const attendance = snapshot.attendance.map((course) => {
    if (course.courseId !== mark.courseId) return course
    const next: AttendanceSession = {
      id: mark.id,
      date: mark.date,
      description: mark.description,
      status: mark.status,
    }
    const exists = course.sessions.some((session) => session.id === mark.id)
    const sessions = exists
      ? course.sessions.map((session) => (session.id === mark.id ? next : session))
      : [...course.sessions, next]
    sessions.sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
    return { ...course, sessions }
  })
  return { ...snapshot, attendance }
}

/**
 * Keep local marks when a fresh Moodle snapshot arrives. Without this, the next
 * sync would erase the student's own attended / bunked / cancelled marks.
 */
export function mergeManualSessions(incoming: MoodleSnapshot, previous: MoodleSnapshot | null): MoodleSnapshot {
  if (!previous) return incoming
  const previousById = new Map(previous.attendance.map((course) => [course.courseId, course]))
  let changed = false
  const attendance = incoming.attendance.map((course) => {
    const older = previousById.get(course.courseId)
    if (!older) return course
    const local = older.sessions.filter(isLocalMark)
    if (local.length === 0) return course
    const existing = new Set(course.sessions.map((session) => session.id))
    const missing = local.filter((session) => !existing.has(session.id))
    if (missing.length === 0) return course
    changed = true
    const sessions = [...course.sessions, ...missing].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
    return { ...course, sessions }
  })
  // Keep a course that only exists because the student marked it locally.
  const incomingIds = new Set(attendance.map((course) => course.courseId))
  for (const course of previous.attendance) {
    if (!incomingIds.has(course.courseId) && course.sessions.some(isLocalMark)) {
      attendance.push(course)
      changed = true
    }
  }
  return changed ? { ...incoming, attendance } : incoming
}
