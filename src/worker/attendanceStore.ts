/* Made By Aditya Singh */
/*
  Server-side attendance history, one row per Moodle user (PRN) in Postgres.
  A sync saves the merged Moodle attendance so it survives app restarts and is
  available on every device. If Moodle is down or an attendance page changes
  shape, the last good numbers for that course stay in place.
*/
import type { CourseAttendance } from '../shared/types'
import { hasAttendanceData } from '../shared/attendance'
import { DatabaseUnavailable, withAlertsClient } from './db'

export interface SavedAttendance {
  attendance: CourseAttendance[]
  fetchedAt: string | null
}

export interface MergeResult {
  attendance: CourseAttendance[]
  /** Courses where the fresh scrape had no data, so last good numbers were kept. */
  keptPrevious: string[]
}

/**
 * Merge a fresh scrape with the last saved attendance. A course with readable
 * Moodle data replaces the old row. A course with no data (page missing or
 * changed shape) keeps its last good row. New courses with no data are kept as
 * "not on Moodle yet" placeholders so the planner can show a clean fallback.
 */
export function mergeAttendance(previous: CourseAttendance[], incoming: CourseAttendance[]): MergeResult {
  const prevById = new Map(previous.map((course) => [course.courseId, course]))
  const incomingIds = new Set(incoming.map((course) => course.courseId))
  const keptPrevious: string[] = []
  const merged: CourseAttendance[] = incoming.map((course) => {
    const older = prevById.get(course.courseId)
    if (!older || !hasAttendanceData(older)) return course
    if (hasAttendanceData(course)) {
      // A summary-only page (shape changed) keeps the last good session rows.
      if (course.sessions.length === 0 && older.sessions.length > 0) {
        return { ...course, sessions: older.sessions }
      }
      return course
    }
    keptPrevious.push(course.courseName)
    return older
  })
  // Keep previous courses that this scrape did not visit at all (time budget).
  for (const older of previous) {
    if (!incomingIds.has(older.courseId) && hasAttendanceData(older)) {
      merged.push(older)
    }
  }
  return { attendance: merged, keptPrevious }
}

function emptyToNull(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null
}

export async function loadSavedAttendance(username: string, binding?: string): Promise<SavedAttendance> {
  const key = username.trim().toLowerCase()
  if (!key) return { attendance: [], fetchedAt: null }
  return withAlertsClient(binding, async (client) => {
    const result = await client.query(
      `select payload, fetched_at from attendance_cache where username = $1`,
      [key],
    )
    const row = result.rows[0] as { payload?: { attendance?: unknown } | null; fetched_at?: string | Date | null } | undefined
    if (!row) return { attendance: [], fetchedAt: null }
    const raw = row.payload?.attendance
    const attendance = Array.isArray(raw) ? (raw as CourseAttendance[]).filter((item) => item && typeof item.courseId === 'string') : []
    const fetchedAt = row.fetched_at instanceof Date ? row.fetched_at.toISOString() : emptyToNull(row.fetched_at)
    return { attendance, fetchedAt }
  })
}

export async function saveAttendance(
  username: string,
  attendance: CourseAttendance[],
  fetchedAt: string,
  binding?: string,
): Promise<void> {
  const key = username.trim().toLowerCase()
  if (!key) return
  await withAlertsClient(binding, async (client) => {
    await client.query(
      `insert into attendance_cache (username, payload, fetched_at, updated_at)
            values ($1, $2::jsonb, $3::timestamptz, now())
       on conflict (username) do update
            set payload = excluded.payload,
                fetched_at = excluded.fetched_at,
                updated_at = now()`,
      [key, JSON.stringify({ attendance }), fetchedAt],
    )
  })
}

export function isDatabaseUnavailable(error: unknown): boolean {
  return error instanceof DatabaseUnavailable
}
