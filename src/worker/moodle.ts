/*
  Live Moodle bridge for lms.sitpune.edu.in.

  Flow:
    1. GET the login page, read the hidden `logintoken`.
    2. POST the form, keep every MoodleSession cookie.
    3. Read the dashboard for courses, attendance, assignments, forums and files.
    4. On a dead session, log in again silently with the stored credentials.

  No sample data: when a page is not readable the parser records a warning and
  returns nothing for that section.
*/
import * as cheerio from 'cheerio'
import type {
  Announcement,
  Assignment,
  AttendanceSession,
  CourseAttendance,
  MoodleSnapshot,
  Resource,
  SessionStatus,
  SubmissionStatus,
  SyllabusBlock,
} from '../shared/types'

export interface Credentials {
  baseUrl: string
  username: string
  password: string
  fullName: string | null
  cookies: Record<string, string>
  sesskey: string | null
  savedAt: string
}

export class MoodleError extends Error {
  code: 'credentials' | 'captcha' | 'blocked' | 'network' | 'session' | 'budget'
  constructor(code: MoodleError['code'], message: string) {
    super(message)
    this.code = code
  }
}

const UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36'

/** Cloudflare allows ~50 subrequests per invocation; stay under it. */
const REQUEST_BUDGET = 44
const MAX_COURSES = 10

type Jar = Record<string, string>

function storeCookies(jar: Jar, response: Response): void {
  const supported = response.headers as Headers & { getSetCookie?: () => string[] }
  const list = supported.getSetCookie?.() ?? (response.headers.get('set-cookie') ? [response.headers.get('set-cookie')!] : [])
  for (const line of list) {
    const pair = line.split(';')[0]
    const index = pair.indexOf('=')
    if (index <= 0) continue
    jar[pair.slice(0, index).trim()] = pair.slice(index + 1).trim()
  }
}

function cookieHeader(jar: Jar): string {
  return Object.entries(jar)
    .map(([name, value]) => `${name}=${value}`)
    .join('; ')
}

function absolute(base: string, href: string | undefined): string | null {
  if (!href) return null
  try {
    return new URL(href, base).toString()
  } catch {
    return null
  }
}

function text(value: string | undefined | null): string {
  return (value ?? '').replace(/\s+/g, ' ').trim()
}

function idFromUrl(url: string | null, param = 'id'): string | null {
  if (!url) return null
  try {
    return new URL(url).searchParams.get(param)
  } catch {
    return null
  }
}

class Fetcher {
  used = 0
  constructor(private jar: Jar) {}

  async get(url: string): Promise<string> {
    if (this.used >= REQUEST_BUDGET) throw new MoodleError('budget', 'The sync hit the request budget.')
    this.used += 1
    const response = await fetch(url, {
      headers: {
        cookie: cookieHeader(this.jar),
        'user-agent': UA,
        accept: 'text/html,application/xhtml+xml',
        'accept-language': 'en-IN,en;q=0.9',
      },
      redirect: 'follow',
    })
    storeCookies(this.jar, response)
    if (response.status === 403) throw new MoodleError('blocked', 'Moodle refused the request (403).')
    if (!response.ok) throw new MoodleError('network', `Moodle returned ${response.status}.`)
    const html = await response.text()
    if (loginPage(html) && !url.includes('/login/')) throw new MoodleError('session', 'The Moodle session expired.')
    return html
  }
}

