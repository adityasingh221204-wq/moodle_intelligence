/* Made By Aditya Singh */
/* Weekly timetable model, sheet parser and "today" logic.

   The timetable comes from two places:
     - a .csv / .xlsx sheet the student uploads (parsed in the browser), and
     - entries the Worker reads from the Moodle calendar.

   Nothing here invents a class. Every row comes from the uploaded sheet or a
   manual add. Rows without a batch apply to every batch; rows tagged with
   another batch stay hidden. The timetable lives in this device's browser
   storage, next to the profile and the events you add yourself. */

export type SheetFormat = 'list' | 'day-grid' | 'period-grid' | 'block-grid'

export interface TimetableClass {
  id: string
  /** 0 = Monday … 6 = Sunday. */
  day: number
  /** Local 24-hour "HH:MM", or '' when the sheet gives only a period. */
  start: string
  /** Local 24-hour "HH:MM", or ''. */
  end: string
  /** Period number or label as the sheet prints it, e.g. "P2" or "3". */
  period: string
  subject: string
  teacher: string
  room: string
  /** '' = applies to every batch. */
  batch: string
  source: 'sheet' | 'manual'
}

export interface TimetableStore {
  classes: TimetableClass[]
  /** The batch the student picked. '' = not picked yet. */
  batch: string
  sheetName: string
  uploadedAt: string | null
  format: SheetFormat | null
}

export type ParseOk = {
  ok: true
  classes: TimetableClass[]
  /** A sheet-level batch (from a "Batch | A1" row), if the sheet has one. */
  sheetBatch: string
  format: SheetFormat
  warnings: string[]
}

export type ParseResult = ParseOk | { ok: false; errors: string[] }

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const STANDARD_BATCHES = ['A', 'B', 'C', 'A1', 'A2', 'A3']
export const DEFAULT_CLASS_MINUTES = 60

/* ------------------------------- days ---------------------------------- */

export function dayIndex(value: string, allowNumeric = false): number | null {
  const text = value.trim().toLowerCase().replace(/\(.*?\)/g, ' ').trim()
  if (!text) return null
  if (/^(mon|monday)\b/.test(text)) return 0
  if (/^(tue|tues|tuesday)\b/.test(text)) return 1
  if (/^(wed|weds|wednesday)\b/.test(text)) return 2
  if (/^(thu|thur|thurs|thursday)\b/.test(text)) return 3
  if (/^(fri|friday)\b/.test(text)) return 4
  if (/^(sat|saturday)\b/.test(text)) return 5
  if (/^(sun|sunday)\b/.test(text)) return 6
  if (allowNumeric) {
    const day = /^day\s*([1-7])$/.exec(text) ?? /^([1-7])$/.exec(text)
    if (day) return Number(day[1]) - 1
  }
  return null
}

/* ------------------------------- time ---------------------------------- */

/** Turn one time like "9:00", "09:00 AM", "9.30", "2" or "2 pm" into "HH:MM". */
export function parseTimeValue(raw: string): string | null {
  let text = raw.trim().toLowerCase()
  if (!text) return null
  text = text.replace(/(\d)\.(\d{2})(?!\d)/g, '$1:$2').replace(/\s+/g, ' ')
  text = text.replace(/(\d)\s*([ap])\.?\s*m\.?$/g, '$1 $2m')
  const match = /^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm)?$/.exec(text)
  if (!match) return null
  let hour = Number(match[1])
  const minute = Number(match[2] ?? 0)
  const mer = match[3]
  if (minute > 59) return null
  if (mer === 'am') {
    if (hour < 1 || hour > 12) return null
    if (hour === 12) hour = 0
  } else if (mer === 'pm') {
    if (hour < 1 || hour > 12) return null
    if (hour < 12) hour += 12
  } else {
    if (hour > 23) return null
    // A bare 1–6 on a college timetable means afternoon (13:00–18:00).
    // 7–23 stay as written; write "7:00 am" for an early morning class.
    if (hour >= 1 && hour <= 6) hour += 12
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/** Turn "9:00-10:00", "9 am – 10 am", "9 to 10" or "09:00:00 - 10:00:00" into a range. */
export function parseTimeRange(raw: string): { start: string; end: string } | null {
  const text = raw
    .trim()
    .replace(/[–—]/g, '-')
    .replace(/\s+(?:to|till|until)\s+/gi, ' - ')
  if (!text.includes('-')) return null
  const match = /^(.+?)\s*-\s*(.+)$/.exec(text)
  if (!match) return null
  const start = parseTimeValue(match[1])
  const end = parseTimeValue(match[2])
  if (!start || !end) return null
  return { start, end }
}

export function looksLikePeriod(value: string): boolean {
  const text = value.trim().toLowerCase()
  if (!text) return false
  return /^(p\.?\s*\d+[a-z]?|period\s*\d+|hour\s*\d+|h\.?\s*\d+|slot\s*\d+|lecture\s*\d+|\d{1,2}(st|nd|rd|th)?)$/.test(
    text,
  )
}

export function minutesOf(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm)
  if (!match) return null
  const minutes = Number(match[1]) * 60 + Number(match[2])
  return minutes >= 0 && minutes < 24 * 60 ? minutes : null
}

function periodNumber(period: string): number | null {
  const match = /(\d{1,2})/.exec(period)
  return match ? Number(match[1]) : null
}

/* ------------------------------ batches -------------------------------- */

