/* Made By Aditya Singh */
/*
  Bunk Planner maths. Built on the real Moodle attendance sessions, target and
  uploaded timetable: safe bunks, recovery steps, threshold requirements,
  missed days, batch precedence per slot and the cost of skipping a whole day.
  No invented data and no second attendance store.
*/
import { hasAttendanceData, statsFor, type AttendanceStats } from '../shared/attendance'
import type { AttendanceSession, CourseAttendance } from '../shared/types'
import {
  batchTokens,
  classMatchesBatch,
  dayOfWeek,
  filterClasses,
  minutesOf,
  sortClasses,
  DAY_NAMES,
  DAY_SHORT,
  type TimetableClass,
} from './timetable'

export const TARGET_CHOICES = [0.65, 0.75, 0.8, 0.85]
export const THRESHOLD_CHOICES = [0.75, 0.8]

export interface RecoveryStep {
  step: number
  attended: number
  total: number
  percent: number
  reached: boolean
}

/** Percent after attending k classes in a row, from 1 up to the recovery count. */
export function recoverySteps(attended: number, total: number, target: number): RecoveryStep[] {
  const need = needToRecover(attended, total, target)
  const out: RecoveryStep[] = []
  for (let step = 1; step <= need; step += 1) {
    const nextAttended = attended + step
    const nextTotal = total + step
    const percent = nextTotal > 0 ? (nextAttended / nextTotal) * 100 : 0
    out.push({
      step,
      attended: nextAttended,
      total: nextTotal,
      percent,
      reached: percent + 1e-9 >= target * 100,
    })
  }
  return out
}

/** Same formula as shared/attendance mustAttend; kept local so tests can compare both. */
export function needToRecover(attended: number, total: number, target: number): number {
  if (total <= 0) return 0
  const value = (target * total - attended) / (1 - target)
  return Math.max(0, Math.ceil(value - 1e-9))
}

export interface ThresholdRequirement {
  threshold: number
  percent: number | null
  below: boolean
  /** Classes to attend in a row to reach this threshold; 0 when already above. */
  mustAttend: number
  /** Classes that can still be missed at this threshold; 0 when below. */
  safeBunks: number
}

/** What it takes to reach 75% and 80% (and what is safe at each). */
export function thresholdRequirements(attended: number, total: number): ThresholdRequirement[] {
  const percent = total > 0 ? (attended / total) * 100 : null
  return THRESHOLD_CHOICES.map((threshold) => {
    const below = percent !== null && percent + 1e-9 < threshold * 100
    const must = below ? needToRecover(attended, total, threshold) : 0
    const safe = total > 0 && !below ? Math.max(0, Math.floor(((attended - threshold * total) / threshold) + 1e-9)) : 0
    return { threshold, percent, below, mustAttend: must, safeBunks: safe }
  })
}

export interface SkipEffect {
  courseId: string
  courseName: string
  skipped: number
  before: number | null
  after: number | null
  /** null when the course has no marked sessions yet. */
  safe: boolean | null
}

export function skipEffect(course: CourseAttendance, skipped: number, target: number): SkipEffect {
  const stats = statsFor(course, target)
  if (!hasAttendanceData(course) || stats.total <= 0) {
    return { courseId: course.courseId, courseName: course.courseName, skipped, before: null, after: null, safe: null }
  }
  const after = (stats.attended / (stats.total + skipped)) * 100
  return {
    courseId: course.courseId,
    courseName: course.courseName,
    skipped,
    before: stats.percent,
    after,
    safe: after + 1e-9 >= target * 100,
  }
}

function cleanBatch(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/** 2 = exact batch row, 1 = broader row (A covers A1) or unspecified, 0 = no batch row, -1 = other batch. */
export function batchStrength(rowBatch: string, chosen: string): number {
  if (!classMatchesBatch(rowBatch, chosen)) return -1
  const tokens = batchTokens(rowBatch)
  if (tokens.length === 0) return 0
  const choice = cleanBatch(chosen)
  if (choice && tokens.includes(choice)) return 2
  return 1
}

/**
 * Classes for one weekday in the chosen batch. A batch lab (A1) beats a common
 * class row (batch '') in the same time slot; the same rule drives Today.
 */
export function plannedClassesForDay(classes: TimetableClass[], chosen: string, day: number): TimetableClass[] {
  const matching = classes
    .filter((item) => item.day === day)
    .map((item) => ({ item, strength: batchStrength(item.batch, chosen) }))
    .filter((entry) => entry.strength >= 0)
  const slots = new Map<string, { item: TimetableClass; strength: number }[]>()
  for (const entry of matching) {
    const { item } = entry
    const slot = minutesOf(item.start) !== null ? `t:${item.start}` : item.period ? `p:${item.period}` : `u:${item.id}`
    const list = slots.get(slot) ?? []
    list.push(entry)
    slots.set(slot, list)
  }
  const kept: TimetableClass[] = []
  for (const list of slots.values()) {
    const best = Math.max(...list.map((entry) => entry.strength))
    // Keep every tied row. Only drop weaker rows, e.g. a common class under a lab.
    for (const entry of list) {
      if (entry.strength === best) kept.push(entry.item)
    }
  }
  return sortClasses(kept)
}

function norm(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

const STOP_WORDS = new Set([
  'LAB', 'LABS', 'LABORATORY', 'THEORY', 'PRACTICAL', 'PRACTICUM', 'TUTORIAL', 'AND', 'THE', 'OF', 'FOR', 'SESSION', 'COURSE', 'CLASS',
  'I', 'II', 'III', 'IV', 'A', 'B', 'C', 'A1', 'A2', 'A3',
])

const LAB_WORDS = /\b(lab|labs|laboratory|practical|practicum|workshop)\b/i

function words(value: string): string[] {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token))
}