export function loginPage(html: string): boolean {
  // A password field plus a login token is the reliable signal. A theme can
  // rename its buttons, but it cannot render a password box on a normal page.
  return /<input[^>]+type=["']password["']/i.test(html) && /login\/index\.php|logintoken/i.test(html)
}

export function parseSesskey(html: string): string | null {
  const patterns = [/"sesskey":"([^"]+)"/, /name="sesskey"\s+value="([^"]+)"/, /sesskey=([A-Za-z0-9]+)/]
  for (const pattern of patterns) {
    const hit = pattern.exec(html)
    if (hit) return hit[1]
  }
  return null
}

/** Log in and return the live cookies. Throws MoodleError on a bad password. */
export async function login(baseUrl: string, username: string, password: string): Promise<Credentials> {
  const base = baseUrl.replace(/\/$/, '')
  const jar: Jar = {}
  const loginUrl = `${base}/login/index.php?loginredirect=1`

  let page: Response
  try {
    page = await fetch(loginUrl, {
      headers: { 'user-agent': UA, accept: 'text/html' },
      redirect: 'follow',
    })
  } catch {
    throw new MoodleError('network', 'Could not reach lms.sitpune.edu.in from the server.')
  }
  storeCookies(jar, page)
  const html = await page.text()
  const token = /name="logintoken"\s+value="([^"]+)"/.exec(html)?.[1] ?? ''

  const body = new URLSearchParams({ anchor: '', logintoken: token, username: username.trim(), password })
  let response: Response
  try {
    response = await fetch(`${base}/login/index.php`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'user-agent': UA,
        cookie: cookieHeader(jar),
        origin: base,
        referer: loginUrl,
      },
      body: body.toString(),
      redirect: 'manual',
    })
  } catch {
    throw new MoodleError('network', 'The login request failed.')
  }
  storeCookies(jar, response)

  // Follow the redirect chain by hand, because we need every Set-Cookie.
  let location = response.headers.get('location')
  let hops = 0
  while (location && response.status >= 300 && response.status < 400 && hops < 4) {
    const next = absolute(base, location)!
    const follow = await fetch(next, {
      headers: { 'user-agent': UA, cookie: cookieHeader(jar), accept: 'text/html' },
      redirect: 'manual',
    })
    storeCookies(jar, follow)
    const followHtml = await follow.text()
    if (/id="loginerrormessage"|class="loginerrors"|Invalid login/i.test(followHtml)) {
      throw new MoodleError('credentials', 'Moodle rejected the username or password.')
    }
    if (/recaptcha|data-sitekey|multifactor|totp/i.test(followHtml) && /login/i.test(next)) {
      throw new MoodleError('captcha', 'Moodle wants a CAPTCHA or a second factor. Sign in in a browser instead.')
    }
    if (!follow.headers.get('location')) break
    location = follow.headers.get('location')
    response = follow
    hops += 1
  }

  if (!jar.MoodleSession && Object.keys(jar).length === 0) {
    throw new MoodleError('credentials', 'Moodle did not return a session cookie.')
  }

  // Confirm the session really works before saving it.
  const dashboard = await fetch(`${base}/my/`, {
    headers: { 'user-agent': UA, cookie: cookieHeader(jar), accept: 'text/html' },
    redirect: 'follow',
  })
  storeCookies(jar, dashboard)
  const dashHtml = await dashboard.text()
  if (loginPage(dashHtml)) {
    throw new MoodleError('credentials', 'The dashboard still asks for a login. Check the PRN and password.')
  }
  if (!/logout\.php|page-my-index|path-my|data-region=["']user-menu["']/i.test(dashHtml)) {
    throw new MoodleError('credentials', 'Moodle did not open a student dashboard for this account.')
  }
  if (jar.MoodleSession && jar.MoodleSession.length < 8) {
    throw new MoodleError('credentials', 'Moodle issued an empty session. Try again in a browser first.')
  }

  const $ = cheerio.load(dashHtml)
  const nameParts = text($('.usertext .userfullname, .userfullname, [data-region="user-menu"] .userinitials').first().text())
  const fullName = nameParts || text($('title').text()).replace(/^My home.*?:?\s*/i, '') || null

  return {
    baseUrl: base,
    username: username.trim(),
    password,
    fullName: fullName && fullName.length < 80 ? fullName : null,
    cookies: jar,
    sesskey: parseSesskey(dashHtml),
    savedAt: new Date().toISOString(),
  }
}

const DATE_HINT = /(\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}-\d{2}-\d{2})/i

export function parseDate(value: string): string | null {
  const raw = text(value)
  if (!raw) return null
  const hit = DATE_HINT.exec(raw)
  const source = hit?.[1] ?? raw
  const time = /(\d{1,2}):(\d{2})\s*(am|pm)?/i.exec(raw)
  let candidate = source
  if (time) candidate += ` ${time[1]}:${time[2]}${time[3] ?? ''}`
  const parsed = Date.parse(candidate)
  if (!Number.isNaN(parsed)) return new Date(parsed).toISOString()
  const fallback = Date.parse(raw)
  return Number.isNaN(fallback) ? null : new Date(fallback).toISOString()
}

