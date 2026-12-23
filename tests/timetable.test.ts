/* Made By Aditya Singh */
import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'

import {
  batchOptions,
  classMatchesBatch,
  classWhenText,
  defaultBatch,
  filterClasses,
  parseCellParts,
  parseTimeRange,
  parseTimeValue,
  parseTimetableRows,
  todaySchedule,
  upsertClass,
  removeClass,
  emptyTimetable,
} from '../src/lib/timetable'
import type { TimetableClass, TimetableStore } from '../src/lib/timetable'
import { applyFaculty, extractFacultyMap, extractSubjectMap, parseBatchLabCell, resolveFacultyName, resolveSubjectName, timetableSheetScore } from '../src/lib/timetable'
import { EVEN_WORKBOOK_SHEETS, TEACHER_ROWS, TY_A_ROWS, TY_B_ROWS } from './fixtures/even-sheets'
import { parseCsv, pickTimetableSheet, readXlsxSheets, readTimetableFile } from '../src/lib/sheet'
import tyARawDump from './fixtures/ty-a-raw-dump.txt?raw'
import tyAReference from './fixtures/ty-a-timetable.csv?raw'
import { eventsFromTimetable, mergeEvents, TIMETABLE_COLOUR } from '../src/lib/calendar'
import { buildIcs } from '../src/lib/diff'
import { parseCalendarEvents, parseCalendarWhen } from '../src/worker/moodle'
import calendarHtml from './fixtures/moodle-calendar.html?raw'

const tuesdayMorning = new Date(2026, 11, 15, 9, 30)

const tuesday: TimetableClass[] = [
  { id: 'c1', day: 1, start: '09:00', end: '10:00', period: '', subject: 'Data Structures', teacher: 'Prof. Rao', room: 'C-204', batch: '', source: 'sheet' },
  { id: 'c2', day: 1, start: '10:00', end: '11:00', period: '', subject: 'Operating Systems', teacher: 'Dr. Iyer', room: 'B-102', batch: 'A1', source: 'sheet' },
  { id: 'c3', day: 1, start: '11:00', end: '12:00', period: '', subject: 'Physics', teacher: 'Mr. Khan', room: 'Lab 2', batch: 'B', source: 'sheet' },
  { id: 'c4', day: 2, start: '09:00', end: '10:00', period: '', subject: 'DBMS', teacher: 'Dr. Mehta', room: 'C-205', batch: 'A1', source: 'sheet' },
]

describe('time and cell helpers', () => {
  it('reads clock times with or without am/pm', () => {
    expect(parseTimeValue('9:00')).toBe('09:00')
    expect(parseTimeValue('09:30')).toBe('09:30')
    expect(parseTimeValue('9.15')).toBe('09:15')
    expect(parseTimeValue('2')).toBe('14:00')
    expect(parseTimeValue('2 pm')).toBe('14:00')
    expect(parseTimeValue('12:30 am')).toBe('00:30')
    expect(parseTimeValue('10:00 am')).toBe('10:00')
    expect(parseTimeValue('banana')).toBeNull()
  })

  it('reads a time range', () => {
    expect(parseTimeRange('9:00-10:00')).toEqual({ start: '09:00', end: '10:00' })
    expect(parseTimeRange('9 am – 10 am')).toEqual({ start: '09:00', end: '10:00' })
    expect(parseTimeRange('09:00 to 10:30')).toEqual({ start: '09:00', end: '10:30' })
    expect(parseTimeRange('9:00')).toBeNull()
  })

  it('splits a grid cell into subject, teacher and room', () => {
    expect(parseCellParts('Maths / Mr Rao / Room 101')).toEqual({ subject: 'Maths', teacher: 'Mr Rao', room: 'Room 101' })
    expect(parseCellParts('Maths\nMr Rao\nC-204')).toEqual({ subject: 'Maths', teacher: 'Mr Rao', room: 'C-204' })
    expect(parseCellParts('Physics (Lab 2)')).toEqual({ subject: 'Physics', teacher: '', room: 'Lab 2' })
    expect(parseCellParts('DBMS @ C-204')).toEqual({ subject: 'DBMS', teacher: '', room: 'C-204' })
    expect(parseCellParts('Data Structures')).toEqual({ subject: 'Data Structures', teacher: '', room: '' })
  })

  it('prints a readable time or period label', () => {
    expect(classWhenText(tuesday[0])).toBe('09:00 – 10:00')
    expect(classWhenText({ ...tuesday[0], start: '', end: '', period: 'P2' })).toBe('Period P2')
    expect(classWhenText({ ...tuesday[0], start: '', end: '', period: '' })).toBe('Time not set')
  })
})

describe('CSV list sheet', () => {
  const csv = [
    'Day,Start,End,Subject,Class Teacher,Room,Batch',
    'Monday,09:00,10:00,Data Structures,Prof. Rao,C-204,A1',
    'Monday,10:00,11:00,Discrete Maths,,C-205,',
  ].join('\n')

  const csvWithTime = [
    'Day,Time,Subject,Faculty,Location,Batch',
    'Tuesday,9:00-10:00,DBMS,Dr. Iyer,Lab 2,A1',
    'Tuesday,,Operating Systems,Mr. Khan,B-102,B',
  ].join('\n')

  it('reads rows with separate Start/End columns and a combined Time column', () => {
    const parsed = parseTimetableRows(parseCsv(csv))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.format).toBe('list')
    expect(parsed.classes).toHaveLength(2)
    expect(parsed.classes[0]).toMatchObject({
      day: 0,
      start: '09:00',
      end: '10:00',
      subject: 'Data Structures',
      teacher: 'Prof. Rao',
      room: 'C-204',
      batch: 'A1',
    })
    expect(parsed.classes[1]).toMatchObject({ subject: 'Discrete Maths', teacher: '', room: 'C-205', batch: '' })

    const timed = parseTimetableRows(parseCsv(csvWithTime))
    expect(timed.ok).toBe(true)
    if (!timed.ok) return
    expect(timed.format).toBe('list')
    expect(timed.classes).toHaveLength(2)
    // "9:00-10:00" in one Time column fills both start and end.
    expect(timed.classes[0]).toMatchObject({ day: 1, start: '09:00', end: '10:00', subject: 'DBMS', teacher: 'Dr. Iyer', room: 'Lab 2', batch: 'A1' })
    // A class with no time keeps its subject and batch and says "Time not set".
    expect(timed.classes[1]).toMatchObject({ subject: 'Operating Systems', start: '', end: '', batch: 'B', period: '' })
    expect(classWhenText(timed.classes[1])).toBe('Time not set')
  })

  it('carries the day down and treats a day-only row as a heading', () => {
    const rows = [
      ['Day', 'Period', 'Subject', 'Room'],
      ['Wednesday'],
      ['', 'P1', 'Maths', 'C-101'],
      ['', 'P2', 'Physics', 'C-102'],
    ]
    const parsed = parseTimetableRows(rows)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.classes.map((item) => item.day)).toEqual([2, 2])
    expect(parsed.classes.map((item) => item.period)).toEqual(['P1', 'P2'])
  })

  it('reads quoted CSV cells and semicolon-separated sheets', () => {
    const rows = parseCsv('Day;Subject;Teacher\nMon;"Maths, Advanced";"Mr Rao"\n')
    expect(rows[1]).toEqual(['Mon', 'Maths, Advanced', 'Mr Rao'])
  })
})

