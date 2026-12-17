/* Made By Aditya Singh */
import { afterEach, describe, expect, it, vi } from 'vitest'

import attendanceHtml from './fixtures/attendance.html?raw'
import assignHtml from './fixtures/assign.html?raw'
import courseHtml from './fixtures/course.html?raw'
import coursePlainHtml from './fixtures/course-plain.html?raw'
import dashboardHtml from './fixtures/dashboard.html?raw'
import forumHtml from './fixtures/forum.html?raw'
import folderHtml from './fixtures/folder.html?raw'
import loginHtml from './fixtures/login.html?raw'
import moodleCalendarHtml from './fixtures/moodle-calendar.html?raw'
import quizHtml from './fixtures/quiz.html?raw'
import {
  loginPage,
  MoodleError,
  parseAssignments,
  parseAttendance,
  parseCourses,
  parseDate,
  parseForum,
  parseResources,
  parseSesskey,
  scrape,
  statusFromLetter,
  submissionStatus,
} from '../src/worker/moodle'
import type { Credentials } from '../src/worker/moodle'

const BASE = 'https://lms.example.test'

function respond(html: string, status = 200): Response {
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8' } })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('login page detection', () => {
  it('recognises a real login form and ignores normal pages', () => {
    expect(loginPage(loginHtml)).toBe(true)
    expect(loginPage(dashboardHtml)).toBe(false)
  })

  it('finds the logintoken and the sesskey', () => {
    expect(/name="logintoken"\s+value="([^"]+)"/.exec(loginHtml)?.[1]).toBe('abc123token')
    expect(parseSesskey(dashboardHtml)).toBe('sesskey42')
    expect(parseSesskey('<html><body>no config</body></html>')).toBeNull()
  })
})

describe('status helpers', () => {
  it('reads attendance letters', () => {
    expect(statusFromLetter('P')).toBe('present')
    expect(statusFromLetter('A')).toBe('absent')
    expect(statusFromLetter('L')).toBe('late')
    expect(statusFromLetter('E')).toBe('excused')
    expect(statusFromLetter('-')).toBe('unmarked')
    expect(statusFromLetter('Present')).toBe('present')
    expect(statusFromLetter('Absent')).toBe('absent')
    expect(statusFromLetter('')).toBe('unmarked')
  })

  it('reads submission text', () => {
    expect(submissionStatus('Not submitted')).toBe('not-submitted')
    expect(submissionStatus('No submission')).toBe('not-submitted')
    expect(submissionStatus('Not attempted')).toBe('not-submitted')
    expect(submissionStatus('Draft (not submitted)')).toBe('draft')
    expect(submissionStatus('Submitted for grading')).toBe('submitted')
    expect(submissionStatus('Graded')).toBe('graded')
    expect(submissionStatus('')).toBe('unknown')
  })

  it('parses the date formats Moodle prints', () => {
    expect(parseDate('16 December 2026, 11:59 PM')).toBe(new Date(2026, 11, 16, 23, 59).toISOString())
    expect(parseDate('02 November 2026')).toBe(new Date(2026, 10, 2).toISOString())
    expect(parseDate('2026-12-18')).toBe(new Date(2026, 11, 18).toISOString())
    expect(parseDate('no date here')).toBeNull()
  })
})

describe('parseCourses', () => {
  it('reads course links, keeps the first name per id, and drops site links', () => {
    const courses = parseCourses(dashboardHtml, 'https://lms.sitpune.edu.in')
    expect(courses).toEqual([
      { id: '12', name: 'Data Structures' },
      { id: '13', name: 'Database Systems' },
    ])
  })
})