export function statusFromLetter(raw: string): SessionStatus {
  const value = raw.trim().toLowerCase()
  if (value.startsWith('p')) return 'present'
  if (value.startsWith('a')) return value.startsWith('at') ? 'unmarked' : 'absent'
  if (value.startsWith('l')) return 'late'
  if (value.startsWith('e')) return 'excused'
  return 'unmarked'
}

export function submissionStatus(value: string): SubmissionStatus {
  const v = value.toLowerCase()
  if (!v) return 'unknown'
  if (/graded|released/.test(v)) return 'graded'
  if (/draft/.test(v)) return 'draft'
  // Check the negative forms before "submitted": "Not submitted" contains it.
  if (/no submission|not submitted|not attempted|no attempt/.test(v)) return 'not-submitted'
  if (/submitted|for grading/.test(v)) return 'submitted'
  return 'unknown'
}

/** Read one attendance page: plugin percentage and every session row. */
export function parseAttendance(
  html: string,
  courseId: string,
  courseName: string,
  sourceUrl: string,
): CourseAttendance {
  const $ = cheerio.load(html)
  const sessions: AttendanceSession[] = []
  const seen = new Set<string>()

  $('table tr').each((_, row) => {
    const cells = $(row)
      .find('td, th')
      .map((__, cell) => text($(cell).text()))
      .get()
    if (cells.length < 2) return
    const statusCell = cells.find((cell) => /^(P|A|L|E|—|-|Present|Absent|Late|Excused|N\/A)$/i.test(cell))
    if (!statusCell) return
    const dateCell = cells.find((cell) => /^\d{1,2}[\/\-\s]|[A-Za-z]{3}/.test(cell) && /\d/.test(cell) && cell !== statusCell)
    const date = parseDate(dateCell ?? '')
    if (!date) return
    const description = cells.find((cell) => cell !== statusCell && cell !== dateCell) ?? ''
    const id = `${date}|${description}`.slice(0, 120)
    if (seen.has(id)) return
    seen.add(id)
    sessions.push({ id, date, description, status: statusFromLetter(statusCell) })
  })

  // Fallback: some themes print one badge per session, not a table.
  if (sessions.length === 0) {
    $('[data-region="attendance-session"], .attendancestatus, .statuscol').each((index, node) => {
      const value = text($(node).text())
      const parent = text($(node).parent().text())
      const date = parseDate(parent)
      if (!date) return
      sessions.push({
        id: `${date}|${index}`,
        date,
        description: '',
        status: statusFromLetter(value),
      })
    })
  }

  const pageText = text($('body').text())
  const summary = /(?:attendance|percentage)[^\d]{0,40}(\d{1,3}(?:\.\d+)?)\s*%/i.exec(pageText)
  const counts = /(\d{1,3})\s*(?:of|\/)\s*(\d{1,3})/.exec(
    text($('.attendancesummary, .statusdesc, #mod_attendance_stummary').text()),
  )

  sessions.sort((a, b) => Date.parse(a.date) - Date.parse(b.date))

  return {
    courseId,
    courseName,
    sessions,
    officialPercent: summary ? Number(summary[1]) : null,
    officialAttended: counts ? Number(counts[1]) : null,
    officialTotal: counts ? Number(counts[2]) : null,
    sourceUrl,
  }
}