describe('Excel (.xlsx) sheet', () => {
  it('reads an .xlsx workbook with a title row above the header', async () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      ['Weekly Timetable — CSE A1'],
      [],
      ['Day', 'Start time', 'End time', 'Subject', 'Teacher', 'Room', 'Batch'],
      ['Tuesday', '9:00 AM', '10:00 AM', 'DBMS', 'Dr. Iyer', 'C-204', 'A1'],
      ['Tuesday', '10:00 AM', '11:00 AM', 'DBMS Lab', 'Dr. Iyer', 'Lab 2', 'A1'],
    ])
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, sheet, 'Timetable')
    const buffer = XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer

    const read = await readTimetableFile({ name: 'my-timetable.xlsx', arrayBuffer: async () => buffer })
    expect(read.ok).toBe(true)
    if (!read.ok) return
    expect(read.fileName).toBe('my-timetable.xlsx')
    expect(read.format).toBe('list')
    expect(read.classes).toHaveLength(2)
    expect(read.classes[0]).toMatchObject({
      day: 1,
      start: '09:00',
      end: '10:00',
      subject: 'DBMS',
      teacher: 'Dr. Iyer',
      room: 'C-204',
      batch: 'A1',
    })
  })
})

describe('grid sheets', () => {
  it('reads a grid with day columns and a time column on the left', () => {
    const rows = [
      ['Time', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      ['Batch', 'A1'],
      ['9:00-10:00', 'Maths / Mr Rao / Room 101', '', 'DBMS / Dr Iyer / Lab 2', '', ''],
      ['10:00-11:00', '', 'Physics (Room C-204)', '', '', ''],
      ['Lunch', '', '', '', '', ''],
    ]
    const parsed = parseTimetableRows(rows)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.format).toBe('day-grid')
    expect(parsed.sheetBatch).toBe('A1')
    expect(parsed.classes).toHaveLength(3)
    expect(parsed.classes[0]).toMatchObject({
      day: 0,
      start: '09:00',
      end: '10:00',
      subject: 'Maths',
      teacher: 'Mr Rao',
      room: 'Room 101',
      batch: 'A1',
    })
    expect(parsed.classes[1]).toMatchObject({ day: 2, subject: 'DBMS', teacher: 'Dr Iyer', room: 'Lab 2', batch: 'A1' })
    expect(parsed.classes[2]).toMatchObject({ day: 1, subject: 'Physics', room: 'Room C-204', batch: 'A1' })
    expect(parsed.warnings[0]).toMatch(/Skipped 1 break/)
  })

  it('reads a grid with period columns and days down the side', () => {
    const rows = [
      ['Day', 'P1', 'P2', 'P3', 'Batch'],
      ['Monday', 'Data Structures', '', 'Maths', 'A1'],
      ['Tuesday', '', 'DBMS / Dr Iyer / Lab 2', 'OS', 'A2'],
    ]
    const parsed = parseTimetableRows(rows)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.format).toBe('period-grid')
    expect(parsed.classes).toHaveLength(4)
    expect(parsed.classes[0]).toMatchObject({ day: 0, period: 'P1', subject: 'Data Structures', batch: 'A1' })
    expect(parsed.classes[2]).toMatchObject({ day: 1, period: 'P2', subject: 'DBMS', teacher: 'Dr Iyer', room: 'Lab 2', batch: 'A2' })
    expect(parsed.classes[3]).toMatchObject({ day: 1, period: 'P3', subject: 'OS', batch: 'A2' })
  })

  it('reads a period grid whose column headers are clock times', () => {
    const rows = [
      ['Period', 'Monday', 'Tuesday'],
      ['9:00-10:00', 'Maths', 'Physics'],
      ['10:00-11:00', 'Chemistry', ''],
    ]
    const parsed = parseTimetableRows(rows)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.format).toBe('day-grid')
    expect(parsed.classes[0]).toMatchObject({ day: 0, start: '09:00', end: '10:00', subject: 'Maths' })
    expect(parsed.classes[1]).toMatchObject({ day: 1, start: '09:00', subject: 'Physics' })
    expect(parsed.classes[2]).toMatchObject({ day: 0, start: '10:00', end: '11:00', subject: 'Chemistry' })
  })
})

describe('messy headers and plain errors', () => {
  it('finds a header row under title lines with loose column names', () => {
    const rows = [
      ['Weekly Timetable (Semester 5)'],
      ['Class: CSE A1'],
      ['Weekday', 'Start Time', 'End Time', 'Course Name', 'Faculty Name', 'Location / Venue', 'Batch / Section'],
      ['Monday', '9.00', '10.00', 'Data Structures', 'Prof. Rao', 'C-204', 'A1'],
      ['Tuesday (Day 2)', '10 am', '11 am', 'DBMS', 'Dr. Iyer', 'Lab 2', 'A1'],
    ]
    const parsed = parseTimetableRows(rows)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.classes).toHaveLength(2)
    expect(parsed.classes[0]).toMatchObject({ day: 0, start: '09:00', end: '10:00', teacher: 'Prof. Rao', room: 'C-204' })
    expect(parsed.classes[1]).toMatchObject({ day: 1, start: '10:00', end: '11:00', batch: 'A1' })
  })

  it('treats an "Hours" column with times as a time range and with numbers as periods', () => {
    const timed = parseTimetableRows([
      ['Day', 'Hours', 'Subject'],
      ['Mon', '9:00-10:00', 'Maths'],
    ])
    expect(timed.ok).toBe(true)
    if (timed.ok) expect(timed.classes[0]).toMatchObject({ start: '09:00', end: '10:00', period: '' })

    const numbered = parseTimetableRows([
      ['Day', 'Hours', 'Subject'],
      ['Mon', '2', 'Maths'],
    ])
    expect(numbered.ok).toBe(true)
    if (numbered.ok) expect(numbered.classes[0]).toMatchObject({ start: '', end: '', period: '2' })
  })

  it('says which row and column is wrong', () => {
    const badDay = parseTimetableRows([
      ['Day', 'Start', 'Subject', 'Room'],
      ['Funday', '9:00', 'Maths', 'C-101'],
    ])
    expect(badDay.ok).toBe(false)
    if (badDay.ok) return
    expect(badDay.errors[0]).toContain('Row 2')
    expect(badDay.errors[0]).toContain('"Funday" is not a day')

    const badTime = parseTimetableRows([
      ['Day', 'Time', 'Subject'],
      ['Mon', 'banana', 'Maths'],
    ])
    expect(badTime.ok).toBe(false)
    if (badTime.ok) return
    expect(badTime.errors[0]).toContain('Row 2')
    expect(badTime.errors[0]).toContain('"banana" is not a time or period')
    expect(badTime.errors[0]).toContain('column B (Time)')

    const badEnd = parseTimetableRows([
      ['Day', 'Start', 'End', 'Subject'],
      ['Mon', '11:00', '10:00', 'Maths'],
    ])
    expect(badEnd.ok).toBe(false)
    if (!badEnd.ok) expect(badEnd.errors[0]).toContain('is not after the start time')

    const noSubject = parseTimetableRows([
      ['Day', 'Time', 'Subject'],
      ['Mon', '9:00-10:00', ''],
    ])
    expect(noSubject.ok).toBe(false)
    if (!noSubject.ok) expect(noSubject.errors[0]).toMatch(/Row 2.*subject is empty/i)

    const noHeader = parseTimetableRows([
      ['hello', 'world'],
      ['foo', 'bar'],
    ])
    expect(noHeader.ok).toBe(false)
    if (!noHeader.ok) expect(noHeader.errors[0]).toMatch(/No header row found/)
  })

  it('refuses the wrong file type with a plain message', async () => {
    const read = await readTimetableFile({ name: 'notes.pdf', arrayBuffer: async () => new ArrayBuffer(4) })
    expect(read.ok).toBe(false)
    if (!read.ok) expect(read.errors[0]).toContain('is not a .csv or .xlsx file')
  })
})