/** Normalise a batch token: "a-1" → "A1", "b 2" → "B2". */
function cleanToken(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function batchTokens(batch: string): string[] {
  return batch
    .split(/[,/&|]+|\s+and\s+|\s+/i)
    .map(cleanToken)
    .filter(Boolean)
}

/** Does a class row (batch '' = everyone) belong to the chosen batch? */
export function classMatchesBatch(rowBatch: string, chosen: string): boolean {
  const tokens = batchTokens(rowBatch)
  if (tokens.length === 0) return true
  const choice = cleanToken(chosen)
  if (!choice) return true
  return tokens.some((token) => {
    if (token === choice) return true
    // A row for batch "A" also covers "A1", "A2", "A3"…
    return choice.startsWith(token) && choice.length > token.length && /^\d+$/.test(choice.slice(token.length))
  })
}

export function filterClasses(classes: TimetableClass[], chosen: string): TimetableClass[] {
  return classes.filter((item) => classMatchesBatch(item.batch, chosen))
}

/** Batch chips: only the batches present in this sheet, in natural order. */
export function batchOptions(classes: TimetableClass[], chosen = ''): string[] {
  const present = new Set<string>()
  for (const item of classes) {
    for (const token of batchTokens(item.batch)) present.add(token)
  }
  const picked = cleanToken(chosen)
  if (picked) present.add(picked)
  return [...present].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
}

/** The batch to keep after an upload: the old choice if valid, else the sheet's own batch. */
export function defaultBatch(classes: TimetableClass[], sheetBatch: string, previous: string): string {
  const counts = new Map<string, number>()
  for (const item of classes) {
    for (const token of batchTokens(item.batch)) counts.set(token, (counts.get(token) ?? 0) + 1)
  }
  const present = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const prev = cleanToken(previous)
  if (prev && (counts.has(prev) || present.length === 0)) return prev
  if (sheetBatch) return cleanToken(sheetBatch)
  if (present.length > 0) return present[0][0]
  return prev
}

/* --------------------------- faculty names ------------------------------ */

/**
 * Names already confirmed from the SIT master sheet. The sheet's own
 * Subjects/Faculty table has the full list for every code; these four cover
 * the TY-A fixture and sheets that do not print the table.
 */
export const KNOWN_FACULTY: Record<string, string> = {
  MAG: 'Mr. Mayur Gaikwad',
  HRA: 'Mr. Harshad Raut',
  TAA: 'Dr. Tanveer Ahmed',
  ADS: 'Dr. Aditi Saxena',
}

function tidyName(value: string): string {
  return value.replace(/\s+/g, ' ').replace(/^[,;:\-\s]+|[,;:\-\s]+$/g, '').trim()
}

/**
 * Read the faculty name table from a sheet. Two shapes are common:
 *   "Dr. Aditi Saxena (ADS)" under a Faculty column, and
 *   "Mr. Harshad Raut (HRA)" anywhere as a title + name + code.
 * Subject cells like "Service Learning (SL)" are ignored because they have
 * no title and are not in a Faculty column.
 */
export function extractFacultyMap(rawRows: string[][]): Record<string, string> {
  const map: Record<string, string> = {}
  const facultyCols = new Set<number>()
  const titled = /\b((?:Mr|Mrs|Ms|Dr|Prof|Shri|Smt)\.?\s+[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){0,5})\s*\(([A-Z]{2,6})\)/gi
  const plain = /^([A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){1,5})\s*\(([A-Z]{2,6})\)$/
  const codeFirst = /^([A-Z]{2,6})\s*[-:]\s*(.+)$/

  for (const rawRow of rawRows) {
    const row = Array.isArray(rawRow) ? rawRow : []
    row.forEach((cell, col) => {
      if (fieldForHeader(String(cell ?? '')) === 'teacher') facultyCols.add(col)
    })
    row.forEach((cell, col) => {
      const value = tidyName(String(cell ?? ''))
      if (!value) return
      let match: RegExpExecArray | null
      titled.lastIndex = 0
      while ((match = titled.exec(value))) {
        const name = tidyName(match[1])
        const code = match[2].toUpperCase()
        if (name && !map[code]) map[code] = name
      }
      const paren = plain.exec(value)
      if (paren && facultyCols.has(col)) {
        const name = tidyName(paren[1])
        const code = paren[2].toUpperCase()
        if (name && !map[code]) map[code] = name
      }
      const first = codeFirst.exec(value)
      if (first && (facultyCols.has(col) || /\b(?:Mr|Mrs|Ms|Dr|Prof|Shri|Smt)\.?\s/i.test(first[2]))) {
        const code = first[1].toUpperCase()
        const name = tidyName(first[2])
        if (name && !map[code]) map[code] = name
      }
    })
  }
  return map
}

/** Turn a teacher code into the full name when the sheet or fallback has it. */
export function resolveFacultyName(teacher: string, map: Record<string, string> = {}): string {
  const raw = tidyName(teacher)
  if (!raw) return ''
  if (raw.includes('/')) {
    const parts = raw.split('/').map((part) => part.trim()).filter(Boolean)
    if (parts.length > 1) {
      return parts
        .map((part) => {
          const code = part.toUpperCase()
          return map[code] ?? KNOWN_FACULTY[code] ?? part
        })
        .join(' / ')
    }
  }
  const code = raw.toUpperCase()
  return map[code] ?? KNOWN_FACULTY[code] ?? raw
}

/** Apply a faculty map to parsed classes. */
export function applyFaculty(classes: TimetableClass[], map: Record<string, string> = {}): TimetableClass[] {
  return classes.map((item) => {
    const teacher = resolveFacultyName(item.teacher, map)
    return teacher === item.teacher ? item : { ...item, teacher }
  })
}

/* --------------------------- subject names ------------------------------ */

const MINOR_NAME_WORDS = new Set(['a', 'an', 'and', 'for', 'of', 'in', 'on', 'the', 'to', 'with'])
const ROMAN_NUMBER = /^(?:i|ii|iii|iv|v|vi|vii|viii|ix|x)$/i

function subjectKey(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/** Short codes for a full subject name: "Computer Vision" → CV, "Computer Vision Lab" → CVL, CVLAB. */
function subjectNameVariants(name: string): string[] {
  const cleaned = name.replace(/\(.*?\)/g, ' ').replace(/[^A-Za-z0-9\s-]/g, ' ').trim()
  const words = cleaned
    .split(/[\s-]+/)
    .filter(Boolean)
    .filter((word) => !MINOR_NAME_WORDS.has(word.toLowerCase()) && !ROMAN_NUMBER.test(word))
  if (words.length === 0) return []
  const initial = (word: string) => (/^[A-Z]{2,4}$/.test(word) ? word : word[0])
  const variants = new Set<string>()
  variants.add(words.map(initial).join('').toUpperCase())
  if (words.length >= 2 && /^lab$/i.test(words[words.length - 1])) {
    variants.add((words.slice(0, -1).map(initial).join('') + 'Lab').toUpperCase())
  }
  return [...variants].filter(Boolean)
}

/**
 * Read subject codes and full names from a sheet's Subject / Faculty / Credits
 * table. Handles both "Computer Vision (CV)" and plain names like "Computer Vision".
 */
export function extractSubjectMap(rawRows: string[][]): Record<string, string> {
  const rows = rawRows.map((row) => (Array.isArray(row) ? row.map((cell) => tidyName(String(cell ?? ''))) : []))
  const map: Record<string, string> = {}
  const add = (code: string, name: string) => {
    const key = subjectKey(code)
    if (key && name && !map[key]) map[key] = name
  }
  let headerIndex = -1
  const subjectCols = new Set<number>()
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index] ?? []
    let found = false
    row.forEach((cell, col) => {
      if (fieldForHeader(cell) === 'subject') {
        subjectCols.add(col)
        found = true
      }
    })
    if (found) {
      headerIndex = index
      break
    }
  }
  if (headerIndex < 0 || subjectCols.size === 0) return map
  for (let index = headerIndex + 1; index < rows.length; index += 1) {
    const row = rows[index] ?? []
    const values = [...new Set([...subjectCols].map((col) => row[col] ?? '').filter(Boolean))]
    if (values.length === 0) continue
    let stop = false
    for (const value of values) {
      if (/^(?:lab and classroom|lab code|classroom|departmental timetable|institute timetable|hod|deputy director)\b/i.test(value)) {
        stop = true
        break
      }
      const paren = /^(.+?)\s*\(([A-Za-z][A-Za-z0-9 .-]{0,15})\)\s*$/.exec(value)
      if (paren && !/^(?:Mr|Mrs|Ms|Dr|Prof)\.?\s/i.test(paren[1])) {
        const name = tidyName(paren[1])
        const code = tidyName(paren[2])
        add(code, name)
        for (const variant of subjectNameVariants(name)) add(variant, name)
      } else {
        for (const variant of subjectNameVariants(value)) add(variant, value)
      }
    }
    if (stop) break
  }
  return map
}

/** Turn a subject code into the sheet's full name when the table has it. A numbered code keeps its number. */
export function resolveSubjectName(subject: string, map: Record<string, string> = {}): string {
  const raw = tidyName(subject)
  if (!raw) return ''
  const direct = map[subjectKey(raw)]
  if (direct) return direct
  const numbered = /^(.+?)[\s-]+(\d{1,2})$/.exec(raw)
  if (numbered) {
    const full = map[subjectKey(numbered[1])]
    if (full) return `${full}-${numbered[2]}`
  }
  return raw
}

/** Apply a subject map to parsed classes. */
export function applySubjects(classes: TimetableClass[], map: Record<string, string> = {}): TimetableClass[] {
  return classes.map((item) => {
    const subject = resolveSubjectName(item.subject, map).slice(0, 120)
    return subject === item.subject ? item : { ...item, subject }
  })
}

/* ---------------------------- sorting / today -------------------------- */

export function classSortValue(item: TimetableClass): number {
  const start = minutesOf(item.start)
  if (start !== null) return start
  const period = periodNumber(item.period)
  if (period !== null) return 10_000 + period * 10
  return 20_000
}

export function sortClasses(list: TimetableClass[]): TimetableClass[] {
  return [...list].sort((a, b) => {
    const delta = classSortValue(a) - classSortValue(b)
    if (delta !== 0) return delta
    return a.subject.localeCompare(b.subject)
  })
}

export function dayOfWeek(date: Date): number {
  return (date.getDay() + 6) % 7
}

/** Minutes since midnight when the class ends, or null when no time is known. */
export function classEndMinutes(item: TimetableClass): number | null {
  const end = minutesOf(item.end)
  if (end !== null) return end
  const start = minutesOf(item.start)
  return start === null ? null : start + DEFAULT_CLASS_MINUTES
}

export function isClassRunning(item: TimetableClass, now = new Date()): boolean {
  const start = minutesOf(item.start)
  const end = classEndMinutes(item)
  if (start === null || end === null) return false
  const minutes = now.getHours() * 60 + now.getMinutes()
  return minutes >= start && minutes < end
}

export interface TodaySchedule {
  /** Today's classes for the chosen batch, in order. */
  today: TimetableClass[]
  /** The class running now or the next one later today. */
  next: TimetableClass | null
  /** True when `next` is running right now. */
  nextIsNow: boolean
  /** Today's classes after `next`. */
  rest: TimetableClass[]
  /** First class on the next day that has any (after the last class today). */
  nextDayFirst: TimetableClass | null
  nextDayOffset: number | null
  nextDayLabel: string
  nextDayClasses: TimetableClass[]
}