function isLabName(value: string): boolean {
  return LAB_WORDS.test(value)
}

export interface CourseMatch {
  course: CourseAttendance
  score: number
  /** Short reason shown in the planner, for example "name" or "code ADS". */
  reason: string
}

/**
 * Match a timetable subject to a Moodle attendance course. Handles codes,
 * names, initials and labs: a lab subject prefers a Moodle lab course, and a
 * theory subject prefers a theory course when both exist.
 */
export function matchCourse(subject: string, courses: CourseAttendance[]): CourseMatch | null {
  const sNorm = norm(subject)
  if (!sNorm) return null
  const sWords = words(subject)
  const subjectLab = isLabName(subject)
  let best: CourseMatch | null = null
  for (const course of courses) {
    if (course.available === false) continue
    const cNorm = norm(course.courseName)
    if (!cNorm) continue
    const courseLab = isLabName(course.courseName)
    let score = 0
    let reason = ''
    if (sNorm === cNorm) {
      score = 1000
      reason = 'exact name'
    } else if (sNorm.length >= 2 && cNorm.includes(sNorm)) {
      score = 800 + sNorm.length
      reason = 'name'
    } else if (cNorm.length >= 3 && sNorm.includes(cNorm)) {
      score = 700 + cNorm.length
      reason = 'name'
    }
    const cWords = new Set(words(course.courseName))
    const shared = sWords.filter((token) => cWords.has(token))
    if (shared.length > 0 && sWords.length > 0) {
      const ratio = shared.length / sWords.length
      const wordScore = Math.round(100 * ratio) + shared.length * 12
      if (wordScore > score) {
        score = wordScore
        reason = `name ${shared.join(' ')}`
      }
    }
    // "ADS" can also match "Advanced Data Structures" by its initials.
    const cWordsList = words(course.courseName).filter((token) => token.length > 1)
    const acronym = cWordsList.map((token) => token[0]).join('')
    if (acronym.length >= 2 && sWords.some((token) => token === acronym)) {
      if (90 > score) {
        score = 90
        reason = `code ${acronym}`
      }
    }
    // A code printed in the timetable (for example CS301) may sit inside the Moodle name.
    const codeTokens = subject.toUpperCase().match(/\b[A-Z]{2,4}\d{2,4}\b/g) ?? []
    for (const code of codeTokens) {
      if (cNorm.includes(code)) {
        if (220 > score) {
          score = 220
          reason = `code ${code}`
        }
      }
    }
    if (score <= 0) continue
    // Lab preference: keep a lab subject on a lab course and theory on theory.
    if (subjectLab && courseLab) score += 40
    else if (subjectLab && !courseLab) score -= 25
    else if (!subjectLab && courseLab) score -= 15
    if (!best || score > best.score) best = { course, score, reason }
  }
  return best && best.score >= 45 ? best : null
}

/** Best matching Moodle attendance course for a timetable subject name. */
export function courseForSubject(subject: string, courses: CourseAttendance[]): CourseAttendance | undefined {
  return matchCourse(subject, courses)?.course
}

export interface SubjectMatch {
  subject: string
  classes: number
  match: CourseMatch | null
}

/** Every timetable subject in the chosen batch, with the Moodle course it matched. */
export function subjectMatches(classes: TimetableClass[], batch: string, courses: CourseAttendance[]): SubjectMatch[] {
  const map = new Map<string, { subject: string; classes: number }>()
  for (const item of filterClasses(classes, batch)) {
    const key = item.subject.trim()
    if (!key) continue
    const entry = map.get(key)
    if (entry) entry.classes += 1
    else map.set(key, { subject: key, classes: 1 })
  }
  return [...map.values()]
    .map((entry) => ({ ...entry, match: matchCourse(entry.subject, courses) }))
    .sort((a, b) => a.subject.localeCompare(b.subject))
}

export interface DayPlan {
  /** Local calendar day as YYYY-MM-DD. */
  key: string
  date: Date
  day: number
  weekday: string
  weekdayShort: string
  dateLabel: string
  classes: TimetableClass[]
  effects: SkipEffect[]
  /** Classes with no matching attendance course. */
  unmatched: number
  /** Every class mapped to a course with marked sessions, and every course stays at or above target. */
  safe: boolean
  unknown: boolean
  free: boolean
  cheapest: boolean
}

function localKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Next `days` days of classes for the chosen batch, with the % after skipping each whole day. */
export function weekPlan(
  classes: TimetableClass[],
  chosen: string,
  courses: CourseAttendance[],
  target: number,
  from: Date = new Date(),
  days = 7,
): DayPlan[] {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  const out: DayPlan[] = []
  for (let offset = 0; offset < days; offset += 1) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset)
    const day = dayOfWeek(date)
    const dayClasses = plannedClassesForDay(classes, chosen, day)
    const counts = new Map<string, { course: CourseAttendance; skipped: number }>()
    let unmatched = 0
    for (const item of dayClasses) {
      const course = courseForSubject(item.subject, courses)
      if (!course || !hasAttendanceData(course)) {
        unmatched += 1
        continue
      }
      const entry = counts.get(course.courseId)
      if (entry) entry.skipped += 1
      else counts.set(course.courseId, { course, skipped: 1 })
    }
    const effects = [...counts.values()].map(({ course, skipped }) => skipEffect(course, skipped, target))
    const free = dayClasses.length === 0
    const unknown = !free && (unmatched > 0 || effects.some((effect) => effect.safe === null))
    const safe = free ? true : !unknown && effects.every((effect) => effect.safe === true)
    out.push({
      key: localKey(date),
      date,
      day,
      weekday: DAY_NAMES[day] ?? '',
      weekdayShort: DAY_SHORT[day] ?? '',
      dateLabel: date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
      classes: dayClasses,
      effects,
      unmatched,
      safe,
      unknown,
      free,
      cheapest: false,
    })
  }
  return markCheapestDay(out)
}

/** Index of the cheapest safe day that has classes: highest worst margin after skipping. */
export function cheapestDayIndex(days: DayPlan[]): number {
  let best = -1
  let bestScore = -Infinity
  days.forEach((plan, index) => {
    if (plan.free || !plan.safe || plan.unknown) return
    const margins = plan.effects
      .filter((effect) => effect.after !== null)
      .map((effect) => effect.after ?? 0)
    if (margins.length === 0) return
    const worst = Math.min(...margins)
    const score = worst - plan.classes.length * 0.01
    if (score > bestScore) {
      bestScore = score
      best = index
    }
  })
  return best
}

export function markCheapestDay(days: DayPlan[]): DayPlan[] {
  const index = cheapestDayIndex(days)
  return days.map((plan, i) => ({ ...plan, cheapest: i === index }))
}

export interface PlannerCourse {
  course: CourseAttendance
  stats: AttendanceStats
  recovery: RecoveryStep[]
  thresholds: ThresholdRequirement[]
  hasData: boolean
}

export function plannerCourses(attendance: CourseAttendance[], target: number): PlannerCourse[] {
  return attendance.map((course) => {
    const stats = statsFor(course, target)
    const hasData = hasAttendanceData(course)
    return {
      course,
      stats,
      recovery: hasData && stats.percent !== null && stats.percent < target * 100 ? recoverySteps(stats.attended, stats.total, target) : [],
      thresholds: thresholdRequirements(stats.attended, stats.total),
      hasData,
    }
  })
}

export interface MissedEntry {
  id: string
  courseId: string
  courseName: string
  time: string | null
  status: AttendanceSession['status']
  description: string
}

export interface MissedDay {
  /** Local calendar day as YYYY-MM-DD. */
  key: string
  date: Date
  label: string
  entries: MissedEntry[]
}

function timeOfSession(session: AttendanceSession): string | null {
  if (session.time) return session.time
  const parsed = new Date(session.date)
  if (Number.isNaN(parsed.getTime())) return null
  // Date-only ISO strings land at midnight UTC; only show a time when one was printed.
  if (/T00:00:00(\.000)?Z?$/.test(session.date)) return null
  return `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`
}

/** Days with absent, late or excused sessions, newest first, grouped by local date. */
export function missedDays(attendance: CourseAttendance[]): MissedDay[] {
  const groups = new Map<string, MissedDay>()
  for (const course of attendance) {
    if (course.available === false) continue
    for (const session of course.sessions) {
      if (session.id.startsWith('mark:')) continue
      if (session.status !== 'absent' && session.status !== 'late' && session.status !== 'excused') continue
      const date = new Date(session.date)
      if (Number.isNaN(date.getTime())) continue
      const key = localKey(date)
      let group = groups.get(key)
      if (!group) {
        group = {
          key,
          date: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
          label: date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
          entries: [],
        }
        groups.set(key, group)
      }
      group.entries.push({
        id: `${course.courseId}:${session.id}`,
        courseId: course.courseId,
        courseName: course.courseName,
        time: timeOfSession(session),
        status: session.status,
        description: session.description,
      })
    }
  }
  return [...groups.values()]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .map((group) => ({
      ...group,
      entries: group.entries.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.courseName.localeCompare(b.courseName)),
    }))
}