describe('batch filter and storage helpers', () => {
  it('hides rows for another batch, keeps blank-batch rows, and covers sub-batches', () => {
    const rows: TimetableClass[] = [
      { ...tuesday[0], id: 'all', batch: '' },
      { ...tuesday[0], id: 'a', batch: 'A' },
      { ...tuesday[0], id: 'a1', batch: 'A1' },
      { ...tuesday[0], id: 'split', batch: 'A1 / A2' },
      { ...tuesday[0], id: 'b', batch: 'B' },
      { ...tuesday[0], id: 'c', batch: 'C' },
      { ...tuesday[0], id: 'c2', batch: 'C2' },
    ]
    expect(filterClasses(rows, 'A1').map((item) => item.id)).toEqual(['all', 'a', 'a1', 'split'])
    expect(filterClasses(rows, 'A2').map((item) => item.id)).toEqual(['all', 'a', 'split'])
    // Choosing the parent batch A does not pull in the A1-only rows.
    expect(filterClasses(rows, 'A').map((item) => item.id)).toEqual(['all', 'a'])
    expect(filterClasses(rows, 'B').map((item) => item.id)).toEqual(['all', 'b'])
    // A row for batch C covers C1 and C2; a row for C2 alone does not cover C1.
    expect(filterClasses(rows, 'C1').map((item) => item.id)).toEqual(['all', 'c'])
    expect(filterClasses(rows, 'C2').map((item) => item.id)).toEqual(['all', 'c', 'c2'])
    expect(classMatchesBatch('a-1', 'A1')).toBe(true)
    expect(classMatchesBatch('A1', 'B')).toBe(false)
  })

  it('offers only the batches present in the sheet, and picks a default', () => {
    const options = batchOptions([...tuesday, { ...tuesday[0], id: 'x', batch: 'D1' }], 'A1')
    expect(options).toEqual(['A1', 'B', 'D1'])
    expect(options).not.toContain('C')
    expect(batchOptions(tuesday, '')).toEqual(['A1', 'B'])
    expect(defaultBatch(tuesday, '', '')).toBe('A1')
    expect(defaultBatch(tuesday, '', 'B')).toBe('B')
    expect(defaultBatch(tuesday, 'A2', 'B')).toBe('B')
    expect(defaultBatch([tuesday[0]], 'A2', '')).toBe('A2')
  })

  it('reads faculty codes into full names from the sheet table', () => {
    const rows = [
      ['Subjects', 'Faculty', 'Credits'],
      ['Service Learning (SL)', 'Dr. Aditi Saxena (ADS)', '4'],
      ['Deep Learning (DL)', 'Dr. Tanveer Ahmed (TAA)', '3'],
      ['NLP (NLP)', 'Mr. Mayur Gaikwad (MAG)', '3'],
      ['Other', 'Aditi Saxena (ADS)', '1'],
    ]
    const map = extractFacultyMap(rows)
    expect(map).toMatchObject({
      ADS: 'Dr. Aditi Saxena',
      TAA: 'Dr. Tanveer Ahmed',
      MAG: 'Mr. Mayur Gaikwad',
    })
    // A subject code in parentheses is not a faculty name.
    expect(map.SL).toBeUndefined()
    expect(map.NLP).toBeUndefined()
    expect(resolveFacultyName('HRA', map)).toBe('Mr. Harshad Raut')
    expect(resolveFacultyName('MAG', map)).toBe('Mr. Mayur Gaikwad')
    expect(resolveFacultyName('XYZ', map)).toBe('XYZ')
    expect(resolveFacultyName('', map)).toBe('')

    // Parsed classes get the same names applied.
    const mapped = applyFaculty([{ ...tuesday[0], teacher: 'TAA' }, { ...tuesday[0], teacher: 'GES' }], map)
    expect(mapped[0].teacher).toBe('Dr. Tanveer Ahmed')
    expect(mapped[1].teacher).toBe('GES')
  })

  it('adds, edits and deletes one class', () => {
    let store: TimetableStore = emptyTimetable()
    store = upsertClass(store, tuesday[0])
    store = upsertClass(store, tuesday[1])
    expect(store.classes).toHaveLength(2)
    store = upsertClass(store, { ...tuesday[0], subject: 'Algorithms' })
    expect(store.classes).toHaveLength(2)
    expect(store.classes.find((item) => item.id === 'c1')?.subject).toBe('Algorithms')
    store = removeClass(store, 'c1')
    expect(store.classes.map((item) => item.id)).toEqual(['c2'])
  })
})

describe('today view logic', () => {
  it('shows the running class as next, with the rest of the day after it', () => {
    const view = todaySchedule(tuesday, 'A1', tuesdayMorning)
    expect(view.today.map((item) => item.subject)).toEqual(['Data Structures', 'Operating Systems'])
    expect(view.next?.subject).toBe('Data Structures')
    expect(view.nextIsNow).toBe(true)
    expect(view.rest.map((item) => item.subject)).toEqual(['Operating Systems'])
  })

  it('moves to the next class at the end time, then to tomorrow after the last class', () => {
    const atTen = todaySchedule(tuesday, 'A1', new Date(2026, 11, 15, 10, 0))
    expect(atTen.next?.subject).toBe('Operating Systems')
    expect(atTen.nextIsNow).toBe(true)
    expect(atTen.rest).toEqual([])

    const after = todaySchedule(tuesday, 'A1', new Date(2026, 11, 15, 12, 30))
    expect(after.next).toBeNull()
    expect(after.nextDayFirst?.subject).toBe('DBMS')
    expect(after.nextDayLabel).toBe('Tomorrow')
    expect(after.nextDayOffset).toBe(1)
  })

  it('respects the chosen batch and finds the next day with classes', () => {
    const view = todaySchedule(tuesday, 'B', tuesdayMorning)
    expect(view.next?.subject).toBe('Data Structures')
    expect(view.rest.map((item) => item.subject)).toEqual(['Physics'])

    // Wednesday evening: Thursday has no classes, so Friday's first class is shown as the next day.
    const fridayOnly: TimetableClass[] = [{ ...tuesday[0], id: 'f', day: 4, subject: 'Friday Lab' }]
    const late = todaySchedule(fridayOnly, 'A1', new Date(2026, 11, 16, 18, 0))
    expect(late.next).toBeNull()
    expect(late.nextDayFirst?.subject).toBe('Friday Lab')
    expect(late.nextDayLabel).toBe('Friday')
    expect(late.nextDayOffset).toBe(2)
  })

  it('returns an empty next day when the timetable has no classes for that batch', () => {
    const onlyA1 = tuesday.filter((item) => item.batch === 'A1')
    const view = todaySchedule(onlyA1, 'C3', tuesdayMorning)
    expect(view.today).toEqual([])
    expect(view.next).toBeNull()
    expect(view.nextDayFirst).toBeNull()
  })
})

