/* Made By Aditya Singh */
/* Shapes shared by the Worker scraper and the React app. Nothing here is
   sample data: every field is filled from the live Moodle session. */

export type SessionStatus = 'present' | 'absent' | 'late' | 'excused' | 'unmarked'

export interface AttendanceSession {
  /** Stable key, so a diff can tell a new session from a changed one. */
  id: string
  /** ISO date-time (or date only) as reported by Moodle. */
  date: string
  /** Start time as HH:MM (24 hour), when Moodle prints one. */
  time?: string | null
  description: string
  status: SessionStatus
  /** Moodle points for this session (for example 2 / 2, 1 / 2). */
  points?: number | null
  maxPoints?: number | null
  remarks?: string | null
}

export interface CourseAttendance {
  courseId: string
  courseName: string
  sessions: AttendanceSession[]
  /** The percentage the attendance plugin prints, if it prints one. */
  officialPercent: number | null
  /** Plugin summary points/counts, when shown. */
  officialAttended: number | null
  officialTotal: number | null
  /** Link to the attendance page, for deep links. */
  sourceUrl: string | null
  /** False when Moodle has no readable attendance activity for this course. */
  available?: boolean
  /** Name of the Moodle attendance activity, when printed. */
  moodleName?: string | null
}

export type SubmissionStatus =
  | 'not-submitted'
  | 'draft'
  | 'submitted'
  | 'graded'
  | 'unknown'

export interface Assignment {
  id: string
  courseId: string
  courseName: string
  name: string
  /** ISO timestamp, or null when Moodle prints no due date. */
  dueAt: string | null
  status: SubmissionStatus
  grade: string | null
  url: string
  kind: 'assignment' | 'quiz'
}

export interface Announcement {
  id: string
  courseId: string
  courseName: string
  title: string
  /** Plain text snippet, tags removed. */
  excerpt: string
  postedAt: string | null
  author: string | null
  url: string
}

export interface Resource {
  id: string
  courseId: string
  courseName: string
  name: string
  /** Short type badge: PDF, DOCX, PPTX, XLSX, ZIP, PNG, FILE… */
  kind: string
  /** Direct pluginfile URL, or a mod/resource view.php URL resolved on download. */
  url: string
  /** Section heading printed on the course page, when Moodle shows one. */
  section?: string | null
  /** File size in bytes, when Moodle prints one. */
  size?: number | null
  /** True when url is a mod/resource view page that must be resolved first. */
  needsResolve?: boolean
}

export interface MoodleCalendarEvent {
  id: string
  title: string
  /** ISO timestamp of the start. */
  start: string
  end: string | null
  allDay: boolean
  courseName: string | null
  location: string | null
  url: string
  description: string | null
}

export interface SyllabusBlock {
  courseId: string
  courseName: string
  /** Classes per week, read from the timetable when available. */
  weeklyClasses: number | null
}

export interface MoodleSnapshot {
  fetchedAt: string
  baseUrl: string
  user: { fullName: string | null; username: string | null }
  courses: SyllabusBlock[]
  attendance: CourseAttendance[]
  assignments: Assignment[]
  announcements: Announcement[]
  resources: Resource[]
  /** Dated entries read from the Moodle calendar page (upcoming view). */
  calendarEvents: MoodleCalendarEvent[]
  /** Anything the parser could not read. Shown, not hidden. */
  warnings: string[]
}

export interface SessionState {
  authenticated: boolean
  username: string | null
  fullName: string | null
  /** Sync has never run for this browser if false. */
  lastSyncAt: string | null
}
