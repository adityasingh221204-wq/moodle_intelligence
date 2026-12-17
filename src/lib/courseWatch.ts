/* Made By Aditya Singh */
/* Courses come from Moodle enrolment. When a new semester appears, flag the
   saved timetable so Aditya can upload the new one. */
import type { SyllabusBlock } from '../shared/types'

const KEY = 'sip:course-watch:v1'

export function detectNewCourses(previous: SyllabusBlock[], next: SyllabusBlock[]): string[] {
  if (previous.length === 0 || next.length === 0) return []
  const ids = new Set(previous.map((course) => course.courseId))
  const names = new Set(previous.map((course) => course.courseName.trim().toLowerCase()))
  const fresh = next
    .filter((course) => !ids.has(course.courseId) && !names.has(course.courseName.trim().toLowerCase()))
    .map((course) => course.courseName)
  return [...new Set(fresh)]
}

export function loadCourseWatch(): string[] {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : []
  } catch {
    return []
  }
}

export function saveCourseWatch(names: string[]): void {
  try {
    if (names.length === 0) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify(names))
  } catch {
    // Storage can be off in private mode. The live banner still shows this session.
  }
}