describe('timetable on the calendar', () => {
  it('expands classes into weekly events with their own colour, teacher and room', () => {
    const events = eventsFromTimetable(tuesday, 'A1', new Date(2026, 11, 15, 8, 0))
    expect(events.length).toBeGreaterThan(4)
    expect(events.every((event) => event.kind === 'timetable' && event.source === 'timetable')).toBe(true)
    expect(TIMETABLE_COLOUR).toBe('#0EA5A4')
    const first = events[0]
    expect(first.title).toBe('Data Structures')
    expect(first.course).toBe('Prof. Rao')
    expect(first.teacher).toBe('Prof. Rao')
    expect(first.location).toBe('C-204')
    expect(first.batch).toBe('A1')
    const physics = events.find((event) => event.title === 'Physics')
    expect(physics).toBeUndefined()
    // Every instance sits on a Tuesday at 09:00 local time.
    for (const event of events.filter((item) => item.title === 'Data Structures')) {
      const at = new Date(event.at)
      expect(at.getDay()).toBe(2)
      expect(at.getHours()).toBe(9)
    }
  })

  it('merges Moodle items, feed items, own events and timetable classes in time order', () => {
    const snapshot = {
      assignments: [],
      announcements: [],
      calendarEvents: [
        {
          id: 'cal-101',
          title: 'Extra class: Data Structures',
          start: new Date(2026, 11, 15, 10, 0).toISOString(),
          end: null,
          allDay: false,
          courseName: 'Data Structures',
          location: null,
          url: '',
          description: null,
        },
      ],
    }
    const merged = mergeEvents(snapshot, [], [], tuesday, 'A1', new Date(2026, 11, 15, 8, 0))
    expect(merged.some((event) => event.kind === 'event' && event.title === 'Extra class: Data Structures')).toBe(true)
    expect(merged.some((event) => event.kind === 'timetable')).toBe(true)
    const sorted = [...merged].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    expect(merged).toEqual(sorted)
  })

  it('includes weekly classes, teachers and rooms in the .ics export', () => {
    const snapshot = {
      fetchedAt: '2026-12-15T00:00:00.000Z',
      baseUrl: 'https://lms.sitpune.edu.in',
      user: { fullName: 'Aarav Sharma', username: '22CS101' },
      courses: [],
      attendance: [],
      assignments: [],
      announcements: [],
      resources: [],
      calendarEvents: [],
      warnings: [],
    }
    const ics = buildIcs(snapshot, { timetable: tuesday, batch: 'A1', now: new Date(2026, 11, 15, 8, 0) })
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('RRULE:FREQ=WEEKLY;COUNT=40')
    expect(ics).toContain('SUMMARY:Data Structures')
    expect(ics).toContain('LOCATION:C-204')
    expect(ics).toContain('DESCRIPTION:Teacher: Prof. Rao')
    expect(ics).toContain('SUMMARY:Operating Systems')
    expect(ics).not.toContain('SUMMARY:Physics')
    expect(ics).toContain('UID:timetable-c1@sit-intelligence')

    const allDay = { ...tuesday[0], id: 'no-time', start: '', end: '', period: 'P4', subject: 'Library' }
    const icsAllDay = buildIcs(snapshot, { timetable: [allDay], batch: '', now: new Date(2026, 11, 15, 8, 0) })
    expect(icsAllDay).toContain('DTSTART;VALUE=DATE:20261215')
    expect(icsAllDay).toContain('SUMMARY:Library')
  })
})

describe('Moodle calendar reader', () => {
  it('reads dated events from the Moodle calendar page and skips rows without a date', () => {
    const now = new Date(2026, 11, 15, 8, 0)
    const events = parseCalendarEvents(calendarHtml, 'https://lms.sitpune.edu.in', now)
    expect(events.map((event) => event.title)).toEqual(['Extra class: Data Structures', 'DBMS Unit Test', 'Winter break'])

    expect(events[0]).toMatchObject({
      id: 'cal-101',
      start: new Date(2026, 11, 15, 10, 0).toISOString(),
      end: new Date(2026, 11, 15, 11, 0).toISOString(),
      allDay: false,
      courseName: 'Data Structures',
      url: 'https://lms.sitpune.edu.in/calendar/view.php?view=day&time=1',
    })
    expect(events[1]).toMatchObject({
      id: 'cal-88',
      start: new Date(2026, 11, 16, 14, 0).toISOString(),
      end: new Date(2026, 11, 16, 15, 0).toISOString(),
      courseName: 'Database Systems',
      location: 'Hall 2',
      url: 'https://lms.sitpune.edu.in/mod/quiz/view.php?id=88',
    })
    expect(events[2]).toMatchObject({ title: 'Winter break', allDay: true, start: new Date(2026, 11, 25, 12, 0).toISOString() })
  })

  it('reads date lines with and without a year, and returns nothing for a page with no events', () => {
    const now = new Date(2026, 11, 15, 8, 0)
    expect(parseCalendarWhen('Tuesday, 16 December, 10:00 AM', now)).toEqual({
      start: new Date(2026, 11, 16, 10, 0).toISOString(),
      end: null,
      allDay: false,
    })
    // A December line seen in January belongs to the next December.
    const january = new Date(2027, 0, 5, 8, 0)
    expect(parseCalendarWhen('20 December', january)?.start).toBe(new Date(2027, 11, 20, 12, 0).toISOString())
    expect(parseCalendarWhen('no date here', now)).toBeNull()
    expect(parseCalendarEvents('<html><body><p>No events</p></body></html>', 'https://lms.example.test', now)).toEqual([])
  })
})