export function parseAssignments(
  html: string,
  courseId: string,
  courseName: string,
  base: string,
  kind: Assignment['kind'],
): Assignment[] {
  const $ = cheerio.load(html)
  const list: Assignment[] = []
  const seen = new Set<string>()

  $('table tr').each((_, row) => {
    const link = $(row).find('a[href*="/mod/' + (kind === 'quiz' ? 'quiz' : 'assign') + '/view.php"], a[href*="/mod/' + (kind === 'quiz' ? 'quiz' : 'assign') + '/"]').first()
    if (!link.length) return
    const href = absolute(base, link.attr('href'))
    const id = idFromUrl(href) ?? text(link.text())
    if (!id || seen.has(id)) return
    seen.add(id)
    const cells = $(row)
      .find('td')
      .map((__, cell) => text($(cell).text()))
      .get()
    const statusText = cells.find((cell) => /submi|graded|attempt|draft/i.test(cell)) ?? ''
    const gradeCell = cells.find((cell) => /^\d+(\.\d+)?\s*(?:\/\s*\d+(\.\d+)?)?$/.test(cell)) ?? null
    const dueText = cells.find((cell) => DATE_HINT.test(cell)) ?? ''
    list.push({
      id: `${courseId}:${kind}:${id}`,
      courseId,
      courseName,
      name: text(link.text()),
      dueAt: parseDate(dueText),
      status: submissionStatus(statusText),
      grade: gradeCell,
      url: href ?? `${base}/mod/${kind}/view.php?id=${id}`,
      kind,
    })
  })
  return list
}

export function parseForum(html: string, courseId: string, courseName: string, base: string): Announcement[] {
  const $ = cheerio.load(html)
  const list: Announcement[] = []
  const seen = new Set<string>()
  $('a[href*="discuss.php"]').each((_, node) => {
    const href = absolute(base, $(node).attr('href'))
    const title = text($(node).text())
    if (!href || !title || title.length < 3) return
    const id = idFromUrl(href, 'd') ?? href
    if (seen.has(id)) return
    seen.add(id)
    const block = text($(node).closest('tr, li, .forum-discussion, article').text())
    const author = /by\s+([A-Z][A-Za-z.\-']+(?:\s+[A-Z][A-Za-z.\-']+)?)/.exec(block)?.[1] ?? null
    list.push({
      id: `${courseId}:${id}`,
      courseId,
      courseName,
      title,
      excerpt: block.slice(0, 240),
      postedAt: parseDate(block.replace(title, '')),
      author,
      url: href,
    })
  })
  return list
}

export function parseResources(html: string, courseId: string, courseName: string, base: string): Resource[] {
  const $ = cheerio.load(html)
  const list: Resource[] = []
  const seen = new Set<string>()
  $('a[href*="/mod/resource/"], a[href*="/mod/folder/"], a[href*="/mod/page/"], a[href*="/mod/url/"]').each(
    (_, node) => {
      const href = absolute(base, $(node).attr('href'))
      const name = text($(node).text())
      if (!href || !name || name.length < 3 || seen.has(href)) return
      seen.add(href)
      const kind =
        /\/mod\/(\w+)\//.exec(href)?.[1] ??
        /\.(\w{2,4})$/.exec(name.toLowerCase())?.[1] ??
        'resource'
      list.push({ id: href, courseId, courseName, name, kind: kind.toUpperCase(), url: href })
    },
  )
  return list
}

export function parseCourses(html: string, base: string): { id: string; name: string }[] {
  const $ = cheerio.load(html)
  const courses = new Map<string, string>()
  $('a[href*="course/view.php?id="]').each((_, node) => {
    const href = absolute(base, $(node).attr('href'))
    const id = idFromUrl(href)
    const name = text($(node).text())
    if (!id || !name || name.length < 2) return
    if (/^(dashboard|site home|home|my courses)$/i.test(name)) return
    if (!courses.has(id)) courses.set(id, name)
  })
  // Some themes render course cards with a data attribute and no plain link.
  if (courses.size === 0) {
    $('[data-courseid]').each((_, node) => {
      const id = $(node).attr('data-courseid') ?? $(node).attr('data-course-id')
      const name = text($(node).find('.coursename, .course-name, h3, h4').first().text())
      if (id && name) courses.set(id, name)
    })
  }
  return [...courses.entries()].map(([id, name]) => ({ id, name }))
}

