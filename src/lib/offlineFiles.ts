/* Made By Aditya Singh */
/*
  Offline PDF library. Three documents are made on the device and kept in the
  same IndexedDB database as the offline snapshot, so they open with no network.
  Regenerate when the timetable, batch, target or marks change.
*/
import type { CourseAttendance } from '../shared/types'
import type { TimetableClass } from './timetable'
import { FILES_STORE, openAppDb } from './cache'

function safeFilenamePart(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'all'
}

export type OfflineFileKind = 'timetable' | 'week' | 'attendance'

export interface OfflineFileInput {
  classes: TimetableClass[]
  batch: string
  sheetName: string
  attendance: CourseAttendance[]
  target: number
  studentName?: string | null
  /** When the Moodle attendance was last synced, shown on the sheet. */
  syncedAt?: string | null
}

export interface OfflineFileMeta {
  id: OfflineFileKind
  name: string
  madeAt: string
  signature: string
  /** Attendance-only data hash, used to auto-refresh the sheet when a sync brings new rows. */
  dataSignature?: string
  size: number
}

export interface OfflineFileRecord extends OfflineFileMeta {
  blob: Blob
}

export const OFFLINE_FILE_ORDER: OfflineFileKind[] = ['timetable', 'week', 'attendance']

export const OFFLINE_FILE_LABELS: Record<OfflineFileKind, { title: string; line: string }> = {
  timetable: { title: 'Timetable', line: 'Week grid with rooms and full faculty names' },
  week: { title: 'Week calendar', line: 'Next 7 dated days and skip cost' },
  attendance: { title: 'Attendance & bunk sheet', line: 'Moodle attendance, safe bunks, 75/80 recovery and missed days' },
}