describe('real SIT master timetable (sheet TY-A)', () => {
  const dumpText = tyARawDump
  const dumpRows = parseCsv(dumpText)
  // The real sheet runs to row 988; the rows after the day blocks are empty
  // or hold the subject/credits table, which must be skipped.
  const fullRows: string[][] = [
    ...dumpRows,
    ...Array.from({ length: Math.max(0, 988 - dumpRows.length) }, () => ['']),
  ]

  function referenceRows() {
    return parseCsv(tyAReference)
      .slice(1)
      .filter((row) => row.some((cell) => cell.trim().length > 0))
      .map((row) => ({
        day: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].indexOf((row[0] ?? '').trim()),
        start: (row[1] ?? '').trim(),
        end: (row[2] ?? '').trim(),
        subject: (row[3] ?? '').trim(),
        teacher: (row[4] ?? '').trim(),
        room: (row[5] ?? '').trim(),
        batch: (row[6] ?? '').trim(),
      }))
  }

  function sortKey(item: { day: number; start: string; subject: string; batch: string }) {
    return `${item.day}|${item.start}|${item.subject}|${item.batch}`
  }

  it('parses the 3-row day-block sheet from the real tab dump and matches the reference parse', () => {
    const parsed = parseTimetableRows(fullRows)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.format).toBe('block-grid')

    const reference = referenceRows()
    expect(reference).toHaveLength(33)
    expect(parsed.classes).toHaveLength(33)

    const faculty = extractFacultyMap(fullRows)
    const actual = parsed.classes
      .map((item) => ({
        day: item.day,
        start: item.start,
        end: item.end,
        subject: item.subject,
        teacher: item.teacher,
        room: item.room,
        batch: item.batch,
      }))
      .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
    // Codes with a name in the sheet (or the confirmed fallback) come back as
    // full names; codes without one stay as printed.
    const expected = reference
      .map((item) => ({ ...item, teacher: resolveFacultyName(item.teacher, faculty) }))
      .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
    expect(actual).toEqual(expected)
  })

  it('gives batch A1 the right Monday: common classes plus only the A1 lab', () => {
    const parsed = parseTimetableRows(fullRows)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const mondayA1 = parsed.classes.filter((item) => item.day === 0 && classMatchesBatch(item.batch, 'A1'))
    expect(
      mondayA1.map((item) => ({
        subject: item.subject,
        start: item.start,
        end: item.end,
        room: item.room,
        teacher: item.teacher,
        batch: item.batch,
      })),
    ).toEqual([
      { subject: 'FAAI', start: '09:00', end: '09:55', room: '502', teacher: 'Mr. Harshad Raut', batch: '' },
      { subject: 'DL', start: '09:55', end: '10:50', room: '502', teacher: 'Dr. Tanveer Ahmed', batch: '' },
      { subject: 'CN', start: '10:55', end: '11:50', room: '503', teacher: 'GES', batch: '' },
      { subject: 'DL Lab', start: '12:45', end: '14:30', room: 'IMAC Lab', teacher: 'Dr. Tanveer Ahmed', batch: 'A1' },
      { subject: 'Mentor-Mentee Meeting', start: '14:30', end: '15:25', room: '503', teacher: '', batch: '' },
      { subject: 'AIE', start: '15:25', end: '16:20', room: '502', teacher: 'ASH', batch: '' },
    ])
    // A1 must not see the A2 or A3 labs.
    expect(mondayA1.some((item) => item.subject === 'DV Lab' || item.subject === 'NLP Lab')).toBe(false)
    // A2 sees the DV Lab, not the A1 DL Lab.
    const mondayA2 = filterClasses(parsed.classes, 'A2').filter((item) => item.day === 0)
    expect(mondayA2.filter((item) => item.subject.endsWith('Lab')).map((item) => `${item.subject}:${item.batch}`)).toEqual([
      'DV Lab:A2',
    ])
  })

  it('treats "A - SL-ADS" as the whole batch A and keeps the open elective room text', () => {
    const parsed = parseTimetableRows(fullRows)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const saturday = parsed.classes.filter((item) => item.day === 5)
    expect(saturday).toHaveLength(2)
    expect(saturday[0]).toMatchObject({
      subject: 'SL',
      teacher: 'Dr. Aditi Saxena',
      room: 'DS&AI Lab',
      batch: 'A',
      start: '12:45',
      end: '14:30',
    })
    expect(saturday[1]).toMatchObject({ subject: 'SL', batch: 'A', start: '14:30', end: '16:20' })
    // A batch "A" class shows for A1, A2 and A3 as well.
    expect(filterClasses(parsed.classes, 'A1').filter((item) => item.day === 5)).toHaveLength(2)
    expect(filterClasses(parsed.classes, 'A2').filter((item) => item.day === 5)).toHaveLength(2)

    const elective = parsed.classes.find((item) => item.day === 1 && item.subject.startsWith('ICC/FM'))
    expect(elective).toMatchObject({
      subject: 'ICC/FM (Open Ele.)',
      teacher: '',
      room: '(ICC1-503/ICC-504) FM(501)',
      batch: '',
      start: '10:55',
      end: '11:50',
    })
  })

  it('reads a lab cell into batch, subject, teacher and room', () => {
    expect(parseBatchLabCell('A1-DL Lab-TAA (IMAC Lab)')).toEqual({
      batch: 'A1',
      subject: 'DL Lab',
      teacher: 'TAA',
      room: 'IMAC Lab',
    })
    expect(parseBatchLabCell('A - SL-ADS (DS&AI  Lab)')).toEqual({
      batch: 'A',
      subject: 'SL',
      teacher: 'ADS',
      room: 'DS&AI Lab',
    })
    expect(parseBatchLabCell('Mentor -Mentee Meeting (503)')).toBeNull()
    expect(parseBatchLabCell('FAAI')).toBeNull()
    expect(parseBatchLabCell('Lunch Break')).toBeNull()
  })

  it('scores a timetable sheet above room lists and subject tables', () => {
    const roomList = [
      ['Sr No', 'Room No', 'Lab Name'],
      ['1', '502', 'Classroom'],
      ['2', 'IMAC Lab', 'AI Lab'],
    ]
    const subjectTable = [
      ['Subjects', 'Faculty', 'Credits'],
      ['Service Learning (SL)', 'Dr. Aditi Saxena (ADS)', '4'],
    ]
    expect(timetableSheetScore(roomList)).toBe(0)
    expect(timetableSheetScore(subjectTable)).toBe(0)
    expect(timetableSheetScore(fullRows)).toBeGreaterThan(100)
  })

  async function buildMasterWorkbook(): Promise<ArrayBuffer> {
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(
      book,
      XLSX.utils.aoa_to_sheet([
        ['Sr No', 'Room No', 'Lab Name'],
        ['1', '502', 'Classroom'],
        ['2', 'IMAC Lab', 'AI Lab'],
      ]),
      'Classroom Lab Nomenclature',
    )
    XLSX.utils.book_append_sheet(
      book,
      XLSX.utils.aoa_to_sheet([
        ['Date', 'Day', 'Subject'],
        ['20 Dec', 'Monday', 'Unit Test'],
      ]),
      'B.Tech-AB-Unit Test Week',
    )
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(fullRows.map((row) => row.map((cell) => cell.trim()))), 'TY-A')
    XLSX.utils.book_append_sheet(
      book,
      XLSX.utils.aoa_to_sheet([
        ['Subjects', 'Faculty', 'Credits'],
        ['Service Learning (SL)', 'Dr. Aditi Saxena (ADS)', '4'],
      ]),
      'M.Tech-FY',
    )
    return XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  }

  it('finds and reads the TY-A sheet in a multi-sheet workbook automatically', async () => {
    const buffer = await buildMasterWorkbook()
    const sheets = await readXlsxSheets(buffer)
    expect(sheets.map((sheet) => sheet.name)).toEqual([
      'Classroom Lab Nomenclature',
      'B.Tech-AB-Unit Test Week',
      'TY-A',
      'M.Tech-FY',
    ])
    expect(pickTimetableSheet(sheets)?.name).toBe('TY-A')

    const read = await readTimetableFile({ name: 'Master TT-26-27-ODD Sem.xlsx', arrayBuffer: async () => buffer })
    expect(read.ok).toBe(true)
    if (!read.ok) return
    expect(read.sheetName).toBe('TY-A')
    expect(read.sheets).toEqual([
      'Classroom Lab Nomenclature',
      'B.Tech-AB-Unit Test Week',
      'TY-A',
      'M.Tech-FY',
    ])
    expect(read.format).toBe('block-grid')
    expect(read.classes).toHaveLength(33)
    const mondayA1 = filterClasses(read.classes, 'A1').filter((item) => item.day === 0)
    expect(mondayA1.map((item) => item.subject)).toEqual([
      'FAAI',
      'DL',
      'CN',
      'DL Lab',
      'Mentor-Mentee Meeting',
      'AIE',
    ])
  })

  it('lets the student read another sheet from the same workbook', async () => {
    const buffer = await buildMasterWorkbook()
    const wrong = await readTimetableFile(
      { name: 'Master TT-26-27-ODD Sem.xlsx', arrayBuffer: async () => buffer },
      { sheetName: 'Classroom Lab Nomenclature' },
    )
    expect(wrong.ok).toBe(false)
    if (wrong.ok) return
    // The sheet list comes back so the picker can offer TY-A next.
    expect(wrong.sheets).toContain('TY-A')
    expect(wrong.sheetName).toBe('Classroom Lab Nomenclature')

    const right = await readTimetableFile(
      { name: 'Master TT-26-27-ODD Sem.xlsx', arrayBuffer: async () => buffer },
      { sheetName: 'TY-A' },
    )
    expect(right.ok).toBe(true)
    if (right.ok) expect(right.classes).toHaveLength(33)
  })

  it('picks a plain list timetable sheet over a room list in another workbook', async () => {
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(
      book,
      XLSX.utils.aoa_to_sheet([
        ['Sr No', 'Room No', 'Lab Name'],
        ['1', '502', 'Classroom'],
      ]),
      'Classroom Lab Nomenclature',
    )
    XLSX.utils.book_append_sheet(
      book,
      XLSX.utils.aoa_to_sheet([
        ['Day', 'Start', 'End', 'Subject', 'Teacher', 'Room', 'Batch'],
        ['Monday', '09:00', '10:00', 'Maths', 'Mr Rao', '101', 'B1'],
      ]),
      'SY-B',
    )
    const buffer = XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
    const read = await readTimetableFile({ name: 'odd-sem.xlsx', arrayBuffer: async () => buffer })
    expect(read.ok).toBe(true)
    if (!read.ok) return
    expect(read.sheetName).toBe('SY-B')
    expect(read.classes).toHaveLength(1)
  })
})

