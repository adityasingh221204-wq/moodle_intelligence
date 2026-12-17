/* Made By Aditya Singh */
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
  MoodleCalendarEvent,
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
  code: 'credentials' | 'captcha' | 'blocked' | 'network' | 'session' | 'budget' | 'file' | 'too-large'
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
/** Stop starting new Moodle pages after this, so the Worker answers before the gateway times out. */
const SYNC_TIME_BUDGET_MS = 22_000
const FETCH_TIMEOUT_MS = 12_000

/** fetch with a hard timeout; Workers have no default timeout of their own. */
async function fetchWithTimeout(url: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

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
  constructor(private jar: Jar, private deadline = Infinity) {}

  async get(url: string): Promise<string> {
    if (this.used >= REQUEST_BUDGET) throw new MoodleError('budget', 'The sync hit the request budget.')
    if (Date.now() > this.deadline) throw new MoodleError('budget', 'The sync reached its time limit.')
    this.used += 1
    let response: Response
    try {
      response = await fetchWithTimeout(url, {
        headers: {
          cookie: cookieHeader(this.jar),
          'user-agent': UA,
          accept: 'text/html,application/xhtml+xml',
          'accept-language': 'en-IN,en;q=0.9',
        },
        redirect: 'follow',
      })
    } catch {
      throw new MoodleError('network', 'Moodle did not answer in time. Try again in a moment.')
    }
    storeCookies(this.jar, response)
    if (response.status === 403) throw new MoodleError('blocked', 'Moodle refused the request (403).')
    if (!response.ok) throw new MoodleError('network', `Moodle returned ${response.status}.`)
    let html: string
    try {
      html = await response.text()
    } catch {
      throw new MoodleError('network', 'Moodle stopped answering while the page was read.')
    }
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
    page = await fetchWithTimeout(loginUrl, {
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
    response = await fetchWithTimeout(`${base}/login/index.php`, {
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
    let follow: Response
    try {
      follow = await fetchWithTimeout(next, {
        headers: { 'user-agent': UA, cookie: cookieHeader(jar), accept: 'text/html' },
        redirect: 'manual',
      })
    } catch {
      throw new MoodleError('network', 'The login redirect failed. Try again in a moment.')
    }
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
  let dashboard: Response
  try {
    dashboard = await fetchWithTimeout(`${base}/my/`, {
      headers: { 'user-agent': UA, cookie: cookieHeader(jar), accept: 'text/html' },
      redirect: 'follow',
    })
  } catch {
    throw new MoodleError('network', 'Moodle did not answer after the login. Try again in a moment.')
  }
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
  if (time) candidate += ` ${time[1]}:${time[2]}${time[3] ? ` ${time[3]}` : ''}`
  const parsed = Date.parse(candidate)
  if (!Number.isNaN(parsed)) return new Date(parsed).toISOString()
  const fallback = Date.parse(raw)
  return Number.isNaN(fallback) ? null : new Date(fallback).toISOString()
}

export function statusFromLetter(raw: string): SessionStatus {
  const value = raw.trim().toLowerCase()
  if (!value || /^(?:[-—?]|n\/a|na|not marked|unmarked|no record)$/.test(value)) return 'unmarked'
  if (/^(?:p|present)\b/.test(value)) return 'present'
  if (/^(?:a|absent)\b/.test(value)) return 'absent'
  if (/^(?:l|late)\b/.test(value)) return 'late'
  if (/^(?:e|excused)\b/.test(value)) return 'excused'
  if (/not marked|unmarked|no record/.test(value)) return 'unmarked'
  return 'unmarked'
}

function looksLikeStatus(raw: string): boolean {
  const value = raw.trim().toLowerCase()
  if (!value) return false
  if (/^(?:[-—?]|n\/a|na|not marked|unmarked|no record)$/.test(value)) return true
  return /^(?:p|a|l|e|present|absent|late|excused)\b/.test(value)
}

/** Read the first clock time in a cell as HH:MM (24 hour). */
export function parseClockTime(raw: string): string | null {
  const value = text(raw)
  const withMer = /\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/i.exec(value)
  if (withMer) {
    let hour = Number(withMer[1])
    const minute = Number(withMer[2] ?? 0)
    if (hour >= 1 && hour <= 12 && minute <= 59) {
      if (withMer[3].toLowerCase() === 'pm' && hour < 12) hour += 12
      if (withMer[3].toLowerCase() === 'am' && hour === 12) hour = 0
      return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    }
  }
  const plain = /\b(\d{1,2}):(\d{2})(?::\d{2})?\b/.exec(value)
  if (plain) {
    const hour = Number(plain[1])
    const minute = Number(plain[2])
    if (hour <= 23 && minute <= 59) return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  }
  return null
}

function parsePoints(raw: string): { points: number; maxPoints: number } | null {
  const hit = /(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/.exec(text(raw))
  if (!hit) return null
  const points = Number(hit[1])
  const maxPoints = Number(hit[2])
  if (!Number.isFinite(points) || !Number.isFinite(maxPoints) || maxPoints <= 0) return null
  return { points, maxPoints }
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

/**
 * Read one Moodle attendance page. Supports the mod_attendance student view
 * (table.generaltable.attwidth with Date, Description, Status, Points,
 * Remarks and a summary table with Present/Absent/Late/Excused counts and
 * "Points: X/Y (Z%) to date"), the all-sessions table, report tables and the
 * older simple table used by the fixtures.
 */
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
    const $cells = $(row).find('td, th')
    const cells = $cells.map((__, cell) => text($(cell).text())).get()
    if (cells.length < 2) return
    const lower = cells.map((cell) => cell.toLowerCase())
    const isHeader = $cells.filter('th').length >= Math.max(2, Math.ceil(cells.length / 2)) ||
      (lower.some((cell) => cell === 'date') && lower.some((cell) => /status|attendance/.test(cell)))
    if (isHeader) return

    // Date cell: prefer a cell that carries a real date, not a header or points.
    let dateIndex = cells.findIndex((cell) => DATE_HINT.test(cell))
    if (dateIndex < 0) return
    const dateText = cells[dateIndex]
    const timeIndex = cells.findIndex((cell, index) => index !== dateIndex && /^\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?(?:\s*[-–]\s*\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?)?$/i.test(cell) && /[:.]|am|pm/i.test(cell))
    const timeText = timeIndex >= 0 ? cells[timeIndex] : ''
    const date = parseDate(`${dateText} ${timeText}`.trim())
    if (!date) return
    const time = parseClockTime(timeText) ?? parseClockTime(dateText)

    // Status cell: a known status word/letter, or the cell after the description.
    let statusIndex = cells.findIndex((cell, index) => index !== dateIndex && index !== timeIndex && looksLikeStatus(cell))
    if (statusIndex < 0) {
      // Some themes wrap the status in a span; look at the raw cell HTML.
      statusIndex = $cells.toArray().findIndex((cell, index) => index !== dateIndex && index !== timeIndex && looksLikeStatus(text($(cell).text())))
    }
    if (statusIndex < 0) return
    const status = statusFromLetter(cells[statusIndex])

    // Description: the cell after the date/time, unless it is the status cell.
    let description = ''
    for (let index = 0; index < cells.length; index += 1) {
      if (index === dateIndex || index === timeIndex || index === statusIndex) continue
      const cell = cells[index]
      if (!cell || looksLikeStatus(cell) || /^\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?$/.test(cell)) continue
      if (DATE_HINT.test(cell)) continue
      description = cell
      break
    }

    // Points and remarks, when Moodle prints them.
    let points: number | null = null
    let maxPoints: number | null = null
    let remarks: string | null = null
    for (let index = 0; index < cells.length; index += 1) {
      if (index === dateIndex || index === timeIndex || index === statusIndex) continue
      const parsed = parsePoints(cells[index])
      if (parsed && points === null) {
        points = parsed.points
        maxPoints = parsed.maxPoints
        continue
      }
      if (cells[index] && cells[index] !== description && !DATE_HINT.test(cells[index]) && !looksLikeStatus(cells[index])) {
        remarks = cells[index]
      }
    }

    const id = `${date}|${time ?? ''}|${description}`.slice(0, 120)
    if (seen.has(id)) return
    seen.add(id)
    sessions.push({ id, date, time, description, status, points, maxPoints, remarks })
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
        time: parseClockTime(parent),
        description: '',
        status: statusFromLetter(value),
      })
    })
  }

  const pageText = text($('body').text())
  const summaryText = text($('.attendancesummary, .statusdesc, #mod_attendance_stummary, .allsessionssummary, .attlist').text())

  // Status counts from the Moodle summary table: "Present: 18", "Absent: 2"...
  const statusCounts: Record<string, number> = {}
  const countRe = /\b(Present|Absent|Late|Excused)\s*:\s*(\d+)/gi
  let countMatch: RegExpExecArray | null
  while ((countMatch = countRe.exec(pageText)) !== null) {
    const key = countMatch[1].toLowerCase()
    if (!(key in statusCounts)) statusCounts[key] = Number(countMatch[2])
  }

  // Moodle points line: "Points: 18.0/25.0 (72.0%) to date" or "Points: 18/25".
  const pointsLine = /Points\s*:\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)(?:\s*\(\s*(\d+(?:\.\d+)?)\s*%\s*\))?/i.exec(pageText)
  let officialAttended: number | null = pointsLine ? Number(pointsLine[1]) : null
  let officialTotal: number | null = pointsLine ? Number(pointsLine[2]) : null
  let officialPercent: number | null = pointsLine && pointsLine[3] ? Number(pointsLine[3]) : null

  // Older/simple summary: "18 of 25" and "Attendance percentage: 72.0%".
  if (officialAttended === null || officialTotal === null) {
    const counts = /(\d{1,3})\s*(?:of|\/)\s*(\d{1,3})/.exec(summaryText || pageText)
    if (counts) {
      officialAttended = Number(counts[1])
      officialTotal = Number(counts[2])
    }
  }
  if (officialPercent === null) {
    const summary = /(?:attendance\s*percentage|percentage(?:\s+sessions)?(?:\s+completed)?|attendance)\s*:?\s*(\d{1,3}(?:\.\d+)?)\s*%/i.exec(pageText)
    if (summary) officialPercent = Number(summary[1])
  }
  if (officialPercent === null && officialAttended !== null && officialTotal !== null && officialTotal > 0) {
    officialPercent = (officialAttended / officialTotal) * 100
  }
  // If Moodle printed only status counts, use them for the official totals.
  if ((officialAttended === null || officialTotal === null) && Object.keys(statusCounts).length > 0) {
    const present = statusCounts.present ?? 0
    const late = statusCounts.late ?? 0
    const absent = statusCounts.absent ?? 0
    officialAttended = present + late
    officialTotal = present + late + absent
    if (officialPercent === null && officialTotal > 0) officialPercent = (officialAttended / officialTotal) * 100
  }

  sessions.sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
  const available = sessions.length > 0 || officialPercent !== null || officialAttended !== null

  return {
    courseId,
    courseName,
    sessions,
    officialPercent,
    officialAttended,
    officialTotal,
    sourceUrl,
    available,
    moodleName: null,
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

const FILE_NAME_EXT = /\.([a-z0-9]{2,5})(?:$|[?#])/i
const GENERIC_LINK = /^(download|open|view|view file|file|resource|click here|link|attachment)$/i

function decodeBasename(url: string): string {
  try {
    const base = new URL(url).pathname.split('/').filter(Boolean).pop() ?? ''
    return decodeURIComponent(base).replace(/\+/g, ' ')
  } catch {
    return ''
  }
}

function kindFromNameAndUrl(name: string, url: string): string {
  const fromName = FILE_NAME_EXT.exec(name.trim())?.[1]
  const fromUrl = FILE_NAME_EXT.exec(decodeBasename(url))?.[1]
  const ext = (fromName ?? fromUrl ?? '').toLowerCase()
  if (!ext) return 'FILE'
  if (ext === 'jpeg') return 'JPG'
  if (ext === 'htm' || ext === 'html') return 'HTML'
  return ext.toUpperCase().slice(0, 5)
}

function sizeInText(value: string): number | null {
  const hit = /(\d+(?:\.\d+)?)\s*(KB|KIB|MB|MIB|GB|bytes?)\b/i.exec(value)
  if (!hit) return null
  const amount = Number(hit[1])
  const unit = hit[2].toLowerCase()
  if (!Number.isFinite(amount)) return null
  if (unit.startsWith('k')) return Math.round(amount * 1024)
  if (unit.startsWith('m')) return Math.round(amount * 1024 * 1024)
  if (unit.startsWith('g')) return Math.round(amount * 1024 * 1024 * 1024)
  return Math.round(amount)
}

function sectionForLink($: cheerio.CheerioAPI, node: any): string | null {
  const anchor = $(node)
  const container = anchor.closest('li.section, .course-section, .section, [data-sectionid], [data-sectionname]')
  if (container.length) {
    const attr = text(container.attr('data-sectionname'))
    if (attr) return attr
    const heading = text(container.find('.sectionname, .section-title, .sectionheading, .content h3, h3').first().text())
    if (heading) return heading.replace(/^section\s*\d+\s*[:.]?\s*/i, '').trim() || heading
  }
  const previous = anchor.prevAll('.sectionname, .section-title, h3').first()
  const prevText = previous.length ? text(previous.text()) : ''
  return prevText ? prevText.replace(/^section\s*\d+\s*[:.]?\s*/i, '').trim() || prevText : null
}

function isPluginfileUrl(url: URL): boolean {
  return /\/pluginfile\.php\//.test(url.pathname) || /\/webservice\/pluginfile\.php\//.test(url.pathname)
}

function isHtmlPageUrl(url: URL): boolean {
  return /\/mod\/(?:page|url)\/view\.php/.test(url.pathname)
}

function isResourceViewUrl(url: URL): boolean {
  return /\/mod\/resource\/(?:view\.php|[^/]*$)/.test(url.pathname) && !/\/index\.php$/.test(url.pathname)
}

/** Real downloadable course files: pluginfile links, mod/resource files and
    attachments in labels/intros. External links and HTML page activities are skipped. */
function parseFileAnchors(
  $: cheerio.CheerioAPI,
  html: string,
  courseId: string,
  courseName: string,
  base: string,
  defaultSection?: string | null,
): Resource[] {
  const list: Resource[] = []
  const seen = new Set<string>()
  let baseOrigin = ''
  try {
    baseOrigin = new URL(base).origin
  } catch {
    baseOrigin = ''
  }
  const push = (href: string, rawName: string, node: any) => {
    let parsed: URL
    try {
      parsed = new URL(href)
    } catch {
      return
    }
    // Files only: never run off the Moodle host, never treat mail/JS links as files.
    if (baseOrigin && parsed.origin !== baseOrigin) return
    if (!/^https?:$/.test(parsed.protocol)) return
    if (isHtmlPageUrl(parsed)) return
    const plugin = isPluginfileUrl(parsed)
    const resourceView = isResourceViewUrl(parsed)
    if (!plugin && !resourceView) return
    if (plugin && /\/mod_page\//.test(parsed.pathname) && /\.html?$/i.test(parsed.pathname)) return
    const url = parsed.toString()
    if (seen.has(url)) return
    const basename = decodeBasename(url)
    let name = text(rawName)
    if (!name || name.length < 2 || GENERIC_LINK.test(name)) name = resourceView ? 'Moodle file' : basename || name || 'Moodle file'
    if (name.length < 2) return
    seen.add(url)
    const anchor = node ? $(node) : null
    const rowText = anchor ? text(anchor.closest('li, tr, .activity, .activityinstance, .resourceworkaround, .fileuploadsubmission, .fp-filename-icon, p, div').first().text()) : ''
    const sizeAttr = anchor ? Number(anchor.closest('[data-size]').attr('data-size')) : NaN
    const section = defaultSection || (node ? sectionForLink($, node) : null)
    list.push({
      id: url,
      courseId,
      courseName,
      name: name.slice(0, 180),
      kind: kindFromNameAndUrl(name, resourceView ? '' : url),
      url,
      section: section || null,
      size: Number.isFinite(sizeAttr) && sizeAttr > 0 ? sizeAttr : sizeInText(rowText),
      needsResolve: resourceView,
    })
  }

  $('a[href]').each((_, node) => {
    const href = absolute(base, $(node).attr('href'))
    if (href) push(href, $(node).text(), node)
  })
  // Some themes embed the file instead of printing a link (PDF viewer, object, iframe).
  $('object[data], embed[src], iframe[src], source[src]').each((_, node) => {
    const raw = $(node).attr('data') ?? $(node).attr('src')
    const href = absolute(base, raw)
    if (!href) return
    const title = $(node).attr('title') ?? $(node).closest('.resourcecontent, .activity').find('.activityinstance, .fp-filename, h3').first().text()
    push(href, title, null)
  })
  // Moodle sometimes puts the pluginfile URL in an inline script or media player config.
  const scriptHits = html.match(/https?:\\?\/\\?\/[^"'<>\s]+\/pluginfile\.php\/[^"'<>\s]+/g) ?? []
  for (const hit of scriptHits) {
    const href = hit.replace(/\\\//g, '/')
    push(href, decodeBasename(href), null)
  }
  return list
}

export function parseResources(
  html: string,
  courseId: string,
  courseName: string,
  base: string,
  defaultSection?: string | null,
): Resource[] {
  const $ = cheerio.load(html)
  return parseFileAnchors($, html, courseId, courseName, base, defaultSection)
}

/** Folder activity links on a course page: their pages hold the real pluginfile links. */
export function findFolderLinks(html: string, base: string): { url: string; name: string }[] {
  const $ = cheerio.load(html)
  const out: { url: string; name: string }[] = []
  const seen = new Set<string>()
  $('a[href*="/mod/folder/"]').each((_, node) => {
    const url = absolute(base, $(node).attr('href'))
    if (!url || !/\/mod\/folder\/(?:view\.php|[^/]*$)/.test(new URL(url).pathname)) return
    if (seen.has(url)) return
    seen.add(url)
    out.push({ url, name: text($(node).text()) || 'Folder' })
  })
  return out
}

/** First pluginfile link inside a resource/folder page. */
export function findPluginfileInHtml(html: string, base: string): string | null {
  const $ = cheerio.load(html)
  const selectors = ['a[href*="pluginfile.php"]', 'object[data*="pluginfile.php"]', 'embed[src*="pluginfile.php"]', 'iframe[src*="pluginfile.php"]', 'source[src*="pluginfile.php"]']
  for (const selector of selectors) {
    const node = $(selector).first()
    const raw = node.attr('href') ?? node.attr('data') ?? node.attr('src')
    const href = absolute(base, raw)
    if (href && /\/pluginfile\.php\//.test(href)) return href
  }
  const hit = html.match(/https?:\\?\/\\?\/[^"'<>\s]+\/pluginfile\.php\/[^"'<>\s]+/)?.[0]
  return hit ? hit.replace(/\\\//g, '/') : null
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

const MONTH_WORDS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function clockFromText(hourText: string, minuteText: string | undefined, mer: string | undefined): { h: number; m: number } | null {
  let hour = Number(hourText)
  const minute = Number(minuteText ?? 0)
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || minute > 59) return null
  const period = mer?.toLowerCase()
  if (period === 'am') {
    if (hour < 1 || hour > 12) return null
    if (hour === 12) hour = 0
  } else if (period === 'pm') {
    if (hour < 1 || hour > 12) return null
    if (hour < 12) hour += 12
  } else if (hour > 23) {
    return null
  }
  return { h: hour, m: minute }
}

/**
 * Read a Moodle calendar date line. Moodle prints things like
 * "Tuesday, 16 December, 10:00 AM" (no year), "16 Dec 2026 09:00 - 10:00"
 * or an all-day "25 December". Returns null when no date can be found.
 */
export function parseCalendarWhen(
  raw: string,
  now = new Date(),
): { start: string; end: string | null; allDay: boolean } | null {
  const line = text(raw)
  if (!line) return null
  let year: number | null = null
  let month: number | null = null
  let day: number | null = null

  let match = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(line)
  if (match) {
    year = Number(match[1])
    month = Number(match[2]) - 1
    day = Number(match[3])
  }
  if (month === null) {
    match = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/.exec(line)
    if (match) {
      day = Number(match[1])
      month = Number(match[2]) - 1
      year = Number(match[3])
      if (year < 100) year += 2000
    }
  }
  if (month === null) {
    match = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s*(\d{4})?\b/i.exec(line)
    if (match) {
      day = Number(match[1])
      month = MONTH_WORDS.indexOf(match[2].toLowerCase())
      year = match[3] ? Number(match[3]) : null
    }
  }
  if (month === null) {
    match = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?\b/i.exec(line)
    if (match) {
      month = MONTH_WORDS.indexOf(match[1].toLowerCase())
      day = Number(match[2])
      year = match[3] ? Number(match[3]) : null
    }
  }
  if (month === null || month < 0 || month > 11 || day === null || day < 1 || day > 31) return null

  let fullYear = year ?? now.getFullYear()
  if (year === null) {
    // A date more than half a year in the past is next year's date.
    const probe = new Date(fullYear, month, day, 23, 59)
    if (probe.getTime() < now.getTime() - 180 * 86_400_000) fullYear += 1
  }

  const times: { h: number; m: number }[] = []
  const timeRe = /\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b|\b(\d{1,2}):(\d{2})(?::\d{2})?\b/gi
  let clockMatch: RegExpExecArray | null
  while ((clockMatch = timeRe.exec(line)) !== null && times.length < 2) {
    const clock = clockMatch[3]
      ? clockFromText(clockMatch[1], clockMatch[2], clockMatch[3])
      : clockFromText(clockMatch[4], clockMatch[5], undefined)
    if (clock) times.push(clock)
  }

  if (times.length === 0) {
    const noon = new Date(fullYear, month, day, 12, 0, 0)
    return { start: noon.toISOString(), end: null, allDay: true }
  }
  const start = new Date(fullYear, month, day, times[0].h, times[0].m, 0)
  let end: Date | null = null
  if (times.length > 1) {
    const candidate = new Date(fullYear, month, day, times[1].h, times[1].m, 0)
    if (candidate.getTime() > start.getTime()) end = candidate
  }
  return { start: start.toISOString(), end: end ? end.toISOString() : null, allDay: false }
}

/**
 * Read the Moodle calendar page (upcoming view). Forgiving on purpose: it
 * looks for event blocks with a title link and a date line, and skips
 * anything it cannot understand instead of throwing. Moodle themes differ,
 * so a page with no match simply returns an empty list.
 */
export function parseCalendarEvents(html: string, base: string, now = new Date()): MoodleCalendarEvent[] {
  const $ = cheerio.load(html)
  const blocks = $('[data-eventid], .event-list-item, .event, .calendar-event')

  const out: MoodleCalendarEvent[] = []
  const seen = new Set<string>()
  blocks.each((_, element) => {
    const $block = $(element)
    // Use the innermost event block so a wrapper never doubles an event.
    if ($block.find('[data-eventid], .event-list-item, .event, .calendar-event').length > 0) return
    const blockText = text($block.text())
    const link = (() => {
      const preferred = $block
        .find('h1 a[href], h2 a[href], h3 a[href], h4 a[href], h5 a[href], .name a[href], a[href*="event.php"], a[href*="calendar/view.php"], a[href*="/mod/"]')
        .first()
      return preferred.length > 0 ? preferred : $block.find('a[href]').first()
    })()
    const title = text(link.text()) || text($block.find('h1, h2, h3, h4, h5, .name, .eventname').first().text())
    if (!title) return

    let when: { start: string; end: string | null; allDay: boolean } | null = null
    const timeAttr = $block.find('time[datetime]').first().attr('datetime')
    if (timeAttr) {
      const parsed = Date.parse(timeAttr)
      if (!Number.isNaN(parsed)) {
        when = { start: new Date(parsed).toISOString(), end: null, allDay: !/\d{1,2}:\d{2}/.test(timeAttr) }
      }
    }
    if (!when) {
      const dateText = text($block.find('.date, .eventdate, .event-date, [data-region="event-date"]').first().text())
      if (dateText) when = parseCalendarWhen(dateText, now)
    }
    if (!when) when = parseCalendarWhen(blockText, now)
    if (!when) return

    const url = absolute(base, link.attr('href')) ?? ''
    const courseName = text($block.find('.course, .coursename, .course-name, .coursefullname').first().text()) || null
    const location = text($block.find('.location, .event-location').first().text()) || null
    const description = text($block.find('.description, .event-description').first().text()).slice(0, 300) || null
    const rawId = $block.attr('data-eventid') || idFromUrl(url, 'id') || url || title
    const id = `cal-${rawId}`.slice(0, 90)
    const key = `${id}@${when.start}`
    if (seen.has(key)) return
    seen.add(key)
    out.push({
      id,
      title: title.slice(0, 180),
      start: when.start,
      end: when.end,
      allDay: when.allDay,
      courseName,
      location,
      url,
      description,
    })
  })
  return out.sort((a, b) => Date.parse(a.start) - Date.parse(b.start)).slice(0, 80)
}

/** Fetch everything for an authenticated jar. */
export async function scrape(credentials: Credentials): Promise<MoodleSnapshot> {
  const base = credentials.baseUrl.replace(/\/$/, '')
  const jar: Jar = { ...credentials.cookies }
  const syncDeadline = Date.now() + SYNC_TIME_BUDGET_MS
  const fetcher = new Fetcher(jar, syncDeadline)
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
  let folderFetches = 0

  for (const course of courses) {
    if (budgetHit) break
    try {
      const page = await fetcher.get(`${base}/course/view.php?id=${course.id}`)
      const $ = cheerio.load(page)
      const coursePageResources = parseResources(page, course.id, course.name, base)
      resources.push(...coursePageResources)

      let attendanceHref = absolute(base, $('a[href*="/mod/attendance/view.php"]').first().attr('href')) ??
        absolute(base, $('a[href*="/mod/attendance/"]').first().attr('href'))
      // Some themes hide the activity link on the course page. Try the module index once.
      if (!attendanceHref) {
        try {
          const indexHtml = await fetcher.get(`${base}/mod/attendance/index.php?id=${course.id}`)
          const $index = cheerio.load(indexHtml)
          attendanceHref = absolute(base, $index('a[href*="/mod/attendance/view.php"]').first().attr('href'))
        } catch (error) {
          if (error instanceof MoodleError && error.code === 'budget') throw error
        }
      }
      const assignHref = absolute(base, $('a[href*="/mod/assign/"]').first().attr('href'))
      const quizHref = absolute(base, $('a[href*="/mod/quiz/"]').first().attr('href'))
      const forumHref = absolute(base, $('a[href*="/mod/forum/"]').first().attr('href'))

      if (attendanceHref) {
        try {
          const html = await fetcher.get(attendanceHref)
          const parsed = parseAttendance(html, course.id, course.name, attendanceHref)
          if (parsed.available) {
            attendance.push(parsed)
          } else {
            attendance.push({ ...parsed, available: false })
            if (!/no attendance|no sessions|not marked yet/i.test(html)) {
              warnings.push(`Attendance page had no readable sessions for ${course.name}.`)
            }
          }
        } catch (error) {
          if (error instanceof MoodleError && error.code === 'budget') throw error
          attendance.push({
            courseId: course.id,
            courseName: course.name,
            sessions: [],
            officialPercent: null,
            officialAttended: null,
            officialTotal: null,
            sourceUrl: attendanceHref,
            available: false,
          })
          warnings.push(`Attendance page unavailable for ${course.name}.`)
        }
      } else {
        attendance.push({
          courseId: course.id,
          courseName: course.name,
          sessions: [],
          officialPercent: null,
          officialAttended: null,
          officialTotal: null,
          sourceUrl: null,
          available: false,
        })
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

      // Folder activities keep their real files on a separate page. Fetch a few
      // when the request and time budget allow; never let a folder stop a sync.
      const folderLinks = findFolderLinks(page, base).slice(0, 2)
      for (const folder of folderLinks) {
        if (folderFetches >= 6 || fetcher.used >= REQUEST_BUDGET - 5 || Date.now() > syncDeadline - 1500) break
        folderFetches += 1
        try {
          const folderHtml = await fetcher.get(folder.url)
          resources.push(...parseResources(folderHtml, course.id, course.name, base, folder.name))
        } catch (error) {
          if (error instanceof MoodleError && error.code === 'budget') {
            warnings.push(`Folder contents skipped for ${course.name} to stay inside the sync time limit.`)
            break
          }
          if (error instanceof MoodleError && error.code === 'session') throw error
          warnings.push(`Folder page unavailable: ${folder.name} in ${course.name}.`)
        }
      }
    } catch (error) {
      if (error instanceof MoodleError && error.code === 'budget') {
        budgetHit = true
        warnings.push('The sync stopped early to stay inside its time limit, so some courses were skipped. Sync again to continue.')
      } else if (error instanceof MoodleError && error.code === 'session') {
        throw error
      } else {
        warnings.push(`Course page unavailable: ${course.name}.`)
      }
    }
  }

  // Dated class and event entries from the Moodle calendar. If the page is
  // not there or uses another layout, skip it with a warning; never crash.
  let calendarEvents: MoodleCalendarEvent[] = []
  try {
    if (!budgetHit) {
      const calendarHtml = await fetcher.get(`${base}/calendar/view.php?view=upcoming`)
      calendarEvents = parseCalendarEvents(calendarHtml, base)
    }
  } catch (error) {
    if (error instanceof MoodleError && error.code === 'session') throw error
    warnings.push('The Moodle calendar page could not be read, so portal calendar entries were skipped.')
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
    calendarEvents,
    warnings,
  }
}

/* --------------------------- course file bytes --------------------------- */

export const MAX_FILE_BYTES = 30 * 1024 * 1024

export interface DownloadedMoodleFile {
  bytes: Uint8Array
  contentType: string
  filename: string
  finalUrl: string
}

function filenameFromDisposition(header: string | null): string {
  if (!header) return ''
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header)?.[1]
  if (star) {
    try {
      return decodeURIComponent(star.trim().replace(/^"|"$/g, ''))
    } catch {
      return star.trim().replace(/^"|"$/g, '')
    }
  }
  const plain = /filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;]+)/i.exec(header)
  return (plain?.[1] ?? plain?.[2] ?? '').trim()
}

async function readLimitedBytes(response: Response, limit: number): Promise<Uint8Array> {
  const length = Number(response.headers.get('content-length') ?? '')
  if (Number.isFinite(length) && length > limit) {
    throw new MoodleError('too-large', 'This file is too large to save offline (limit 30 MB).')
  }
  let buffer: ArrayBuffer
  try {
    buffer = await response.arrayBuffer()
  } catch {
    throw new MoodleError('file', 'Moodle stopped sending the file. Try again in a moment.')
  }
  if (buffer.byteLength > limit) {
    throw new MoodleError('too-large', 'This file is too large to save offline (limit 30 MB).')
  }
  return new Uint8Array(buffer)
}

/**
 * Download one real Moodle file with the student's saved session.
 * A mod/resource or mod/page view page is resolved to its pluginfile link first.
 * The caller validates the URL origin/path before calling this function.
 */
export async function fetchMoodleFile(
  credentials: Credentials,
  url: string,
  limit = MAX_FILE_BYTES,
  depth = 0,
): Promise<DownloadedMoodleFile> {
  const jar: Jar = { ...credentials.cookies }
  let response: Response
  try {
    response = await fetchWithTimeout(url, {
      headers: {
        cookie: cookieHeader(jar),
        'user-agent': UA,
        accept: '*/*',
        'accept-language': 'en-IN,en;q=0.9',
      },
      redirect: 'follow',
    })
  } catch {
    throw new MoodleError('network', 'Moodle did not send the file in time. Try again in a moment.')
  }
  storeCookies(jar, response)
  if (response.status === 401 || response.status === 403) {
    throw new MoodleError('session', 'Moodle refused the file. Sign in again and retry.')
  }
  if (response.status === 404) {
    throw new MoodleError('file', 'This file is no longer on Moodle.')
  }
  if (!response.ok) {
    throw new MoodleError('file', `Moodle returned ${response.status} for this file.`)
  }

  const contentType = (response.headers.get('content-type') ?? 'application/octet-stream').split(';')[0].trim().toLowerCase()
  const isHtml = contentType === 'text/html' || contentType === 'application/xhtml+xml'
  const path = (() => {
    try {
      return new URL(response.url || url).pathname
    } catch {
      return ''
    }
  })()
  const viewPage = /\/mod\/(?:resource|page|folder)\//.test(path) && !/\/pluginfile\.php\//.test(path)

  if ((isHtml || viewPage) && depth < 2) {
    const html = await response.text().catch(() => '')
    if (loginPage(html)) throw new MoodleError('session', 'The Moodle session expired. Sign in again.')
    const next = findPluginfileInHtml(html, response.url || url)
    if (next) return fetchMoodleFile({ ...credentials, cookies: jar }, next, limit, depth + 1)
    if (/\/mod\/folder\//.test(path)) {
      throw new MoodleError('file', 'Open this folder on the course page to get its files.')
    }
    throw new MoodleError('file', 'Moodle did not return a downloadable file for this item.')
  }
  if (isHtml) {
    const html = await response.text().catch(() => '')
    if (loginPage(html)) throw new MoodleError('session', 'The Moodle session expired. Sign in again.')
    throw new MoodleError('file', 'Moodle returned a web page, not a file. This item may be an external link or a page.')
  }

  const bytes = await readLimitedBytes(response, limit)
  const filename = filenameFromDisposition(response.headers.get('content-disposition')) || decodeBasename(response.url || url) || 'moodle-file'
  return {
    bytes,
    contentType: contentType || 'application/octet-stream',
    filename,
    finalUrl: response.url || url,
  }
}