/** Fetch everything for an authenticated jar. */
export async function scrape(credentials: Credentials): Promise<MoodleSnapshot> {
  const base = credentials.baseUrl.replace(/\/$/, '')
  const jar: Jar = { ...credentials.cookies }
  const fetcher = new Fetcher(jar)
  const warnings: string[] = []

  const dashboard = await fetcher.get(`${base}/my/`)
  const $dash = cheerio.load(dashboard)
  const fullName =
    text($dash('.usertext .userfullname, .userfullname').first().text()) || credentials.fullName || null

  let courses = parseCourses(dashboard, base)
  if (courses.length === 0) {
    try {
      courses = parseCourses(await fetcher.get(`${base}/my/courses.php`), base)
    } catch {
      warnings.push('The course list could not be read. Moodle may use a different dashboard layout.')
    }
  }
  courses = courses.slice(0, MAX_COURSES)
  if (courses.length === 0) warnings.push('No enrolled courses were found on the dashboard.')

  const attendance: CourseAttendance[] = []
  const assignments: Assignment[] = []
  const announcements: Announcement[] = []
  const resources: Resource[] = []
  let budgetHit = false

  for (const course of courses) {
    if (budgetHit) break
    try {
      const page = await fetcher.get(`${base}/course/view.php?id=${course.id}`)
      const $ = cheerio.load(page)
      const coursePageResources = parseResources(page, course.id, course.name, base)
      resources.push(...coursePageResources)

      const attendanceHref = absolute(base, $('a[href*="/mod/attendance/"]').first().attr('href'))
      const assignHref = absolute(base, $('a[href*="/mod/assign/"]').first().attr('href'))
      const quizHref = absolute(base, $('a[href*="/mod/quiz/"]').first().attr('href'))
      const forumHref = absolute(base, $('a[href*="/mod/forum/"]').first().attr('href'))

      if (attendanceHref) {
        try {
          const html = await fetcher.get(attendanceHref)
          attendance.push(parseAttendance(html, course.id, course.name, attendanceHref))
        } catch (error) {
          if (error instanceof MoodleError && error.code === 'budget') throw error
          warnings.push(`Attendance page unavailable for ${course.name}.`)
        }
      }

      if (assignHref) {
        try {
          const html = await fetcher.get(`${base}/mod/assign/index.php?id=${course.id}`)
          assignments.push(...parseAssignments(html, course.id, course.name, base, 'assignment'))
        } catch (error) {
          if (error instanceof MoodleError && error.code === 'budget') throw error
          warnings.push(`Assignment list unavailable for ${course.name}.`)
        }
      }

      if (quizHref) {
        try {
          const html = await fetcher.get(`${base}/mod/quiz/index.php?id=${course.id}`)
          assignments.push(...parseAssignments(html, course.id, course.name, base, 'quiz'))
        } catch (error) {
          if (error instanceof MoodleError && error.code === 'budget') throw error
        }
      }

      if (forumHref) {
        try {
          const html = await fetcher.get(forumHref)
          announcements.push(...parseForum(html, course.id, course.name, base))
        } catch (error) {
          if (error instanceof MoodleError && error.code === 'budget') throw error
          warnings.push(`Announcements unavailable for ${course.name}.`)
        }
      }
    } catch (error) {
      if (error instanceof MoodleError && error.code === 'budget') {
        budgetHit = true
        warnings.push('The request budget ran out, so some courses were skipped. Sync again to continue.')
      } else if (error instanceof MoodleError && error.code === 'session') {
        throw error
      } else {
        warnings.push(`Course page unavailable: ${course.name}.`)
      }
    }
  }

  const syllabus: SyllabusBlock[] = courses.map((course) => ({
    courseId: course.id,
    courseName: course.name,
    weeklyClasses: null,
  }))

  const seenAnnouncements = new Set<string>()
  const uniqueAnnouncements = announcements
    .filter((item) => (seenAnnouncements.has(item.title) ? false : (seenAnnouncements.add(item.title), true)))
    .sort((a, b) => (Date.parse(b.postedAt ?? '') || 0) - (Date.parse(a.postedAt ?? '') || 0))

  return {
    fetchedAt: new Date().toISOString(),
    baseUrl: base,
    user: { fullName, username: credentials.username },
    courses: syllabus,
    attendance,
    assignments: assignments.sort((a, b) => (Date.parse(a.dueAt ?? '') || 0) - (Date.parse(b.dueAt ?? '') || 0)),
    announcements: uniqueAnnouncements,
    resources: resources.filter((item, index, all) => all.findIndex((x) => x.url === item.url) === index),
    warnings,
  }
}