describe('real Even Semester master workbook (AY 2026-27, AIML)', () => {
  const short = (item: TimetableClass) => ({
    day: item.day,
    start: item.start,
    end: item.end,
    subject: item.subject,
    teacher: item.teacher,
    room: item.room,
    batch: item.batch,
  })

  it('reads the TY-B class sheet from the attached rows', () => {
    const parsed = parseTimetableRows(TY_B_ROWS)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.format).toBe('period-grid')
    expect(parsed.classes).toHaveLength(61)
    const byDay = [0, 1, 2, 3, 4].map((day) => parsed.classes.filter((item) => item.day === day).length)
    expect(byDay).toEqual([17, 9, 12, 12, 11])

    // Every batch token on the sheet shows in the picker; nothing is hardcoded.
    const batches = batchOptions(parsed.classes)
    expect(batches).toEqual(['1A', '1B', '1C', '2A', '2B', '2C', 'B1', 'B2', 'B3'])
  })

  it('splits one TY-B day cell into one class per " | " entry with its own batch, room and teacher', () => {
    const parsed = parseTimetableRows(TY_B_ROWS)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const monday = parsed.classes.filter((item) => item.day === 0).map(short)
    expect(monday.slice(0, 2)).toEqual([
      { day: 0, start: '08:45', end: '09:40', subject: 'Generative Adversarial Networks', teacher: 'SSH', room: 'MtechL', batch: '2C' },
      { day: 0, start: '08:45', end: '09:40', subject: 'Generative Adversarial Networks', teacher: 'Ms. Suman Tanvar', room: 'DSAL', batch: '2A' },
    ])
    // 9:40 cell holds 4 entries, each its own class.
    expect(
      monday
        .filter((item) => item.start === '09:40')
        .map((item) => `${item.subject}|${item.teacher}|${item.batch}|${item.room}`),
    ).toEqual([
      'Generative Adversarial Networks-1|Dr. Geetanjali Sharma||A501',
      'Optimization Techniques for Machine Learning|Dr. Sangeeta Pant||A502',
      'Generative Adversarial Networks|SSH|2C|MtechL',
      'Generative Adversarial Networks|Ms. Suman Tanvar|2A|DSAL',
    ])
    // MON 12:30 cell has FSD-1, SS and EAI.
    expect(monday.filter((item) => item.start === '12:30').map((item) => item.subject)).toEqual([
      'Full Stack Development-1',
      'Speech Systems',
      'Embedded AI',
    ])
    // MON 2:25 vs 3:25 cells differ, so both stay separate.
    expect(monday.filter((item) => item.start === '14:25')).toHaveLength(3)
    expect(monday.filter((item) => item.start === '15:25')).toHaveLength(2)
  })

  it('filters TY-B by batch token 2A / 1C / B1', () => {
    const parsed = parseTimetableRows(TY_B_ROWS)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const monday2A = filterClasses(parsed.classes, '2A')
      .filter((item) => item.day === 0)
      .map((item) => `${item.start}:${item.subject}:${item.batch}`)
    expect(monday2A).toContain('08:45:Generative Adversarial Networks:2A')
    expect(monday2A).not.toContain('08:45:Generative Adversarial Networks:2C')
    // TUE 2:25 and 3:25 both hold CV; CV is theory, so it is not merged.
    const tuesday2A = filterClasses(parsed.classes, '2A').filter((item) => item.day === 1)
    expect(tuesday2A.filter((item) => item.subject === 'Computer Vision' && item.start === '14:25')).toHaveLength(1)
    expect(tuesday2A.filter((item) => item.subject === 'Computer Vision' && item.start === '15:25')).toHaveLength(1)
    // B1 gets its Thursday CV Lab and its Friday RL Lab.
    const b1 = filterClasses(parsed.classes, 'B1')
    expect(b1.filter((item) => item.subject.endsWith('Lab')).map((item) => `${item.day}:${item.subject}:${item.batch}:${item.room}`)).toContain(
      '3:Computer Vision Lab:B1:DSAL',
    )
    expect(b1.filter((item) => item.day === 4 && item.subject === 'Reinforcement Learning Lab')).toHaveLength(1)
    // No batch is hardcoded: the default is one of the sheet's own tokens.
    expect(batchOptions(parsed.classes)).toContain(defaultBatch(parsed.classes, '', ''))
  })

  it('merges a lab that repeats in two adjacent TY-B columns into one class', () => {
    const parsed = parseTimetableRows(TY_B_ROWS)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    // WED 8:45 + 9:40: two FSD batch labs, one class each, 08:45–10:35.
    const wedLabs = parsed.classes.filter((item) => item.day === 2 && item.start === '08:45')
    expect(wedLabs.map(short)).toEqual([
      { day: 2, start: '08:45', end: '10:35', subject: 'Full Stack Development', teacher: 'Mrs. Pratima Joshi', room: 'DSAL', batch: '2A' },
      { day: 2, start: '08:45', end: '10:35', subject: 'Full Stack Development', teacher: 'PRW', room: 'MDL', batch: '2B' },
    ])
    expect(parsed.classes.filter((item) => item.day === 2 && item.start === '09:40')).toHaveLength(0)
    // WED 2:25 + 3:25: four batch entries, merged to 14:25–16:20.
    const wedEvening = parsed.classes.filter((item) => item.day === 2 && item.start === '14:25')
    expect(wedEvening).toHaveLength(4)
    expect(wedEvening.every((item) => item.end === '16:20')).toBe(true)
    expect(wedEvening.map((item) => item.batch)).toEqual(['1A', '1A', '1B', '2B'])
    expect(parsed.classes.filter((item) => item.day === 2 && item.start === '15:25')).toHaveLength(0)
    // THU 8:45 + 9:40: CV Lab / RL Lab / CV Lab merged to 08:45–10:35.
    const thuLabs = parsed.classes.filter((item) => item.day === 3 && item.start === '08:45')
    expect(thuLabs.map((item) => `${item.subject}|${item.batch}|${item.room}|${item.end}`)).toEqual([
      'Computer Vision Lab|B1|DSAL|10:35',
      'Reinforcement Learning Lab|B2|MDL|10:35',
      'Computer Vision Lab|B3|DPAL|10:35',
    ])
    expect(parsed.classes.filter((item) => item.day === 3 && item.start === '09:40')).toHaveLength(0)
    // FRI 8:45 + 9:40: co-teacher differs in the second column, still one lab, both teachers kept.
    const friLabs = parsed.classes.filter((item) => item.day === 4 && item.start === '08:45')
    expect(friLabs).toHaveLength(3)
    expect(friLabs.every((item) => item.end === '10:35')).toBe(true)
    expect(friLabs.map((item) => item.teacher)).toEqual(['Dr. Dhanashree Barbole', 'Dr. Akshay Bhosale / Dr. Kumar Mohit', 'Dr. Ananya Bhattacharjee'])
    expect(parsed.classes.filter((item) => item.day === 4 && item.start === '09:40')).toHaveLength(0)
  })

  it('reads TY-B special cells: OE, PBL, meeting, library-style entries and room 501', () => {
    const parsed = parseTimetableRows(TY_B_ROWS)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const oe = parsed.classes.filter((item) => item.subject === 'OE')
    expect(oe).toHaveLength(3)
    expect(oe.every((item) => item.teacher === '' && item.room === 'A501/A502/C504' && item.batch === '')).toBe(true)

    const room501 = parsed.classes.find((item) => item.day === 0 && item.start === '11:35')
    expect(room501).toMatchObject({ subject: 'Full Stack Development-2', teacher: 'Mrs. Pratima Joshi', room: '501', batch: '' })

    const mentor = parsed.classes.find((item) => item.day === 2 && item.start === '13:25')
    expect(mentor).toMatchObject({ subject: 'Project Based Learning-II', teacher: '', room: 'C505', batch: '' })

    const pblMeeting = parsed.classes.find((item) => item.day === 4 && item.start === '14:25')
    expect(pblMeeting).toMatchObject({ subject: 'Project Based Learning-II', teacher: '', room: 'MDL', batch: '' })
    const deptMeeting = parsed.classes.find((item) => item.day === 4 && item.start === '15:25')
    expect(deptMeeting).toMatchObject({ subject: 'Department Meeting', teacher: '', room: 'MDL', batch: '' })
  })

  it('resolves TY-B subject codes and numbered codes from its own Subject table', () => {
    const map = extractSubjectMap(TY_B_ROWS)
    expect(resolveSubjectName('CV', map)).toBe('Computer Vision')
    expect(resolveSubjectName('RL', map)).toBe('Reinforcement Learning')
    expect(resolveSubjectName('CV Lab', map)).toBe('Computer Vision Lab')
    expect(resolveSubjectName('RL Lab', map)).toBe('Reinforcement Learning Lab')
    expect(resolveSubjectName('FSD', map)).toBe('Full Stack Development')
    expect(resolveSubjectName('FSD-2', map)).toBe('Full Stack Development-2')
    expect(resolveSubjectName('GAN-1', map)).toBe('Generative Adversarial Networks-1')
    expect(resolveSubjectName('OTML', map)).toBe('Optimization Techniques for Machine Learning')
    expect(resolveSubjectName('PBL', map)).toBe('Project Based Learning-II')
    expect(resolveSubjectName('OE', map)).toBe('OE')
    expect(resolveSubjectName('Unknown Code', map)).toBe('Unknown Code')

    const parsed = parseTimetableRows(TY_B_ROWS)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const subjects = new Set(parsed.classes.map((item) => item.subject))
    expect(subjects.has('Computer Vision')).toBe(true)
    expect(subjects.has('CV')).toBe(false)
  })

  it('reads the TY-A class sheet (Aditya\'s sheet) and resolves subject and faculty names', () => {
    const parsed = parseTimetableRows(TY_A_ROWS)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.format).toBe('period-grid')
    expect(parsed.classes).toHaveLength(60)
    const byDay = [0, 1, 2, 3, 4].map((day) => parsed.classes.filter((item) => item.day === day).length)
    expect(byDay).toEqual([17, 11, 12, 11, 9])
    expect(batchOptions(parsed.classes)).toEqual(['1A', '1B', '1C', '2A', '2B', '2C', 'A1', 'A2', 'A3'])

    // TUE 8:45 + 9:40: CV Lab / RL Lab / CV Lab merged, full subject names, full faculty names.
    const tueLabs = parsed.classes.filter((item) => item.day === 1 && item.start === '08:45')
    expect(tueLabs.map((item) => `${item.subject}|${item.teacher}|${item.batch}|${item.room}|${item.end}`)).toEqual([
      'Computer Vision Lab|Dr. Shivali Wagle|A1|MTechL|10:35',
      'Reinforcement Learning Lab|Dr. Rashmi Ashtagi|A2|CVL|10:35',
      'Computer Vision Lab|Dr. Amar Choudhary|A3|DSAL|10:35',
    ])
    expect(parsed.classes.filter((item) => item.day === 1 && item.start === '09:40')).toHaveLength(0)

    // RL | RAS/KVK | A501 resolves both faculty codes.
    const rl = parsed.classes.find((item) => item.day === 1 && item.subject === 'Reinforcement Learning' && item.start === '13:25')
    expect(rl).toMatchObject({ teacher: 'Dr. Rashmi Ashtagi / Dr. Ketan Kotecha', room: 'A501' })

    // THU 2:25 + 3:25: four entries merged to 14:25–16:20.
    const thuLate = parsed.classes.filter((item) => item.day === 3 && item.start === '14:25')
    expect(thuLate).toHaveLength(4)
    expect(thuLate.every((item) => item.end === '16:20')).toBe(true)
    expect(parsed.classes.filter((item) => item.day === 3 && item.start === '15:25')).toHaveLength(0)

    // FRI 2:25 + 3:25: OB + Department Meeting, one class each, no teacher on the meeting.
    const friLate = parsed.classes.filter((item) => item.day === 4 && item.start === '14:25')
    expect(friLate.map(short)).toEqual([
      { day: 4, start: '14:25', end: '16:20', subject: 'Organizational Behaviour', teacher: 'Dr. Prakash Pise', room: 'A501', batch: '' },
      { day: 4, start: '14:25', end: '16:20', subject: 'Department Meeting', teacher: '', room: 'MDL', batch: '' },
    ])

    // PBL | Mentor meeting | A501 and Library-style cells have no teacher.
    const pbl = parsed.classes.find((item) => item.day === 3 && item.start === '08:45')
    expect(pbl).toMatchObject({ subject: 'Project Based Learning-II', teacher: '', room: 'A501' })
    const pblFri = parsed.classes.filter((item) => item.day === 4 && item.start === '08:45')
    expect(pblFri).toHaveLength(1)
    expect(pblFri[0]).toMatchObject({ subject: 'Project Based Learning-II', teacher: '', room: 'DPAL', end: '10:35' })

    // OE cell keeps its three rooms.
    const oe = parsed.classes.filter((item) => item.subject === 'OE')
    expect(oe).toHaveLength(3)
    expect(oe.every((item) => item.teacher === '' && item.room === 'A501/A502/C504')).toBe(true)
  })

  it('filters TY-A batches A1/A2/A3 and 1A/2C without mixing labs', () => {
    const parsed = parseTimetableRows(TY_A_ROWS)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const tueA1 = filterClasses(parsed.classes, 'A1').filter((item) => item.day === 1 && item.subject.endsWith('Lab'))
    expect(tueA1.map((item) => `${item.subject}:${item.batch}:${item.start}-${item.end}`)).toEqual([
      'Computer Vision Lab:A1:08:45-10:35',
      'Reinforcement Learning Lab:A1:14:25-16:20',
    ])
    const tueA2 = filterClasses(parsed.classes, 'A2').filter((item) => item.day === 1 && item.subject.endsWith('Lab'))
    expect(tueA2.map((item) => `${item.subject}:${item.batch}`)).toEqual([
      'Reinforcement Learning Lab:A2',
      'Computer Vision Lab:A2',
    ])
    const wed1A = filterClasses(parsed.classes, '1A').filter((item) => item.day === 2 && item.batch !== '')
    expect(wed1A.map((item) => item.batch)).toEqual(['1A', '1A'])
    expect(filterClasses(parsed.classes, '2C').some((item) => item.batch === '2C')).toBe(true)
    expect(batchOptions(parsed.classes)).toContain(defaultBatch(parsed.classes, '', ''))
  })

  it('reads the per-teacher sheet best-effort and skips #REF! junk', () => {
    const parsed = parseTimetableRows(TEACHER_ROWS)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.format).toBe('period-grid')
    expect(parsed.classes).toHaveLength(6)
    expect(parsed.classes.every((item) => item.teacher === 'Ms. Suman Tanvar')).toBe(true)
    const monday = parsed.classes.filter((item) => item.day === 0)
    expect(monday).toHaveLength(3)
    expect(monday[0]).toMatchObject({ subject: 'GAN', room: 'DSAL', batch: '2A', start: '08:45', end: '09:40' })
    expect(monday[2]).toMatchObject({ subject: 'GAN', room: 'DSAL', batch: '1C', start: '15:25', end: '16:20' })
    const wed = parsed.classes.filter((item) => item.day === 2)
    expect(wed.map((item) => `${item.subject}|${item.room}|${item.batch}`)).toEqual(['ASD-OE-A|C505|SYA', 'GAN|DSAL|1B'])
    const fri = parsed.classes.filter((item) => item.day === 4)
    expect(fri).toHaveLength(1)
    expect(fri[0]).toMatchObject({ subject: 'ASD-OE-A', room: 'C505', batch: 'SYA,SYB,SYC' })
    expect(batchOptions(parsed.classes)).toEqual(['1B', '1C', '2A', 'SYA', 'SYB', 'SYC'])
    expect(parsed.classes.some((item) => /#REF/i.test(item.subject))).toBe(false)
  })

  it('returns a clear message for a teacher sheet with no readable classes', () => {
    const junk = [
      ['', 'Mr. Test Teacher'],
      ['PERIOD →', '1', '2'],
      ['TIME', '8:45 - 9:40', '9:40 - 10:35'],
      ['MON', '#REF!', '#REF!'],
      ['TUE', '#REF!', ''],
    ]
    const parsed = parseTimetableRows(junk)
    expect(parsed.ok).toBe(false)
    if (parsed.ok) return
    expect(parsed.errors[0]).toMatch(/No readable classes were found on this sheet/i)
  })

  it('prefers a class timetable grid over a teacher sheet, but a sheet pick always wins', async () => {
    expect(timetableSheetScore(TY_B_ROWS)).toBeGreaterThan(timetableSheetScore(TY_A_ROWS))
    expect(timetableSheetScore(TY_A_ROWS)).toBeGreaterThan(timetableSheetScore(TEACHER_ROWS))
    expect(timetableSheetScore(TEACHER_ROWS)).toBeGreaterThan(0)

    const sheets = EVEN_WORKBOOK_SHEETS.map((sheet) => ({ name: sheet.name, rows: sheet.rows }))
    expect(sheets.map((sheet) => sheet.name)).toEqual(['Ms. Suman Tanvar', 'TY-A', 'TY-B'])
    // Teacher sheet sits first on purpose: the default still picks a class grid.
    expect(pickTimetableSheet(sheets)?.name).toBe('TY-B')
    expect(pickTimetableSheet(sheets, 'TY-A')?.name).toBe('TY-A')
    expect(pickTimetableSheet(sheets, 'Ms. Suman Tanvar')?.name).toBe('Ms. Suman Tanvar')
    expect(pickTimetableSheet([{ name: 'Ms. Suman Tanvar', rows: TEACHER_ROWS }])?.name).toBe('Ms. Suman Tanvar')
  })

  async function buildEvenWorkbook(order = EVEN_WORKBOOK_SHEETS): Promise<ArrayBuffer> {
    const book = XLSX.utils.book_new()
    for (const sheet of order) {
      XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(sheet.rows), sheet.name)
    }
    return XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  }

  it('reads the whole Even Semester workbook, lists every sheet and honours the picked sheet', async () => {
    const buffer = await buildEvenWorkbook()
    const allSheets = await readXlsxSheets(buffer)
    // Every sheet is listed, including the per-teacher sheet, in workbook order.
    expect(allSheets.map((sheet) => sheet.name)).toEqual(['Ms. Suman Tanvar', 'TY-A', 'TY-B'])

    const auto = await readTimetableFile({ name: 'Master TimeTable_AIML_26_27_EvenSem_checked.xlsx', arrayBuffer: async () => buffer })
    expect(auto.ok).toBe(true)
    if (!auto.ok) return
    expect(auto.sheetName).toBe('TY-B')
    expect(auto.sheets).toEqual(['Ms. Suman Tanvar', 'TY-A', 'TY-B'])
    expect(auto.classes).toHaveLength(61)
    // Faculty names come from the whole workbook: SSH is named on the TY-A table.
    const tv = auto.classes.find((item) => item.day === 0 && item.batch === '2C')
    expect(tv).toMatchObject({ subject: 'Generative Adversarial Networks', teacher: 'Mr. Sohail Shaikh' })
    expect(auto.classes.find((item) => item.subject === 'Organizational Behaviour')?.teacher).toBe('Dr. Prakash Pise')

    const tya = await readTimetableFile({ name: 'Master TimeTable_AIML_26_27_EvenSem_checked.xlsx', arrayBuffer: async () => buffer }, { sheetName: 'TY-A' })
    expect(tya.ok).toBe(true)
    if (!tya.ok) return
    expect(tya.sheetName).toBe('TY-A')
    expect(tya.sheets).toEqual(['Ms. Suman Tanvar', 'TY-A', 'TY-B'])
    expect(tya.classes).toHaveLength(60)

    // A picked teacher sheet is parsed and shown with best-effort rows and shared names.
    const teacher = await readTimetableFile(
      { name: 'Master TimeTable_AIML_26_27_EvenSem_checked.xlsx', arrayBuffer: async () => buffer },
      { sheetName: 'Ms. Suman Tanvar' },
    )
    expect(teacher.ok).toBe(true)
    if (!teacher.ok) return
    expect(teacher.sheetName).toBe('Ms. Suman Tanvar')
    expect(teacher.sheets).toEqual(['Ms. Suman Tanvar', 'TY-A', 'TY-B'])
    expect(teacher.classes).toHaveLength(6)
    expect(teacher.classes[0]).toMatchObject({
      subject: 'Generative Adversarial Networks',
      teacher: 'Ms. Suman Tanvar',
      room: 'DSAL',
      batch: '2A',
      start: '08:45',
      end: '09:40',
    })
  })
})
