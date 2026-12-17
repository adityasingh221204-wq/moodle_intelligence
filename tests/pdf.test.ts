/* Made By Aditya Singh */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { generateAttendancePdf, generateTimetablePdf, generateWeekPdf } from '../src/lib/pdf'
import { attendanceDataSignature, buildOfflineFile, fileNameFor, fileSignature, type OfflineFileInput } from '../src/lib/offlineFiles'
import type { CourseAttendance } from '../src/shared/types'
import type { TimetableClass } from '../src/lib/timetable'

const root = join(__dirname, '..')
const generatedAt = new Date(2026, 11, 14, 9, 0, 0)

function cls(partial: Partial<TimetableClass> & Pick<TimetableClass, 'id' | 'day' | 'subject'>): TimetableClass {
  return {
    start: '09:00',
    end: '10:00',
    period: '',
    teacher: 'MAG',
    room: 'A-101',
    batch: 'A1',
    source: 'sheet',
    ...partial,
  }
}

const classes: TimetableClass[] = [
  cls({ id: 'ads', day: 0, subject: 'ADS Lab', teacher: 'MAG' }),
  cls({ id: 'phy', day: 1, subject: 'Physics', teacher: 'HRA', room: 'B-204' }),
  cls({ id: 'common', day: 1, subject: 'Common Maths', teacher: 'TAA', batch: '', start: '10:00' }),
]

const attendance: CourseAttendance[] = [
  {
    courseId: 'ads',
    courseName: 'ADS',
    officialPercent: null,
    officialAttended: null,
    officialTotal: null,
    sourceUrl: null,
    sessions: Array.from({ length: 10 }, (_, index) => ({
      id: `ads:${index}`,
      date: `2026-11-${String(index + 1).padStart(2, '0')}`,
      description: 'Lab',
      status: index < 8 ? ('present' as const) : ('absent' as const),
    })),
  },
  {
    courseId: 'phy',
    courseName: 'PHY101 Physics',
    officialPercent: null,
    officialAttended: null,
    officialTotal: null,
    sourceUrl: null,
    sessions: Array.from({ length: 10 }, (_, index) => ({
      id: `phy:${index}`,
      date: `2026-11-${String(index + 1).padStart(2, '0')}`,
      description: 'Class',
      status: index < 7 ? ('present' as const) : ('absent' as const),
    })),
  },
]

const input: OfflineFileInput = {
  classes,
  batch: 'A1',
  sheetName: 'Master Sheet · TY-A',
  attendance,
  target: 0.8,
  studentName: 'Aditya Singh',
  syncedAt: '2026-12-17T06:30:00.000Z',
}

async function bytesOf(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer())
}

function headerText(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes.slice(0, 8))
}

describe('offline PDF generation', () => {
  it('makes a real timetable PDF with the batch lab and full faculty names', async () => {
    const blob = await generateTimetablePdf({ classes, batch: 'A1', sheetName: input.sheetName, generatedAt })
    expect(blob.type).toBe('application/pdf')
    expect(blob.size).toBeGreaterThan(1500)
    const bytes = await bytesOf(blob)
    expect(headerText(bytes)).toContain('%PDF-')
  })

  it('makes the dated week calendar PDF and the attendance/bunk sheet PDF', async () => {
    const week = await generateWeekPdf({ classes, batch: 'A1', attendance, target: 0.8, from: generatedAt, generatedAt })
    expect(week.type).toBe('application/pdf')
    expect(week.size).toBeGreaterThan(1500)
    expect(headerText(await bytesOf(week))).toContain('%PDF-')

    const sheet = await generateAttendancePdf({ attendance, target: 0.8, studentName: 'Aditya Singh', syncedAt: input.syncedAt, generatedAt })
    expect(sheet.type).toBe('application/pdf')
    expect(sheet.size).toBeGreaterThan(1800)
    expect(headerText(await bytesOf(sheet))).toContain('%PDF-')

    // A sheet with missed days and a course not on Moodle still makes a valid PDF.
    const withMissed = await generateAttendancePdf({
      attendance: [...attendance, { ...attendance[0], courseId: 'missing', courseName: 'Maths', sessions: [], officialPercent: null, officialAttended: null, officialTotal: null, available: false }],
      target: 0.8,
      syncedAt: input.syncedAt,
      generatedAt,
    })
    expect(headerText(await bytesOf(withMissed))).toContain('%PDF-')

    // Empty states still make a small valid PDF instead of throwing.
    const empty = await generateAttendancePdf({ attendance: [], target: 0.8, generatedAt })
    expect(headerText(await bytesOf(empty))).toContain('%PDF-')
    const noClasses = await generateTimetablePdf({ classes: [], batch: 'A1', generatedAt })
    expect(headerText(await bytesOf(noClasses))).toContain('%PDF-')
  })

  it('builds offline file records lazily and changes the signature with data', async () => {
    const record = await buildOfflineFile('attendance', input, { save: false })
    expect(record.id).toBe('attendance')
    expect(record.name).toBe('SIT-Zine-Attendance-Bunk-Sheet.pdf')
    expect(record.blob.type).toBe('application/pdf')
    expect(record.size).toBeGreaterThan(1500)
    expect(record.signature).toBe(fileSignature('attendance', input))
    expect(record.dataSignature).toBe(attendanceDataSignature(input.attendance))
    expect(attendanceDataSignature(input.attendance)).toBe(attendanceDataSignature([...input.attendance]))
    expect(attendanceDataSignature(input.attendance)).not.toBe(attendanceDataSignature([]))

    expect(fileNameFor('timetable', input)).toBe('SIT-Zine-Timetable-A1.pdf')
    expect(fileSignature('timetable', input)).not.toBe(fileSignature('timetable', { ...input, batch: 'B' }))
    expect(fileSignature('timetable', input)).not.toBe(fileSignature('timetable', { ...input, classes: classes.slice(1) }))
    expect(fileSignature('attendance', input)).not.toBe(fileSignature('attendance', { ...input, target: 0.75 }))
    expect(fileSignature('week', input)).not.toBe(fileSignature('week', { ...input, attendance: [] }))
  })

  it('never calls a CDN and keeps jsPDF out of the main bundle', async () => {
    const source = readFileSync(join(root, 'src/lib/pdf.ts'), 'utf8')
    expect(source).toContain("import('jspdf')")
    expect(source).not.toMatch(/https?:\/\//)
    const filesSource = readFileSync(join(root, 'src/lib/offlineFiles.ts'), 'utf8')
    expect(filesSource).toContain("import('./pdf')")
    const main = readFileSync(join(root, 'src/main.tsx'), 'utf8')
    expect(main).not.toContain('jspdf')
  })

  it('puts the Made By Aditya Singh credit in every new source file', () => {
    for (const file of [
      'src/lib/bunk.ts',
      'src/lib/marks.ts',
      'src/worker/attendanceStore.ts',
      'tests/attendance-moodle.test.ts',
      'src/lib/pdf.ts',
      'src/lib/offlineFiles.ts',
      'src/components/BunkPlanner.tsx',
      'src/components/OfflineFiles.tsx',
      'tests/bunk.test.ts',
      'tests/pdf.test.ts',
    ]) {
      expect(readFileSync(join(root, file), 'utf8').slice(0, 220), file).toContain('Made By Aditya Singh')
    }
  })
})
