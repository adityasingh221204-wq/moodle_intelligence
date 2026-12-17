/* Made By Aditya Singh */
/*
  Bunk Planner maths. Built on the existing attendance sessions, target and
  uploaded timetable: safe bunks, recovery steps, batch precedence per slot and
  the cost of skipping a whole day. No invented data and no second store.
*/
import { statsFor, type AttendanceStats } from '../shared/attendance'
import type { CourseAttendance } from '../shared/types'
import {
  batchTokens,
  classMatchesBatch,
  dayOfWeek,
  minutesOf,
  sortClasses,
  DAY_NAMES,
  DAY_SHORT,
  type TimetableClass,
} from './timetable'

export const TARGET_CHOICES = [0.65, 0.75, 0.8, 0.85]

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
  if (stats.total <= 0) {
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
  'LAB', 'THEORY', 'PRACTICAL', 'TUTORIAL', 'AND', 'THE', 'OF', 'FOR', 'SESSION', 'COURSE', 'CLASS',
  'I', 'II', 'III', 'IV', 'A', 'B', 'C', 'A1', 'A2', 'A3',
])

function words(value: string): string[] {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token))
}

/** Best matching Moodle attendance course for a timetable subject name. */
export function courseForSubject(subject: string, courses: CourseAttendance[]): CourseAttendance | undefined {
  const sNorm = norm(subject)
  if (!sNorm) return undefined
  const sWords = words(subject)
  let best: { course: CourseAttendance; score: number } | null = null
  for (const course of courses) {
    const cNorm = norm(course.courseName)
    if (!cNorm) continue
    let score = 0
    if (sNorm === cNorm) score = 1000
    else if (sNorm.length >= 2 && cNorm.includes(sNorm)) score = 800 + sNorm.length
    else if (cNorm.length >= 3 && sNorm.includes(cNorm)) score = 700 + cNorm.length
    const cWords = new Set(words(course.courseName))
    const shared = sWords.filter((token) => cWords.has(token)).length
    if (shared > 0 && sWords.length > 0) {
      const ratio = shared / sWords.length
      score = Math.max(score, Math.round(100 * ratio) + shared * 12)
    }
    // "ADS" can also match "Advanced Data Structures" by its initials.
    const cWordsList = words(course.courseName).filter((token) => token.length > 1)
    const acronym = cWordsList.map((token) => token[0]).join('')
    if (acronym.length >= 2 && sWords.some((token) => token === acronym)) score = Math.max(score, 90)
    if (score > 0 && (!best || score > best.score)) best = { course, score }
  }
  return best && best.score >= 45 ? best.course : undefined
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
      if (!course) {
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
}

export function plannerCourses(attendance: CourseAttendance[], target: number): PlannerCourse[] {
  return attendance.map((course) => {
    const stats = statsFor(course, target)
    return {
      course,
      stats,
      recovery: stats.percent !== null && stats.percent < target * 100 ? recoverySteps(stats.attended, stats.total, target) : [],
    }
  })
}