describe('parseAttendance', () => {
  it('reads every session row, the summary counts and the printed percentage', () => {
    const page = parseAttendance(attendanceHtml, '12', 'Data Structures', `${BASE}/mod/attendance/view.php?id=120`)
    expect(page.courseId).toBe('12')
    expect(page.courseName).toBe('Data Structures')
    expect(page.sourceUrl).toBe(`${BASE}/mod/attendance/view.php?id=120`)
    expect(page.available).toBe(true)
    expect(page.officialPercent).toBe(72)
    expect(page.officialAttended).toBe(18)
    expect(page.officialTotal).toBe(25)
    expect(page.sessions).toHaveLength(5)
    expect(page.sessions.map((s) => s.status)).toEqual(['present', 'absent', 'late', 'excused', 'unmarked'])
    expect(page.sessions.map((s) => s.description)).toEqual([
      'Lecture 1',
      'Lecture 2',
      'Lecture 3',
      'Lecture 4',
      'Lecture 5',
    ])
    expect(page.sessions.map((s) => s.date)).toEqual([
      new Date(2026, 10, 2).toISOString(),
      new Date(2026, 10, 3).toISOString(),
      new Date(2026, 10, 4).toISOString(),
      new Date(2026, 10, 5).toISOString(),
      new Date(2026, 10, 6).toISOString(),
    ])
  })

  it('ignores duplicate rows and returns empty data for a page with no table', () => {
    const duplicate = attendanceHtml.replace('</table>', '<tr><td>02 November 2026</td><td>Lecture 1</td><td>P</td></tr></table>')
    const page = parseAttendance(duplicate, '12', 'Data Structures', `${BASE}/attendance`)
    expect(page.sessions).toHaveLength(5)

    const empty = parseAttendance('<html><body><p>No attendance yet.</p></body></html>', '12', 'Data Structures', BASE)
    expect(empty.sessions).toEqual([])
    expect(empty.officialPercent).toBeNull()
    expect(empty.officialAttended).toBeNull()
    expect(empty.available).toBe(false)
  })
})

describe('parseAssignments', () => {
  it('reads assignments with due dates, status and grades', () => {
    const list = parseAssignments(assignHtml, '12', 'Data Structures', BASE, 'assignment')
    expect(list).toHaveLength(3)
    expect(list[0]).toMatchObject({
      id: '12:assignment:501',
      courseId: '12',
      courseName: 'Data Structures',
      name: 'Lab report 1',
      status: 'not-submitted',
      grade: null,
      kind: 'assignment',
      url: 'https://lms.sitpune.edu.in/mod/assign/view.php?id=501',
    })
    expect(list[0].dueAt).toBe(new Date(2026, 11, 16, 23, 59).toISOString())

    expect(list[1]).toMatchObject({
      id: '12:assignment:502',
      status: 'submitted',
      grade: '8',
      kind: 'assignment',
      url: `${BASE}/mod/assign/view.php?id=502`,
    })
    expect(list[1].dueAt).toBe(new Date(2026, 11, 20, 10, 0).toISOString())

    expect(list[2]).toMatchObject({
      id: '12:assignment:503',
      status: 'graded',
      grade: '9.5 / 10',
    })
  })

  it('keeps the quiz kind and reads the quiz list', () => {
    const list = parseAssignments(quizHtml, '12', 'Data Structures', BASE, 'quiz')
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      id: '12:quiz:601',
      name: 'Unit 3 quiz',
      status: 'not-submitted',
      grade: null,
      kind: 'quiz',
    })
    expect(list[0].dueAt).toBe(new Date(2026, 11, 22, 9, 30).toISOString())
  })
})

describe('parseForum', () => {
  it('reads discussions with author and date', () => {
    const list = parseForum(forumHtml, '12', 'Data Structures', BASE)
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      id: '12:301',
      courseId: '12',
      courseName: 'Data Structures',
      title: 'Class shifted to C-204 on Friday',
      author: 'Prof. Rao',
      url: 'https://lms.sitpune.edu.in/mod/forum/discuss.php?d=301',
    })
    expect(list[0].postedAt).toBe(new Date(2026, 11, 12).toISOString())
  })
})

describe('parseResources', () => {
  it('reads downloadable resource files once and skips folders, pages and external links', () => {
    const list = parseResources(courseHtml, '12', 'Data Structures', BASE)
    expect(list.map((item) => item.name)).toEqual(['Unit 3 notes'])
    expect(list[0]).toMatchObject({ kind: 'FILE', needsResolve: true, url: `${BASE}/mod/resource/view.php?id=401` })
  })
})