export function todaySchedule(classes: TimetableClass[], chosen: string, now = new Date()): TodaySchedule {
  const filtered = filterClasses(classes, chosen)
  const todayIdx = dayOfWeek(now)
  const today = sortClasses(filtered.filter((item) => item.day === todayIdx))
  const minutes = now.getHours() * 60 + now.getMinutes()
  const ended = (item: TimetableClass) => {
    const end = classEndMinutes(item)
    return end !== null && minutes >= end
  }
  const nextIndex = today.findIndex((item) => !ended(item))
  const next = nextIndex >= 0 ? today[nextIndex] : null
  const rest = nextIndex >= 0 ? today.slice(nextIndex + 1) : []
  const nextIsNow = next ? isClassRunning(next, now) : false

  let nextDayFirst: TimetableClass | null = null
  let nextDayOffset: number | null = null
  let nextDayLabel = ''
  let nextDayClasses: TimetableClass[] = []
  for (let offset = 1; offset <= 7; offset += 1) {
    const day = (todayIdx + offset) % 7
    const list = sortClasses(filtered.filter((item) => item.day === day))
    if (list.length > 0) {
      nextDayFirst = list[0]
      nextDayOffset = offset
      nextDayLabel = offset === 1 ? 'Tomorrow' : DAY_NAMES[day]
      nextDayClasses = list
      break
    }
  }

  return { today, next, nextIsNow, rest, nextDayFirst, nextDayOffset, nextDayLabel, nextDayClasses }
}

/* Display-only clock format. Stored times stay 24-hour, so alerts never change. */
export type DisplayClock = '24' | '12'

function displayTime(hhmm: string, format: DisplayClock): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!match || format !== '12') return hhmm
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return hhmm
  const hour12 = hours % 12 || 12
  return `${String(hour12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'am' : 'pm'}`
}

/** Short label for one class: the time range if known, else the period, else "". */
export function classTimeLabel(item: TimetableClass, format: DisplayClock = '24'): string {
  if (item.start && item.end) return `${displayTime(item.start, format)} – ${displayTime(item.end, format)}`
  if (item.start) return displayTime(item.start, format)
  if (item.period) {
    return looksLikePeriod(item.period) && /^[a-z]/i.test(item.period) && !/^h(ou)?r/i.test(item.period)
      ? item.period.toUpperCase()
      : item.period
  }
  return ''
}

/** A readable description for the Today card: "9:00 – 10:00" or "Period P2" or "Time not set". */
export function classWhenText(item: TimetableClass, format: DisplayClock = '24'): string {
  if (item.start && item.end) return `${displayTime(item.start, format)} – ${displayTime(item.end, format)}`
  if (item.start) return displayTime(item.start, format)
  if (item.period) return looksLikePeriod(item.period) ? `Period ${item.period.toUpperCase()}` : item.period
  return 'Time not set'
}

/* ----------------------- weekly calendar instances --------------------- */

export interface TimetableInstance {
  cls: TimetableClass
  start: Date
  end: Date | null
  allDay: boolean
}

/** Every weekly instance of the chosen batch's classes inside a window. */
export function timetableInstances(
  classes: TimetableClass[],
  chosen: string,
  options: { from?: Date; to?: Date } = {},
): TimetableInstance[] {
  const now = new Date()
  const from = options.from ?? new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const to = options.to ?? new Date(now.getFullYear(), now.getMonth() + 4, 0, 23, 59, 59)
  if (to.getTime() < from.getTime()) return []
  const startDay = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  const out: TimetableInstance[] = []
  const firstIdx = dayOfWeek(startDay)

  for (const item of sortClasses(filterClasses(classes, chosen))) {
    const offset = (item.day - firstIdx + 7) % 7
    const cursor = new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate() + offset)
    const startMinutes = minutesOf(item.start)
    const endMinutes = minutesOf(item.end)
    while (cursor.getTime() <= to.getTime()) {
      if (cursor.getTime() >= from.getTime()) {
        if (startMinutes !== null) {
          const start = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 0, startMinutes)
          const endAt = endMinutes ?? startMinutes + DEFAULT_CLASS_MINUTES
          const end = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 0, endAt)
          out.push({ cls: item, start, end, allDay: false })
        } else {
          const noon = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 12, 0)
          out.push({ cls: item, start: noon, end: null, allDay: true })
        }
        if (out.length >= 2000) return out
      }
      cursor.setDate(cursor.getDate() + 7)
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime())
}

/* ------------------------------- storage ------------------------------- */

const KEY = 'sip:timetable:v1'

export function newClassId(): string {
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function emptyTimetable(): TimetableStore {
  return { classes: [], batch: '', sheetName: '', uploadedAt: null, format: null }
}

function text(value: unknown, limit: number): string {
  return typeof value === 'string' ? value.trim().slice(0, limit) : ''
}

function cleanClass(raw: unknown): TimetableClass | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const subject = text(item.subject, 120)
  const day = typeof item.day === 'number' && Number.isInteger(item.day) && item.day >= 0 && item.day <= 6 ? item.day : null
  if (!subject || day === null) return null
  const start = text(item.start, 5)
  const end = text(item.end, 5)
  return {
    id: text(item.id, 48) || newClassId(),
    day,
    start: /^\d{2}:\d{2}$/.test(start) ? start : '',
    end: /^\d{2}:\d{2}$/.test(end) ? end : '',
    period: text(item.period, 24),
    subject,
    teacher: text(item.teacher, 80),
    room: text(item.room, 80),
    batch: text(item.batch, 40),
    source: item.source === 'manual' ? 'manual' : 'sheet',
  }
}

export function loadTimetable(): TimetableStore {
  if (typeof localStorage === 'undefined') return emptyTimetable()
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptyTimetable()
    const parsed = JSON.parse(raw) as Partial<TimetableStore>
    const classes = Array.isArray(parsed.classes)
      ? parsed.classes.map(cleanClass).filter((item): item is TimetableClass => item !== null).slice(0, 500)
      : []
    const format =
      parsed.format === 'list' || parsed.format === 'day-grid' || parsed.format === 'period-grid' || parsed.format === 'block-grid'
        ? parsed.format
        : null
    return {
      classes,
      batch: text(parsed.batch, 40),
      sheetName: text(parsed.sheetName, 120),
      uploadedAt: text(parsed.uploadedAt, 40) || null,
      format,
    }
  } catch {
    return emptyTimetable()
  }
}

export function saveTimetable(store: TimetableStore): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...store, classes: store.classes.slice(0, 500) }))
  } catch {
    /* full or blocked storage: keep the timetable in memory for this visit */
  }
}

export function upsertClass(store: TimetableStore, item: TimetableClass): TimetableStore {
  const exists = store.classes.some((entry) => entry.id === item.id)
  const classes = exists ? store.classes.map((entry) => (entry.id === item.id ? item : entry)) : [...store.classes, item]
  return { ...store, classes: sortClasses(classes) }
}

export function removeClass(store: TimetableStore, id: string): TimetableStore {
  return { ...store, classes: store.classes.filter((entry) => entry.id !== id) }
}

/* ------------------------------ raw cells ------------------------------ */

function cleanCell(value: string): string {
  return value.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim()
}

