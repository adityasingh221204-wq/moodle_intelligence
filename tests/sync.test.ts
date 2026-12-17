/* Made By Aditya Singh */
/* Sync route checks: authenticated scrape returns a snapshot and new courses,
   and the manual Sync button path has a real authenticated endpoint. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

import app from '../src/worker/index'
import { encryptJson, vaultKey } from '../src/worker/crypto'

const root = join(__dirname, '..')
const BASE = 'https://lms.sitpune.edu.in'
const fixture = (name: string) => readFileSync(join(root, 'tests/fixtures', name), 'utf8')

afterEach(() => vi.unstubAllGlobals())

async function vaultCookie(credentials: Record<string, unknown>): Promise<string> {
  const { key } = await vaultKey({})
  return `sip_vault=${await encryptJson(key, { credentials, calendar: null })}`
}

describe('/api/sync', () => {
  const credentials = {
    baseUrl: BASE,
    username: '22CS101',
    password: 'secret',
    fullName: 'Aarav Sharma',
    cookies: { MoodleSession: 'abc123456789' },
    sesskey: 'sesskey42',
    savedAt: '2026-12-17T00:00:00.000Z',
  }

  it('rejects a sync without a session with 401', async () => {
    const response = await app.request('http://localhost/api/sync')
    expect(response.status).toBe(401)
    expect((await response.json()) as { code: string }).toMatchObject({ code: 'unauthenticated' })
  })

  it('returns a fresh snapshot for a signed-in session, including folder files', async () => {
    const pages: Record<string, string> = {
      [`${BASE}/my/`]: fixture('dashboard.html'),
      [`${BASE}/course/view.php?id=12`]: fixture('course.html'),
      [`${BASE}/course/view.php?id=13`]: fixture('course-plain.html'),
      [`${BASE}/mod/attendance/view.php?id=120`]: fixture('attendance.html'),
      [`${BASE}/mod/assign/index.php?id=12`]: fixture('assign.html'),
      [`${BASE}/mod/quiz/index.php?id=12`]: fixture('quiz.html'),
      [`${BASE}/mod/forum/view.php?id=130`]: fixture('forum.html'),
      [`${BASE}/mod/folder/view.php?id=402`]: fixture('folder.html'),
      [`${BASE}/calendar/view.php?view=upcoming`]: fixture('moodle-calendar.html'),
    }
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      return new Response(pages[url] ?? 'Not found', {
        status: pages[url] ? 200 : 404,
        headers: { 'content-type': 'text/html' },
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const cookie = await vaultCookie(credentials)
    const response = await app.request('http://localhost/api/sync', { headers: { cookie } })
    expect(response.status).toBe(200)
    const body = (await response.json()) as {
      courses: Array<{ courseId: string; courseName: string }>
      resources: Array<{ name: string }>
      attendance: unknown[]
      vault: string
    }
    expect(body.courses.map((course) => course.courseName)).toEqual(['Data Structures', 'Database Systems'])
    expect(body.resources.map((item) => item.name)).toContain('Lab manual 1.pdf')
    expect(body.resources.map((item) => item.name)).toContain('Unit 3 notes')
    expect(body.attendance).toHaveLength(2)
    expect(body.vault).toBe('fallback')
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(10)
  })
})