function hash(value: string): string {
  let h = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

export function attendanceDataSignature(attendance: CourseAttendance[]): string {
  return hash(
    JSON.stringify(
      attendance.map((course) => ({
        id: course.courseId,
        name: course.courseName,
        available: course.available,
        officialPercent: course.officialPercent,
        officialAttended: course.officialAttended,
        officialTotal: course.officialTotal,
        sessions: course.sessions.map((session) => [session.id, session.date, session.time ?? '', session.status, session.points ?? '', session.maxPoints ?? '']),
      })),
    ),
  )
}

function attendanceSignature(attendance: CourseAttendance[], target: number): string {
  return hash(JSON.stringify({ attendance: attendanceDataSignature(attendance), target }))
}

export function fileSignature(kind: OfflineFileKind, input: OfflineFileInput): string {
  if (kind === 'timetable') {
    return hash(
      JSON.stringify({
        batch: input.batch,
        sheetName: input.sheetName,
        classes: input.classes.map((item) => [item.id, item.day, item.start, item.end, item.period, item.subject, item.teacher, item.room, item.batch]),
      }),
    )
  }
  if (kind === 'week') {
    return hash(
      JSON.stringify({
        timetable: fileSignature('timetable', input),
        attendance: attendanceSignature(input.attendance, input.target),
        day: dayKey(new Date()),
      }),
    )
  }
  return hash(JSON.stringify({ attendance: attendanceSignature(input.attendance, input.target) }))
}

export function fileNameFor(kind: OfflineFileKind, input: OfflineFileInput): string {
  const batch = safeFilenamePart(input.batch || 'all')
  if (kind === 'timetable') return `SIT-Zine-Timetable-${batch}.pdf`
  if (kind === 'week') return `SIT-Zine-Week-${batch}.pdf`
  return 'SIT-Zine-Attendance-Bunk-Sheet.pdf'
}

export async function buildOfflineFile(kind: OfflineFileKind, input: OfflineFileInput, options: { save?: boolean } = {}): Promise<OfflineFileRecord> {
  // Lazy import: jsPDF and the drawing code only load when a PDF is requested.
  const pdf = await import('./pdf')
  const now = new Date()
  let blob: Blob
  if (kind === 'timetable') {
    blob = await pdf.generateTimetablePdf({
      classes: input.classes,
      batch: input.batch,
      sheetName: input.sheetName,
      generatedAt: now,
    })
  } else if (kind === 'week') {
    blob = await pdf.generateWeekPdf({
      classes: input.classes,
      batch: input.batch,
      attendance: input.attendance,
      target: input.target,
      from: now,
      generatedAt: now,
    })
  } else {
    blob = await pdf.generateAttendancePdf({
      attendance: input.attendance,
      target: input.target,
      studentName: input.studentName,
      syncedAt: input.syncedAt,
      generatedAt: now,
    })
  }
  const record: OfflineFileRecord = {
    id: kind,
    name: fileNameFor(kind, input),
    madeAt: now.toISOString(),
    signature: fileSignature(kind, input),
    ...(kind === 'attendance' ? { dataSignature: attendanceDataSignature(input.attendance) } : {}),
    size: blob.size,
    blob,
  }
  if (options.save !== false) await saveOfflineFile(record)
  return record
}

export async function saveOfflineFile(record: OfflineFileRecord): Promise<void> {
  const db = await openAppDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    const tx = db.transaction(FILES_STORE, 'readwrite')
    tx.objectStore(FILES_STORE).put(record)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}

export async function listOfflineFiles(): Promise<OfflineFileMeta[]> {
  const db = await openAppDb()
  if (!db) return []
  return new Promise((resolve) => {
    const tx = db.transaction(FILES_STORE, 'readonly')
    const req = tx.objectStore(FILES_STORE).getAll()
    req.onsuccess = () => {
      const rows = ((req.result as OfflineFileRecord[] | undefined) ?? [])
        .map(({ blob: _blob, ...meta }) => meta)
        .sort((a, b) => OFFLINE_FILE_ORDER.indexOf(a.id) - OFFLINE_FILE_ORDER.indexOf(b.id))
      resolve(rows)
    }
    req.onerror = () => resolve([])
  })
}

export async function getOfflineFile(id: OfflineFileKind): Promise<OfflineFileRecord | null> {
  const db = await openAppDb()
  if (!db) return null
  return new Promise((resolve) => {
    const tx = db.transaction(FILES_STORE, 'readonly')
    const req = tx.objectStore(FILES_STORE).get(id)
    req.onsuccess = () => resolve((req.result as OfflineFileRecord | undefined) ?? null)
    req.onerror = () => resolve(null)
  })
}

export async function deleteOfflineFile(id: OfflineFileKind): Promise<void> {
  const db = await openAppDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    const tx = db.transaction(FILES_STORE, 'readwrite')
    tx.objectStore(FILES_STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}

/** Open the saved PDF in a new tab. Falls back to a download when a popup is blocked. */
export function viewOfflineFile(record: OfflineFileRecord): void {
  const url = URL.createObjectURL(record.blob)
  const opened = window.open(url, '_blank', 'noopener')
  if (!opened) downloadBlob(record.blob, record.name)
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function canShareFiles(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false
  if (typeof File === 'undefined') return false
  const probe = new File(['x'], 'probe.pdf', { type: 'application/pdf' })
  return typeof navigator.canShare === 'function' ? navigator.canShare({ files: [probe] }) : false
}

/**
 * Share the PDF with the phone share sheet when the Web Share API can share a
 * file. Otherwise (for example inside an Android WebView without file share),
 * download it so the student still gets the file.
 */
export async function shareOrDownloadFile(record: OfflineFileRecord): Promise<'shared' | 'downloaded'> {
  if (canShareFiles()) {
    try {
      const file = new File([record.blob], record.name, { type: 'application/pdf' })
      await navigator.share({ files: [file], title: record.name.replace(/\.pdf$/i, ''), text: 'Made with SIT Zine' })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'shared'
      // Fall through to download if sharing itself failed.
    }
  }
  downloadBlob(record.blob, record.name)
  return 'downloaded'
}

export function formatMadeAt(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}