function headerText(value: string): string {
  return cleanCell(value)
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[_/\\-]+/g, ' ')
    .replace(/[:.#]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

type Field = 'day' | 'start' | 'end' | 'time' | 'period' | 'subject' | 'teacher' | 'room' | 'batch'

const ALIASES: Record<Field, string[]> = {
  day: ['day', 'days', 'weekday', 'weekdays'],
  start: ['start', 'start time', 'starts', 'from', 'from time', 'begin', 'begin time', 'begins', 'start at'],
  end: ['end', 'end time', 'ends', 'to', 'to time', 'finish', 'finishes', 'till', 'until', 'end at'],
  time: ['time', 'timing', 'time slot', 'slot time', 'time range', 'class time', 'class timing', 'lecture time'],
  period: [
    'period',
    'periods',
    'period no',
    'period number',
    'p',
    'hour',
    'hours',
    'hour no',
    'hour number',
    'hrs',
    'lecture',
    'lecture no',
    'slot',
    'slot no',
    'period slot',
    'period number slot',
  ],
  subject: [
    'subject',
    'subjects',
    'course',
    'courses',
    'subject name',
    'course name',
    'subject course',
    'course subject',
    'class',
    'class name',
    'topic',
    'paper',
    'module',
    'title',
  ],
  teacher: [
    'teacher',
    'teachers',
    'faculty',
    'faculty name',
    'professor',
    'prof',
    'prof name',
    'staff',
    'teacher name',
    'faculty member',
    'mentor',
    'class teacher',
    'instructor',
    'faculty teacher',
    'taught by',
    'resource person',
  ],
  room: ['room', 'room no', 'room number', 'room name', 'location', 'venue', 'classroom', 'class room', 'hall', 'lab', 'place', 'room location'],
  batch: ['batch', 'batches', 'section', 'sec', 'group', 'sub batch', 'subbatch', 'sub group', 'div', 'division', 'batch section', 'section batch', 'group batch'],
}

function fieldForHeader(value: string): Field | null {
  const head = headerText(value)
  if (!head) return null
  for (const field of Object.keys(ALIASES) as Field[]) {
    if (ALIASES[field].includes(head)) return field
  }
  if (/^(day|weekday)\b/.test(head)) return 'day'
  if (/teacher|faculty|professor|\bprof\b|mentor|instructor/.test(head)) return 'teacher'
  if (/batch|section|division|\bdiv\b|\bgroup\b/.test(head)) return 'batch'
  if (/room|location|venue|classroom|class room|\bhall\b|\blab\b/.test(head)) return 'room'
  if (/subject|course|topic|paper|module/.test(head)) return 'subject'
  if (/^(start|from|begin)\b/.test(head)) return 'start'
  if (/^(end|to|till|until|finish)\b/.test(head)) return 'end'
  if (/period|slot|hour|lecture|^p$/.test(head)) return 'period'
  if (/time/.test(head)) return 'time'
  return null
}

function columnLetter(index: number): string {
  let n = index
  let out = ''
  do {
    out = String.fromCharCode(65 + (n % 26)) + out
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return out
}

function hasField(columns: Partial<Record<Field, number>>, field: Field): boolean {
  return columns[field] !== undefined
}

interface HeaderInfo {
  index: number
  row: string[]
  columns: Partial<Record<Field, number>>
  dayCols: { col: number; day: number }[]
  periodCols: { col: number; header: string }[]
  kind: SheetFormat
  labelCol?: number
}

function looksLikePeriodHeader(value: string): boolean {
  const head = cleanCell(value)
  if (!head) return false
  if (fieldForHeader(head) === 'period' || fieldForHeader(head) === 'time') return true
  if (parseTimeRange(head)) return true
  return /^(p\.?\s*\d+[a-z]?|period\s*\d+|hour\s*\d+|slot\s*\d+|lecture\s*\d+|\d{1,2}(st|nd|rd|th)?)$/i.test(head)
}

function detectHeader(rows: string[][]): { ok: true; info: HeaderInfo } | { ok: false; error: string } {
  let best: (HeaderInfo & { score: number }) | null = null
  const limit = Math.min(rows.length, 20)
  for (let index = 0; index < limit; index += 1) {
    const row = (rows[index] ?? []).map((cell) => cleanCell(cell ?? ''))
    if (row.filter(Boolean).length < 2) continue

    const columns: Partial<Record<Field, number>> = {}
    row.forEach((cell, col) => {
      const field = fieldForHeader(cell)
      if (field && columns[field] === undefined) columns[field] = col
    })
    const dayCols: { col: number; day: number }[] = []
    row.forEach((cell, col) => {
      const day = dayIndex(cell)
      if (day !== null) dayCols.push({ col, day })
    })

    // A grid whose columns are days: two or more day names across the header.
    const firstDayCol = dayCols.length >= 2 ? Math.min(...dayCols.map((entry) => entry.col)) : -1
    const labelCol = firstDayCol >= 0 ? row.findIndex((_, col) => col < firstDayCol && !dayCols.some((d) => d.col === col)) : -1
    if (dayCols.length >= 2 && labelCol >= 0) {
      const info: HeaderInfo = { index, row, columns, dayCols, periodCols: [], kind: 'day-grid', labelCol }
      const score = dayCols.length + 2 + (hasField(columns, 'time') || hasField(columns, 'period') ? 1 : 0)
      if (!best || score > best.score) best = { ...info, score }
      continue
    }

    // A grid whose columns are periods, with days down the first column.
    let dayHeaderCol = columns.day
    if (dayHeaderCol === undefined) {
      // Master sheets often label the corner "PERIOD → DAYS ↓" instead of "Day".
      const firstFilled = row.findIndex((cell) => cell.length > 0)
      if (firstFilled >= 0 && /\b(?:day|days|weekday|weekdays)\b/i.test(row[firstFilled])) dayHeaderCol = firstFilled
    }
    if (dayHeaderCol !== undefined) {
      const periodCols: { col: number; header: string }[] = []
      row.forEach((cell, col) => {
        if (col === dayHeaderCol || !cell) return
        if (fieldForHeader(cell) === 'batch') return
        if (looksLikePeriodHeader(cell)) periodCols.push({ col, header: cell })
      })
      // One "Hours" column next to a Subject column is a list, not a grid.
      if (periodCols.length >= 1 && (periodCols.length >= 2 || !hasField(columns, 'subject'))) {
        const blockGrid = isBlockGrid(rows, index, dayHeaderCol, periodCols)
        const info: HeaderInfo = {
          index,
          row,
          columns,
          dayCols: [],
          periodCols,
          kind: blockGrid ? 'block-grid' : 'period-grid',
          labelCol: dayHeaderCol,
        }
        const score = periodCols.length + (blockGrid ? 8 : 2)
        if (!best || score > best.score) best = { ...info, score }
        continue
      }
    }

    // A list of rows: Subject plus Day / Start / Time / Period.
    const fieldCount = Object.keys(columns).length
    if (hasField(columns, 'subject') && (hasField(columns, 'day') || hasField(columns, 'start') || hasField(columns, 'time') || hasField(columns, 'period'))) {
      const info: HeaderInfo = { index, row, columns, dayCols: [], periodCols: [], kind: 'list' }
      const score = fieldCount
      if (!best || score > best.score) best = { ...info, score }
    }
  }
  if (!best) {
    return {
      ok: false,
      error:
        'No header row found. Add a row with column names like Day, Start, End, Subject, Teacher, Room, Batch — or a grid with days or periods across the top.',
    }
  }
  return { ok: true, info: best }
}

/* ------------------------------ cell parts ----------------------------- */

const PLACEHOLDER = /^(-|—|–|x|xx|free|lunch|break|recess|nil|none|na|n\/a|no class)$/i

function isPlaceholder(value: string): boolean {
  return PLACEHOLDER.test(value.trim())
}

function isRoomText(value: string): boolean {
  const text = value.trim()
  if (!text) return false
  if (/^(room|lab|hall|class ?room|venue|floor|block|building)\b/i.test(text)) return true
  if (/\b(room|lab|hall)\b/i.test(text)) return true
  return /^[A-Za-z]{0,4}[- ]?\d{2,4}[A-Za-z]?$/.test(text)
}

/** Read one grid cell: "Maths" or "Maths / Mr Rao / Room 101" or lines under each other. */
export function parseCellParts(raw: string): { subject: string; teacher: string; room: string } {
  let work = raw.replace(/\r/g, '\n').trim()
  let teacher = ''
  let room = ''

  // Explicit labels win: "Teacher: Mr Rao", "Room: C-204".
  work = work.replace(/\b(?:teacher|faculty|prof(?:essor)?|by)\s*[:\-]\s*([^\n|;]+?)(?=\s*(?:\n|\||;|$|,\s*(?:room|lab|location|venue)\b))/gi, (_, name: string) => {
    if (!teacher) teacher = name.trim()
    return ''
  })
  work = work.replace(/\b(?:room|location|venue|lab|hall)\s*[:\-]\s*([^\n|;]+?)(?=\s*(?:\n|\||;|$|,\s*(?:teacher|faculty|prof)\b))/gi, (_, place: string) => {
    if (!room) room = place.trim()
    return ''
  })

  let parts = work
    .split(/\r?\n|\||;/)
    .map((part) => part.trim())
    .filter(Boolean)

  if (parts.length === 1) {
    const single = parts[0]
    const segments = single
      .split(/\s+[-–—]\s+|\s+\/\s+/)
      .map((part) => part.trim())
      .filter(Boolean)
    if (segments.length >= 2) {
      parts = segments
    } else if (/\s+@\s+/.test(single)) {
      const [subject, place] = single.split(/\s+@\s+/)
      return { subject: subject.trim(), teacher: '', room: room || place.trim() }
    } else {
      // "Maths (Room 101)" or "Maths (Lab 2)"
      const paren = /^(.*?)\s*\((.*?)\)\s*$/.exec(single)
      if (paren && isRoomText(paren[2]) && !teacher) {
        return { subject: paren[1].trim() || single, teacher: '', room: room || paren[2].trim() }
      }
    }
  }

  let subject = ''
  for (const part of parts) {
    if (!subject) {
      subject = part
      continue
    }
    if (!teacher && !isRoomText(part)) {
      teacher = part
      continue
    }
    if (!room && isRoomText(part)) {
      room = part
      continue
    }
    if (!room) {
      room = part
      continue
    }
    subject = `${subject} · ${part}`
  }
  return { subject: subject.trim(), teacher: teacher.trim(), room: room.trim() }
}

/* ------------------------------- parsing ------------------------------- */

function buildRowGetter(columns: Partial<Record<Field, number>>, row: string[]) {
  return (field: Field): string => {
    const col = columns[field]
    return col === undefined ? '' : (row[col] ?? '').trim()
  }
}

function validateTimes(
  rowNumber: number,
  start: string,
  end: string,
  errors: string[],
): void {
  const startMin = minutesOf(start)
  const endMin = minutesOf(end)
  if (startMin !== null && endMin !== null && endMin <= startMin) {
    errors.push(`Row ${rowNumber}: the end time (${end}) is not after the start time (${start}).`)
  }
}

/** Read a timetable from a table of strings (first sheet of a workbook, or a CSV). */
/**
 * A period grid where every day takes a block of rows: the first row holds the
 * subject, the second the room and the third the teacher code (merged cells
 * leave empty gaps). Real college master timetables use this layout.
 */
function isBlockGrid(
  rows: string[][],
  headerIndex: number,
  dayCol: number,
  periodCols: { col: number; header: string }[],
): boolean {
  if (periodCols.length < 2) return false
  if (!periodCols.some((entry) => parseTimeRange(entry.header))) return false
  let dayRows = 0
  let withTail = 0
  const limit = Math.min(rows.length, headerIndex + 20)
  for (let i = headerIndex + 1; i < limit; i += 1) {
    const row = rows[i] ?? []
    const cell = cleanCell(row[dayCol] ?? '')
    if (!cell) continue
    if (dayIndex(cell) === null) continue
    dayRows += 1
    const tail = rows[i + 1] ?? []
    const tailDay = cleanCell(tail[dayCol] ?? '')
    const tailCells = periodCols.some((entry) => {
      const value = cleanCell(tail[entry.col] ?? '')
      return Boolean(value) && !isPlaceholder(value)
    })
    if (tailDay === '' && tailCells) withTail += 1
  }
  return dayRows >= 2 && withTail >= 2
}

/**
 * How strongly a sheet looks like a timetable. Used to pick the right sheet
 * from a multi-sheet workbook (room lists and subject tables score 0).
 */
export function timetableSheetScore(rawRows: string[][]): number {
  const rows = rawRows.map((row) => (Array.isArray(row) ? row.map((cell) => cleanCell(String(cell ?? ''))) : []))
  if (rows.filter((row) => row.some(Boolean)).length === 0) return 0
  const header = detectHeader(rows.slice(0, 25))
  if (!header.ok) {
    const teacher = parseTeacherSheet(rows, {})
    if (teacher && teacher.ok) return 10 + Math.min(teacher.classes.length, 20)
    return 0
  }
  const limit = header.info.index + 1 + 900
  const trimmed = rows.length > limit ? rows.slice(0, limit) : rows
  const parsed = parseTimetableRows(trimmed)
  if (!parsed.ok) return 0
  const count = Math.min(parsed.classes.length, 80)
  if (parsed.format === 'block-grid') return 100 + count
  if (parsed.format === 'period-grid') return 50 + count
  if (parsed.format === 'day-grid') return 45 + count
  return 30 + count
}

export function parseTimetableRows(rawRows: string[][]): ParseResult {
  const rows = rawRows.map((row) => (Array.isArray(row) ? row.map((cell) => cleanCell(String(cell ?? ''))) : []))
  if (rows.filter((row) => row.some(Boolean)).length === 0) {
    return { ok: false, errors: ['The sheet is empty. Add a header row and at least one class.'] }
  }

  const header = detectHeader(rows)
  let result: ParseResult
  if (header.ok) {
    const info = header.info
    const dataRows = rows.slice(info.index + 1)
    if (dataRows.filter((row) => row.some(Boolean)).length === 0) {
      return { ok: false, errors: ['The header row was found, but there are no class rows under it.'] }
    }
    const subjectMap = extractSubjectMap(rows)
    if (info.kind === 'day-grid') result = parseDayGrid(info, dataRows)
    else if (info.kind === 'period-grid') result = parsePeriodGrid(info, dataRows, subjectMap)
    else if (info.kind === 'block-grid') result = parseBlockGrid(info, dataRows)
    else result = parseList(info, dataRows)
  } else {
    // Per-teacher sheets have no day/period header row: read them best-effort.
    const teacher = parseTeacherSheet(rows, extractSubjectMap(rows))
    if (!teacher) return { ok: false, errors: [header.error] }
    result = teacher
  }
  if (!result.ok) return result
  const faculty = extractFacultyMap(rows)
  return { ...result, classes: applyFaculty(result.classes, faculty) }
}

function finish(classes: TimetableClass[], sheetBatch: string, format: SheetFormat, warnings: string[], errors: string[]): ParseResult {
  if (errors.length > 0) {
    const shown = errors.slice(0, 12)
    if (errors.length > 12) shown.push(`…and ${errors.length - 12} more problems in the sheet.`)
    return { ok: false, errors: shown }
  }
  if (classes.length === 0) {
    return {
      ok: false,
      errors: ['No classes were found in the sheet. Check that the timetable rows are under the header row and not empty.'],
    }
  }
  return { ok: true, classes, sheetBatch, format, warnings }
}

function parseList(info: HeaderInfo, dataRows: string[][]): ParseResult {
  const columns = { ...info.columns }
  // A column called "Hours" or "Time" may hold either a clock time or a period number; look at the values.
  for (const field of ['time', 'period'] as const) {
    const col = columns[field]
    if (col === undefined) continue
    const sample = dataRows
      .map((row) => (row[col] ?? '').trim())
      .filter(Boolean)
      .slice(0, 8)
    if (sample.length === 0) continue
    const timeish = sample.filter((value) => /\d{1,2}[:.]\d{2}/.test(value) || /\d\s*(am|pm)\b/i.test(value) || parseTimeRange(value)).length
    if (timeish >= Math.ceil(sample.length / 2)) {
      if (field === 'period') {
        delete columns.period
        if (columns.time === undefined && columns.start === undefined) columns.time = col
      }
    } else if (field === 'time') {
      delete columns.time
      if (columns.period === undefined) columns.period = col
    }
  }

  if (!hasField(columns, 'subject')) {
    return { ok: false, errors: ['No Subject (or Course) column was found in the header row.'] }
  }

  const errors: string[] = []
  const classes: TimetableClass[] = []
  const headerName = (field: Field) => {
    const col = columns[field]
    return col === undefined ? field : `column ${columnLetter(col)} (${info.row[col] || field})`
  }
  let carriedDay: number | null = null
  let sheetBatch = ''

  dataRows.forEach((row, offset) => {
    const rowNumber = info.index + 2 + offset
    if (!row.some(Boolean)) return
    const get = buildRowGetter(columns, row)
    const dayRaw = get('day')
    const subjectRaw = get('subject')
    const startRaw = get('start')
    const endRaw = get('end')
    const timeRaw = get('time')
    const periodRaw = get('period')
    const hasTiming = Boolean(startRaw || endRaw || timeRaw || periodRaw)

    let day = carriedDay
    if (dayRaw) {
      const parsed = dayIndex(dayRaw, true)
      if (parsed === null) {
        if (/^(batch|section|group|division|div)\b/i.test(dayRaw) && subjectRaw) {
          sheetBatch = subjectRaw
          return
        }
        errors.push(`Row ${rowNumber}, ${headerName('day')}: "${dayRaw}" is not a day. Use Mon, Tue, Wed, Thu, Fri, Sat or Sun.`)
        return
      }
      day = parsed
      carriedDay = parsed
      // A row that only names the day works as a heading for the rows under it.
      if (!subjectRaw && !hasTiming && !get('teacher') && !get('room') && !get('batch')) return
    }
    if (day === null) {
      errors.push(`Row ${rowNumber}, ${headerName('day')}: the day is empty. Fill it in, or put a day on the row above.`)
      return
    }
    if (!subjectRaw) {
      const others = row.filter(Boolean).length
      if (!hasTiming && !get('teacher') && !get('room') && !get('batch') && others <= 1) return
      errors.push(`Row ${rowNumber}, ${headerName('subject')}: the subject is empty.`)
      return
    }

    let start = ''
    let end = ''
    let period = ''
    let rowOk = true

    if (startRaw) {
      const range = parseTimeRange(startRaw)
      if (range) {
        start = range.start
        end = range.end
      } else {
        const parsed = parseTimeValue(startRaw)
        if (parsed) start = parsed
        else {
          errors.push(`Row ${rowNumber}, ${headerName('start')}: "${startRaw}" is not a time. Write 9:00 or 09:00.`)
          rowOk = false
        }
      }
    }
    if (endRaw) {
      const parsed = parseTimeValue(endRaw)
      if (parsed) end = parsed
      else {
        errors.push(`Row ${rowNumber}, ${headerName('end')}: "${endRaw}" is not a time. Write 10:00 or 10:00 am.`)
        rowOk = false
      }
    }
    if (timeRaw) {
      const range = parseTimeRange(timeRaw)
      if (range) {
        if (!start) start = range.start
        if (!end) end = range.end
      } else {
        const single = parseTimeValue(timeRaw)
        if (single) {
          if (!start) start = single
        } else if (looksLikePeriod(timeRaw)) {
          if (!period) period = timeRaw
        } else {
          errors.push(`Row ${rowNumber}, ${headerName('time')}: "${timeRaw}" is not a time or period. Write 9:00-10:00 or P2.`)
          rowOk = false
        }
      }
    }
    if (periodRaw) {
      if (looksLikePeriod(periodRaw)) {
        period = periodRaw
      } else if (parseTimeRange(periodRaw)) {
        const range = parseTimeRange(periodRaw)
        if (range) {
          if (!start) start = range.start
          if (!end) end = range.end
        }
      } else {
        errors.push(`Row ${rowNumber}, ${headerName('period')}: "${periodRaw}" is not a time or period. Write 9:00-10:00 or P2.`)
        rowOk = false
      }
    }
    if (!rowOk) return
    validateTimes(rowNumber, start, end, errors)

    classes.push({
      id: `sheet-${rowNumber}`,
      day,
      start,
      end,
      period: period.slice(0, 24),
      subject: subjectRaw.slice(0, 120),
      teacher: get('teacher').slice(0, 80),
      room: get('room').slice(0, 80),
      batch: get('batch').slice(0, 40),
      source: 'sheet',
    })
  })

  return finish(classes, sheetBatch, 'list', [], errors)
}

function parseDayGrid(info: HeaderInfo, dataRows: string[][]): ParseResult {
  const labelCol = info.labelCol as number
  const errors: string[] = []
  const classes: TimetableClass[] = []
  let sheetBatch = ''
  let skipped = 0

  dataRows.forEach((row, offset) => {
    const rowNumber = info.index + 2 + offset
    if (!row.some(Boolean)) return
    const label = (row[labelCol] ?? '').trim()
    const cells = info.dayCols.map((entry) => ({ ...entry, text: (row[entry.col] ?? '').trim() }))
    const hasCells = cells.some((cell) => cell.text && !isPlaceholder(cell.text))

    // A "Batch | A1" row labels the whole grid.
    if (/^(batch|section|group|division|div)\b/i.test(label)) {
      const value = row.slice(labelCol + 1).find(Boolean)
      if (value) sheetBatch = value
      return
    }
    if (/^(lunch|break|recess|free|tea|gaps?)\b/i.test(label)) {
      skipped += 1
      return
    }
    if (!hasCells) {
      if (label && !/^(time|period|slot)\b/i.test(label)) skipped += 1
      return
    }
    if (!label) {
      errors.push(`Row ${rowNumber}, column ${columnLetter(labelCol)}: the time or period is empty for this row of classes.`)
      return
    }

    let start = ''
    let end = ''
    let period = ''
    const range = parseTimeRange(label)
    if (range) {
      start = range.start
      end = range.end
    } else {
      period = label.slice(0, 24)
    }

    for (const cell of cells) {
      if (!cell.text || isPlaceholder(cell.text)) continue
      const parts = parseCellParts(cell.text)
      if (!parts.subject) continue
      classes.push({
        id: `sheet-${rowNumber}-${cell.col}`,
        day: cell.day,
        start,
        end,
        period,
        subject: parts.subject.slice(0, 120),
        teacher: parts.teacher.slice(0, 80),
        room: parts.room.slice(0, 80),
        batch: '',
        source: 'sheet',
      })
    }
  })

  const withBatch = sheetBatch
    ? classes.map((item) => (item.batch ? item : { ...item, batch: sheetBatch }))
    : classes
  const warnings = skipped > 0 ? [`Skipped ${skipped} break or empty row${skipped === 1 ? '' : 's'} in the grid.`] : []
  return finish(withBatch, sheetBatch, 'day-grid', warnings, errors)
}

/* ---------------------- period grid (master sheets) --------------------- */

interface CellEntry {
  subject: string
  teacher: string
  room: string
  batch: string
}

/** Lab and classroom codes that mark a slot as a lab block. */
const LAB_ROOMS = new Set(['DSAL', 'MDL', 'MSAL', 'DPAL', 'DSL', 'AIL', 'CVL', 'CCL', 'NLP', 'DVL', 'MTECHL'])

/** Batch tokens from SIT sheets: A1, 1A, 2C, B1 … (not room numbers like 501 or A501). */
function isBatchToken(token: string): boolean {
  const value = token.trim()
  if (!value || /^\d+$/.test(value)) return false
  return /^(?:[A-Z]{1,2}\d{1,2}[A-Z]?|\d{1,2}[A-Z]{1,2})$/.test(value)
}

/** A faculty code (PRJ, RAS/KVK) or a titled name (Dr. Rao) is a teacher; a meeting label is not. */
function isFacultyLike(token: string): boolean {
  const value = token.trim()
  if (!value) return false
  if (/^[A-Z]{2,8}(?:\/[A-Z]{2,8})*$/.test(value)) return true
  return /\b(?:Mr|Mrs|Ms|Dr|Prof)\.?\s/i.test(value)
}

/** "2a" → "2A"; "SY-A, SY-B" → "SYA,SYB". */
function normalizeBatchValue(value: string): string {
  return value
    .split(/[,/]+/)
    .map((part) => cleanToken(part))
    .filter(Boolean)
    .join(',')
}

/** One " | " entry: "SUBJECT | FACULTY | ROOM" or "SUBJECT | FACULTY | BATCH | ROOM/LAB". */
function parsePipeEntry(raw: string): CellEntry {
  const tokens = raw
    .split('|')
    .map((token) => token.trim())
    .filter(Boolean)
  const subject = tokens[0] ?? ''
  const rest = tokens.slice(1)
  let teacher = ''
  let room = ''
  let batch = ''
  if (rest.length >= 3) {
    room = rest[rest.length - 1]
    for (const token of rest.slice(0, -1)) {
      if (isBatchToken(token) && !batch) batch = normalizeBatchValue(token)
      else if (!teacher && isFacultyLike(token)) teacher = token
    }
  } else if (rest.length === 2) {
    const [middle, last] = rest
    if (isBatchToken(last) && isFacultyLike(middle)) {
      teacher = middle
      batch = normalizeBatchValue(last)
    } else {
      if (isBatchToken(middle)) batch = normalizeBatchValue(middle)
      else if (isFacultyLike(middle)) teacher = middle
      room = last
    }
  } else if (rest.length === 1) {
    const only = rest[0]
    if (isBatchToken(only)) batch = normalizeBatchValue(only)
    else room = only
  }
  return { subject, teacher, room, batch }
}

/** One line inside a period-grid cell. */
function parsePeriodEntry(raw: string): CellEntry | null {
  const line = raw.trim()
  if (!line) return null
  if (line.includes('|')) return parsePipeEntry(line)
  const elective = /^OE\b\s*(.*)$/i.exec(line)
  if (elective) return { subject: 'OE', teacher: '', room: elective[1].trim(), batch: '' }
  const parts = parseCellParts(line)
  if (!parts.subject) return null
  return { subject: parts.subject, teacher: parts.teacher, room: parts.room, batch: '' }
}

/** Line signature without the faculty code, so co-teachers still line up as the same lab. */
function pipeLineKey(line: string): string {
  const tokens = line
    .split('|')
    .map((token) => token.trim())
    .filter(Boolean)
  if (tokens.length < 2) return line.trim().toUpperCase()
  let dropped = false
  const kept = tokens.slice(1).filter((token) => {
    if (!dropped && isFacultyLike(token)) {
      dropped = true
      return false
    }
    return true
  })
  return `${tokens[0].toUpperCase()}|${kept.join('|').toUpperCase()}`
}

function entryKey(line: string): string {
  return line.includes('|') ? pipeLineKey(line) : line.trim().toUpperCase()
}

function cellBlockKey(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map(entryKey)
    .join('\n')
}

/** Does this cell hold a lab or batch-practical block that can span two periods? */
function isLabBlockText(text: string): boolean {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  return lines.some((line) => {
    if (/\blab\b/i.test(line)) return true
    if (!line.includes('|')) return false
    const tokens = line
      .split('|')
      .map((token) => token.trim())
      .slice(1)
    return tokens.some((token) => isBatchToken(token) || LAB_ROOMS.has(token.toUpperCase()))
  })
}

function parsePeriodGrid(info: HeaderInfo, dataRows: string[][], subjectMap: Record<string, string> = {}): ParseResult {
  const dayCol = info.labelCol as number
  const errors: string[] = []
  const classes: TimetableClass[] = []
  let sheetBatch = ''
  let batchCol: number | undefined
  info.row.forEach((cell, col) => {
    if (col !== dayCol && fieldForHeader(cell) === 'batch') batchCol = col
  })

  const periodCols = info.periodCols.map((entry) => {
    const range = parseTimeRange(entry.header)
    return {
      col: entry.col,
      header: entry.header,
      start: range?.start ?? '',
      end: range?.end ?? '',
      period: range ? '' : entry.header.slice(0, 24),
    }
  })

  let seenDays = 0
  let finished = false
  dataRows.forEach((row, offset) => {
    if (finished) return
    const rowNumber = info.index + 2 + offset
    if (!row.some(Boolean)) return
    const dayRaw = cleanCell(row[dayCol] ?? '')
    if (/^(batch|section|group|division|div)\b/i.test(dayRaw)) {
      const value = row.slice(dayCol + 1).find(Boolean)
      if (value) sheetBatch = value
      return
    }
    if (/^(lunch|break|recess|note|notes|remark|remarks)\b/i.test(dayRaw)) return
    const day = dayIndex(dayRaw, true)
    if (day === null) {
      // The credit table, lab list and sign-off rows sit after the day grid.
      if (seenDays > 0) {
        finished = true
        return
      }
      errors.push(`Row ${rowNumber}, column ${columnLetter(dayCol)} (${info.row[dayCol] || 'Day'}): "${dayRaw}" is not a day. Use Mon, Tue, Wed, Thu, Fri, Sat or Sun.`)
      return
    }
    seenDays += 1
    const rowBatch = batchCol !== undefined ? cleanCell(row[batchCol] ?? '') : ''
    const batchForRow = rowBatch || sheetBatch

    const cells = periodCols.map((period) => ({ period, text: cleanCell(row[period.col] ?? '') }))
    let index = 0
    while (index < cells.length) {
      const current = cells[index]
      if (!current.text || isPlaceholder(current.text)) {
        index += 1
        continue
      }
      // A lab or batch-practical slot fills two periods: identical text in the next
      // column becomes one class from this period's start to the next period's end.
      let runEnd = index
      const currentKey = cellBlockKey(current.text)
      if (isLabBlockText(current.text)) {
        while (runEnd + 1 < cells.length && cellBlockKey(cells[runEnd + 1].text) === currentKey) runEnd += 1
      }
      const start = current.period.start
      const end = runEnd > index ? cells[runEnd].period.end : current.period.end
      const runCells = cells.slice(index, runEnd + 1)
      // Co-teachers in the two columns of one lab are kept together: "ASB / KUM".
      const teacherByLine = new Map<string, string[]>()
      for (const cell of runCells) {
        for (const line of cell.text.split(/\r?\n/).map((item) => item.trim()).filter(Boolean)) {
          const entry = parsePeriodEntry(line)
          if (!entry || !entry.teacher) continue
          const key = entryKey(line)
          const list = teacherByLine.get(key) ?? []
          for (const part of entry.teacher.split('/').map((item) => item.trim()).filter(Boolean)) {
            if (!list.includes(part)) list.push(part)
          }
          teacherByLine.set(key, list)
        }
      }
      const lines = current.text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
      lines.forEach((line, lineIndex) => {
        const entry = parsePeriodEntry(line)
        if (!entry || !entry.subject) return
        const teacher = entry.teacher ? (teacherByLine.get(entryKey(line)) ?? []).join('/') || entry.teacher : ''
        const suffix = `${runEnd > index ? `-${cells[runEnd].period.col}` : ''}${lineIndex > 0 ? `-${lineIndex}` : ''}`
        classes.push({
          id: `sheet-${rowNumber}-${current.period.col}${suffix}`,
          day,
          start,
          end: end || current.period.end,
          period: current.period.period,
          subject: resolveSubjectName(entry.subject, subjectMap).slice(0, 120),
          teacher: teacher.slice(0, 80),
          room: normalizeRoom(entry.room).slice(0, 80),
          batch: (entry.batch || batchForRow).slice(0, 40),
          source: 'sheet',
        })
      })
      index = runEnd + 1
    }
  })

  const format: SheetFormat = 'period-grid'
  return finish(classes, sheetBatch, format, [], errors)
}

/* ------------------------ per-teacher sheets --------------------------- */

const ROOM_CODE = /^[A-Za-z]{1,4}\d{3}$/
const DIVISION_TOKEN = /^[A-Z]{2,3}-[A-Z](?:,[A-Z]{2,3}-[A-Z])*$/i

function isTeacherRoomToken(token: string): boolean {
  const value = token.trim()
  return ROOM_CODE.test(value) || LAB_ROOMS.has(value.toUpperCase()) || /lab$/i.test(value)
}

/** Best-effort read of one messy per-teacher cell: "GAN DSAL 2A", "DE C504 SY-B", "AIML A1: DPL ASM :(CCL)". */
function parseTeacherLine(line: string): CellEntry | null {
  const text = line.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!text || isPlaceholder(text)) return null
  const segments = text
    .split(':')
    .map((segment) => segment.trim())
    .filter(Boolean)
  const leftovers: string[][] = segments.map(() => [])
  let room = ''
  let batch = ''
  segments.forEach((segment, index) => {
    for (const rawToken of segment.split(' ')) {
      const token = rawToken.replace(/^[,;.]+|[,;.]+$/g, '')
      if (!token || /^#/.test(token)) continue
      if (DIVISION_TOKEN.test(token)) {
        if (!batch) batch = normalizeBatchValue(token)
        continue
      }
      if (isBatchToken(token)) {
        if (!batch) batch = normalizeBatchValue(token)
        continue
      }
      if (isTeacherRoomToken(token)) {
        if (!room) room = token
        continue
      }
      leftovers[index].push(token)
    }
  })
  const subjectWords = segments.length >= 2 && leftovers[1] && leftovers[1].length > 0 ? leftovers[1] : leftovers.flat()
  const subject = subjectWords.join(' ').trim()
  if (!subject) return null
  return { subject, teacher: '', room, batch }
}

/**
 * Read a per-teacher sheet (no day/period header): days run down one column
 * under a time row, and cells hold loose subject/room/batch text. Returns null
 * when the sheet has no day rows at all, so the normal "no header" error stays.
 */
function parseTeacherSheet(rows: string[][], subjectMap: Record<string, string> = {}): ParseResult | null {
  let dayCol = 0
  let firstDay = -1
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index] ?? []
    const col = row.findIndex((cell) => dayIndex(cleanCell(cell ?? '')) !== null)
    if (col >= 0) {
      dayCol = col
      firstDay = index
      break
    }
  }
  if (firstDay < 0) return null

  // Teacher name or code sits above the grid (row 1 or 2 on SIT sheets).
  let teacher = ''
  for (let index = 0; index < firstDay && !teacher; index += 1) {
    for (const cell of rows[index] ?? []) {
      const value = cleanCell(cell ?? '')
      if (/^(?:Mr|Mrs|Ms|Dr|Prof)\.?\s+[A-Za-z]/.test(value)) {
        teacher = value
        break
      }
    }
  }
  if (!teacher) {
    for (let index = 0; index < firstDay && !teacher; index += 1) {
      const value = cleanCell((rows[index] ?? [])[1] ?? '')
      if (/^[A-Z]{2,6}$/.test(value)) teacher = value
    }
  }

  // The time row above the days holds the period columns.
  let periodCols: { col: number; start: string; end: string }[] = []
  for (let index = firstDay - 1; index >= 0; index -= 1) {
    const row = rows[index] ?? []
    const cols: { col: number; start: string; end: string }[] = []
    row.forEach((cell, col) => {
      if (col === dayCol) return
      const range = parseTimeRange(cleanCell(cell ?? ''))
      if (range) cols.push({ col, start: range.start, end: range.end })
    })
    if (cols.length >= 2) {
      periodCols = cols
      break
    }
  }

  const classes: TimetableClass[] = []
  rows.slice(firstDay).forEach((row, offset) => {
    const rowIndex = firstDay + offset
    if (!row.some(Boolean)) return
    const day = dayIndex(cleanCell(row[dayCol] ?? ''))
    if (day === null) return
    const columns =
      periodCols.length > 0
        ? periodCols
        : row
            .map((_, col) => col)
            .filter((col) => col !== dayCol && cleanCell(row[col] ?? '') !== '')
            .map((col) => ({ col, start: '', end: '' }))
    columns.forEach((column) => {
      const text = cleanCell(row[column.col] ?? '')
      if (!text || isPlaceholder(text)) return
      const lines = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
      lines.forEach((line, lineIndex) => {
        const entry = parseTeacherLine(line)
        if (!entry) return
        classes.push({
          id: `sheet-t${rowIndex}-${column.col}${lineIndex > 0 ? `-${lineIndex}` : ''}`,
          day,
          start: column.start,
          end: column.end,
          period: '',
          subject: resolveSubjectName(entry.subject, subjectMap).slice(0, 120),
          teacher: (teacher || entry.teacher).slice(0, 80),
          room: entry.room.slice(0, 80),
          batch: entry.batch.slice(0, 40),
          source: 'sheet',
        })
      })
    })
  })

  if (classes.length === 0) {
    return {
      ok: false,
      errors: [
        'No readable classes were found on this sheet. If it is a per-teacher sheet, pick a class sheet such as TY-A or SY-A from the sheet list.',
      ],
    }
  }
  return finish(classes, '', 'period-grid', [], [])
}

/* ------------------------- 3-row day-block grid ------------------------- */

/** "502.0" → "502", "DS&AI  Lab" → "DS&AI Lab". */
function normalizeRoom(value: string): string {
  const clean = cleanCell(value)
  if (/^\d+\.0+$/.test(clean)) return clean.replace(/\.0+$/, '')
  return clean
}

/** "A1-DL Lab-TAA (IMAC Lab)" → batch A1, subject "DL Lab", teacher "TAA", room "IMAC Lab". */
export function parseBatchLabCell(raw: string): { batch: string; subject: string; teacher: string; room: string } | null {
  const text = cleanCell(raw)
  if (!text || isPlaceholder(text) || /^lunch\b/i.test(text)) return null
  const match = /^([A-Z]\d?)\s*-\s*(.+?)\s*-\s*([A-Za-z]{2,6})\s*\(([^()]*)\)$/.exec(text)
  if (!match) return null
  const subject = cleanCell(match[2])
  if (!subject) return null
  return { batch: match[1], subject, teacher: match[3], room: normalizeRoom(match[4]) }
}

function cleanBlockSubject(value: string): string {
  return cleanCell(value).replace(/\s+-\s*|\s*-\s+/g, '-').replace(/\s+/g, ' ').trim()
}

function looksLikeRoomParen(value: string): boolean {
  const text = cleanCell(value)
  if (!text) return false
  if (/^(room|lab|hall|class ?room|venue|floor|block)\b/i.test(text) || /\b(room|lab|hall)\b/i.test(text)) return true
  return /^[A-Za-z]{0,5}[- ]?\d{2,4}[A-Za-z]?$/.test(text)
}

/**
 * Parse the 3-row day-block period grid: each day has a subject row, a room
 * row and a teacher-code row aligned under the time columns. Labs carry their
 * batch, teacher and room inside the cell ("A1-DL Lab-TAA (IMAC Lab)") and
 * span the next time column when that column is empty.
 */
function parseBlockGrid(info: HeaderInfo, dataRows: string[][]): ParseResult {
  const dayCol = info.labelCol as number
  const errors: string[] = []
  const classes: TimetableClass[] = []
  const columns = info.periodCols
    .map((entry) => {
      const range = parseTimeRange(entry.header)
      return range ? { col: entry.col, start: range.start, end: range.end } : null
    })
    .filter((entry): entry is { col: number; start: string; end: string } => entry !== null)

  const cellAt = (row: string[] | undefined, col: number) => cleanCell(row?.[col] ?? '')
  const isBlankCell = (value: string) => !value || isPlaceholder(value) || /^lunch\b/i.test(value)

  let blocks = 0
  let index = 0
  while (index < dataRows.length) {
    const row = dataRows[index]
    if (!row || !row.some(Boolean)) {
      index += 1
      continue
    }
    const dayRaw = cellAt(row, dayCol)
    if (!dayRaw) {
      index += 1
      continue
    }
    const day = dayIndex(dayRaw)
    if (day === null) {
      // "Class Teacher: …", "Subjects", the credits table and the long empty
      // tail all sit after the day blocks: stop there.
      if (blocks > 0 || /^(class teacher|subjects?|faculty|credits)\b/i.test(dayRaw) || /^\d+\.\d+$/.test(dayRaw)) break
      index += 1
      continue
    }

    const block: (string[] | undefined)[] = [row]
    let next = index + 1
    while (next < dataRows.length && block.length < 3) {
      const tail = dataRows[next]
      if (tail && cellAt(tail, dayCol) !== '') break
      block.push(tail)
      next += 1
    }
    const dayRowNumber = info.index + 2 + index
    index = next
    blocks += 1

    // Some sheets lose the leading blank cell on the room or teacher row
    // (Friday in the real master sheet). Line those rows up with the subject row.
    for (let r = 1; r < block.length; r += 1) {
      const entry = block[r]
      if (!entry || entry.every((cell) => isBlankCell(cleanCell(cell ?? '')))) continue
      const score = (shift: number) =>
        columns.reduce((total, period) => {
          const subject = cellAt(block[0], period.col)
          const value = shift === 0 ? cellAt(entry, period.col) : cellAt(entry, period.col - shift)
          return total + (subject && !isBlankCell(subject) && value ? 1 : 0)
        }, 0)
      let bestShift = 0
      let bestScore = score(0)
      for (let shift = 1; shift <= 2; shift += 1) {
        const candidate = score(shift)
        if (candidate > bestScore) {
          bestScore = candidate
          bestShift = shift
        }
      }
      if (bestShift > 0) block[r] = [...Array.from({ length: bestShift }, () => ''), ...entry]
    }

    const spanToNext = (colIndex: number) => {
      const following = columns[colIndex + 1]
      if (!following) return false
      return block.every((entry) => isBlankCell(cellAt(entry, following.col)))
    }

    columns.forEach((period, colIndex) => {
      const subjectCell = cellAt(block[0], period.col)
      const roomCell = cellAt(block[1], period.col)
      const teacherCell = cellAt(block[2], period.col)

      // A lab column: every row can hold a lab for a different batch.
      // The lab fills the 2-period block, so its end is the next period's end.
      if (parseBatchLabCell(subjectCell)) {
        const end = spanToNext(colIndex) ? columns[colIndex + 1].end : period.end
        block.forEach((entry, rowIndex) => {
          const lab = parseBatchLabCell(cellAt(entry, period.col))
          if (!lab) return
          classes.push({
            id: `sheet-${dayRowNumber}-${period.col}${rowIndex > 0 ? `-${rowIndex}` : ''}`,
            day,
            start: period.start,
            end,
            period: '',
            subject: lab.subject.slice(0, 120),
            teacher: lab.teacher.slice(0, 80),
            room: lab.room.slice(0, 80),
            batch: lab.batch.slice(0, 40),
            source: 'sheet',
          })
        })
        return
      }

      if (isBlankCell(subjectCell)) return

      // A common class: subject on row 1, room on row 2, teacher code on row 3.
      // "Mentor -Mentee Meeting (503)" keeps the room inside the subject cell.
      let subject = subjectCell
      let parenRoom = ''
      const paren = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(subject)
      if (paren && paren[1].trim() && looksLikeRoomParen(paren[2])) {
        subject = paren[1]
        parenRoom = paren[2]
      }
      subject = cleanBlockSubject(subject)
      if (!subject) return
      classes.push({
        id: `sheet-${dayRowNumber}-${period.col}`,
        day,
        start: period.start,
        end: period.end,
        period: '',
        subject: subject.slice(0, 120),
        teacher: teacherCell.slice(0, 80),
        room: (parenRoom ? normalizeRoom(parenRoom) : normalizeRoom(roomCell)).slice(0, 80),
        batch: '',
        source: 'sheet',
      })
    })
  }

  return finish(classes, '', 'block-grid', [], errors)
}