describe('scrape with fixture pages', () => {
  function mockFetch(overrides: Record<string, Response> = {}) {
    const pages: Record<string, string> = {
      [`${BASE}/my/`]: dashboardHtml,
      [`${BASE}/course/view.php?id=12`]: courseHtml,
      [`${BASE}/course/view.php?id=13`]: coursePlainHtml,
      [`${BASE}/mod/attendance/view.php?id=120`]: attendanceHtml,
      [`${BASE}/mod/assign/index.php?id=12`]: assignHtml,
      [`${BASE}/mod/quiz/index.php?id=12`]: quizHtml,
      [`${BASE}/mod/forum/view.php?id=130`]: forumHtml,
      [`${BASE}/mod/folder/view.php?id=402`]: folderHtml,
      [`${BASE}/calendar/view.php?view=upcoming`]: moodleCalendarHtml,
    }
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (overrides[url]) return overrides[url]
      if (pages[url]) return respond(pages[url])
      return respond('Not found', 404)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  const credentials: Credentials = {
    baseUrl: BASE,
    username: '22CS101',
    password: 'secret',
    fullName: 'Aarav Sharma',
    cookies: { MoodleSession: 'abc123456789' },
    sesskey: 'sesskey42',
    savedAt: '2026-12-15T00:00:00.000Z',
  }

  it('builds one snapshot from the dashboard, course pages and module indexes', async () => {
    const fetchMock = mockFetch()
    const snapshot = await scrape(credentials)

    expect(snapshot.user).toEqual({ fullName: 'Aarav Sharma', username: '22CS101' })
    expect(snapshot.baseUrl).toBe(BASE)
    expect(snapshot.courses).toEqual([
      { courseId: '12', courseName: 'Data Structures', weeklyClasses: null },
      { courseId: '13', courseName: 'Database Systems', weeklyClasses: null },
    ])
    expect(snapshot.warnings).toEqual([])

    expect(snapshot.attendance).toHaveLength(2)
    expect(snapshot.attendance[0]).toMatchObject({ courseName: 'Data Structures', officialPercent: 72, available: true })
    expect(snapshot.attendance[0].sessions).toHaveLength(5)
    // Database Systems has no Attendance activity: keep a clean placeholder, not 0%.
    expect(snapshot.attendance[1]).toMatchObject({ courseName: 'Database Systems', available: false, officialPercent: null })
    expect(snapshot.attendance[1].sessions).toEqual([])

    expect(snapshot.assignments.map((item) => item.id)).toEqual([
      '12:assignment:503',
      '12:assignment:501',
      '12:assignment:502',
      '12:quiz:601',
    ])
    expect(snapshot.assignments[1].dueAt).toBe(new Date(2026, 11, 16, 23, 59).toISOString())

    expect(snapshot.announcements).toHaveLength(1)
    expect(snapshot.announcements[0].title).toBe('Class shifted to C-204 on Friday')

    expect(snapshot.resources.map((item) => item.name)).toEqual([
      'Unit 3 notes',
      'Lab manual 1.pdf',
      'Lab manual 2.pdf',
      'ER diagrams',
    ])

    // One dashboard call, two course pages, the attendance index fallback for the second course,
    // one call per module page, one folder page, and the calendar page.
    expect(fetchMock).toHaveBeenCalledTimes(10)
    expect(snapshot.calendarEvents.map((event) => event.title)).toContain('DBMS Unit Test')
  })

  it('skips the calendar quietly with a warning when its page is not there', async () => {
    mockFetch({ [`${BASE}/calendar/view.php?view=upcoming`]: respond('Not found', 404) })
    const snapshot = await scrape(credentials)
    expect(snapshot.calendarEvents).toEqual([])
    expect(snapshot.warnings).toContain(
      'The Moodle calendar page could not be read, so portal calendar entries were skipped.',
    )
    expect(snapshot.assignments).toHaveLength(4)
  })

  it('records a warning and keeps the rest when one page fails', async () => {
    mockFetch({ [`${BASE}/mod/attendance/view.php?id=120`]: respond('Forbidden', 403) })
    const snapshot = await scrape(credentials)

    expect(snapshot.attendance[0]).toMatchObject({ courseName: 'Data Structures', available: false, officialPercent: null })
    expect(snapshot.attendance[0].sessions).toEqual([])
    expect(snapshot.attendance).toHaveLength(2)
    expect(snapshot.warnings).toContain('Attendance page unavailable for Data Structures.')
    // The other modules still made it in.
    expect(snapshot.assignments).toHaveLength(4)
    expect(snapshot.announcements).toHaveLength(1)
  })

  it('throws a session error when Moodle sends the login form instead', async () => {
    mockFetch({ [`${BASE}/my/`]: respond(loginHtml) })
    const error = await scrape(credentials).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(MoodleError)
    expect((error as MoodleError).code).toBe('session')
  })
})
