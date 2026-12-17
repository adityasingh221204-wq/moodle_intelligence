/* Made By Aditya Singh */
/*
  The API in front of the static app (Cloudflare Worker + Hono).

    GET  /api/health
    GET  /api/session     — is there a live encrypted session cookie?
    POST /api/login       — log in to lms.sitpune.edu.in, seal the session
    POST /api/logout
    GET  /api/sync        — scrape the live portal, return a snapshot
    GET  /api/attendance  — last good Moodle attendance saved for this user
    GET  /api/files/fetch — download one real Moodle course file (cached)
    GET  /api/push/key    — VAPID public key, when configured
    GET  /api/alerts      — the notification centre, newest first (Postgres)
    POST /api/alerts      — store the alerts a sync just raised
    POST /api/alerts/read — mark one alert, or every alert, as read

  Credentials never leave the encrypted HttpOnly cookie. Nothing is logged.
*/
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'

import type { SessionState } from '../shared/types'
import { decryptJson, encryptJson, vaultKey } from './crypto'
import { fetchMoodleFile, login, MoodleError, scrape } from './moodle'
import { allowedFileUrl, contentDisposition, fileCacheKey, loadFileCache, safeDownloadName, saveFileCache } from './fileStore'
import { ALERT_LIMIT, createAlerts, loadAlerts, markAlertsRead, parseAlerts } from './alerts'
import { DatabaseUnavailable } from './db'
import { isDatabaseUnavailable, loadSavedAttendance, mergeAttendance, saveAttendance } from './attendanceStore'
import type { Credentials } from './moodle'
import { BAD_LINK, cachedFeed, cleanCalendarUrl, fetchCalendar, forgetFeed, maskUrl } from './calendar'
import type { CalendarFeed } from './calendar'

type Env = {
  ASSETS?: Fetcher
  MOODLE_BASE_URL?: string
  VAULT_KEY?: string
  VAPID_PUBLIC_KEY?: string
  ENVIRONMENT?: string
  /* Postgres for the notification centre. Set locally in .env, when deployed
     with `npx wrangler secret put DATABASE_URL`. */
  DATABASE_URL?: string
}

type Variables = { vaultMode: 'secret' | 'fallback' }

interface SavedCalendar {
  url: string
  savedAt: string
}

/* The encrypted vault cookie holds the Moodle session and the subscribed
   calendar link together, so both stay private and go away on sign-out. */
interface VaultPayload {
  credentials: Credentials | null
  calendar: SavedCalendar | null
}

const app = new Hono<{ Bindings: Env; Variables: Variables }>()

/* Vercel (and other Node hosts) call app.fetch(req) with no bindings, so the
   values live in process.env instead of c.env. Copy the API variables across
   when the Worker bindings are missing. On Cloudflare, c.env already has
   them and nothing changes. */
function withNodeEnv(c: { env?: Env }): Env {
  const current = (c.env ?? {}) as Env
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
  if (!proc?.env) return current
  const merged: Record<string, unknown> = { ...current }
  for (const key of ['MOODLE_BASE_URL', 'VAULT_KEY', 'VAPID_PUBLIC_KEY', 'DATABASE_URL', 'ENVIRONMENT'] as const) {
    if (!merged[key] && proc.env[key]) merged[key] = proc.env[key]
  }
  ;(c as { env?: Env }).env = merged as Env
  return merged as Env
}

app.use('*', async (c, next) => {
  withNodeEnv(c)
  await next()
})

// Every API failure answers with JSON, never a bare gateway page. The client
// turns this into a calm line and keeps the saved snapshot on screen.
app.onError((_error, c) => {
  if (c.req.path.startsWith('/api/')) {
    return c.json({ error: 'The server hit a problem. Try again in a moment.', code: 'server' }, 500, {
      'cache-control': 'no-store',
    })
  }
  return c.text('Something went wrong.', 500)
})

const COOKIE = 'sip_vault'
/** Older builds saved the calendar link in its own cookie; still read and then clear it. */
const LEGACY_CALENDAR_COOKIE = 'sip_cal'
const MAX_AGE = 60 * 60 * 24 * 30

app.use('/api/*', bodyLimit({ maxSize: 24 * 1024, onError: (c) => c.json({ error: 'Request is too large.' }, 413) }))

// A state-changing call must come from this same site. Requests without an
// Origin header (curl, server checks) still work; browsers always send one on
// cross-site POST requests.
app.use('/api/*', async (c, next) => {
  const method = c.req.method
  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    const origin = c.req.header('origin')
    if (origin) {
      let originUrl = ''
      try {
        originUrl = new URL(origin).origin
      } catch {
        originUrl = ''
      }
      if (originUrl !== new URL(c.req.url).origin) {
        return c.json({ error: 'This request came from another site.' }, 403, { 'cache-control': 'no-store' })
      }
    }
  }
  await next()
})

app.get('/api/health', (c) => c.json({ ok: true, at: new Date().toISOString() }))

function cookieOptions(c: { req: { url: string } }) {
  const secure = new URL(c.req.url).protocol === 'https:'
  return {
    httpOnly: true,
    secure,
    sameSite: 'Lax' as const,
    path: '/',
    maxAge: MAX_AGE,
  }
}

async function readVault(c: { env: Env }): Promise<{
  credentials: Credentials | null
  calendar: SavedCalendar | null
  key: CryptoKey
  mode: 'secret' | 'fallback'
}> {
  const { key, mode } = await vaultKey(c.env)
  const token = getCookie(c as never, COOKIE)
  if (!token) return { credentials: null, calendar: null, key, mode }
  const raw = await decryptJson<Credentials | VaultPayload>(key, token)
  if (!raw) return { credentials: null, calendar: null, key, mode }
  // Cookies written before the calendar moved in hold only the credentials.
  if ('credentials' in raw) {
    return { credentials: raw.credentials ?? null, calendar: raw.calendar ?? null, key, mode }
  }
  return { credentials: raw, calendar: null, key, mode }
}

async function writeVault(
  c: { env: Env; req: { url: string } },
  key: CryptoKey,
  payload: VaultPayload,
): Promise<void> {
  setCookie(c as never, COOKIE, await encryptJson(key, payload), cookieOptions(c))
}

app.get('/api/session', async (c) => {
  const { credentials, mode } = await readVault(c)
  const state: SessionState & { vault: 'secret' | 'fallback' } = {
    authenticated: Boolean(credentials),
    username: credentials?.username ?? null,
    fullName: credentials?.fullName ?? null,
    lastSyncAt: null,
    vault: mode,
  }
  return c.json(state, 200, { 'cache-control': 'no-store' })
})

app.post('/api/login', async (c) => {
  const existing = await readVault(c)
  const body = (await c.req.json().catch(() => null)) as
    | { username?: string; password?: string }
    | null
  if (!body || typeof body.username !== 'string' || typeof body.password !== 'string') {
    return c.json({ error: 'Send a username and a password.' }, 400)
  }
  if (body.username.length > 120 || body.password.length > 200) {
    return c.json({ error: 'Those values are too long for the Moodle login form.' }, 422)
  }
  const baseUrl = (c.env.MOODLE_BASE_URL ?? 'https://lms.sitpune.edu.in').replace(/\/$/, '')
  try {
    const credentials = await login(baseUrl, body.username, body.password)
    const { key, mode } = existing
    await writeVault(c, key, { credentials, calendar: existing.calendar })
    return c.json(
      {
        ok: true,
        authenticated: true,
        username: credentials.username,
        fullName: credentials.fullName,
        sesskey: credentials.sesskey ? 'captured' : 'not-issued',
        vault: mode,
      },
      200,
      { 'cache-control': 'no-store' },
    )
  } catch (error) {
    if (error instanceof MoodleError) {
      const status = error.code === 'credentials' || error.code === 'captcha' ? 401 : 502
      return c.json({ error: error.message, code: error.code }, status)
    }
    return c.json({ error: 'The Moodle login failed for an unknown reason.' }, 502)
  }
})

app.post('/api/logout', (c) => {
  deleteCookie(c, COOKIE, { path: '/' })
  deleteCookie(c, LEGACY_CALENDAR_COOKIE, { path: '/' })
  return c.json({ ok: true })
})

/** Merge a fresh scrape with the saved attendance, then save the result. */
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), ms)
      }),
    ])
  } catch {
    return null
  } finally {
    if (timer) clearTimeout(timer)
  }
}

async function mergeAndSaveAttendance(
  snapshot: Awaited<ReturnType<typeof scrape>>,
  username: string,
  binding: string | undefined,
): Promise<Awaited<ReturnType<typeof scrape>>> {
  let saved: { attendance: Awaited<ReturnType<typeof scrape>>['attendance']; fetchedAt: string | null } = {
    attendance: [],
    fetchedAt: null,
  }
  // A slow or missing database must never make sync look dead. Wait at most
  // 2.5 seconds for the saved copy, and at most 3 seconds to save the new one.
  if (binding || (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.DATABASE_URL) {
    const loaded = await withTimeout(loadSavedAttendance(username, binding), 2500)
    if (loaded) saved = loaded
  }
  const merged = mergeAttendance(saved.attendance, snapshot.attendance)
  const warnings = snapshot.warnings.slice()
  if (merged.keptPrevious.length > 0) {
    warnings.push(
      `Attendance page had no readable data for ${merged.keptPrevious.join(', ')}; showing the last good numbers.`,
    )
  }
  const next = { ...snapshot, attendance: merged.attendance, warnings }
  if (next.attendance.length > 0) {
    await withTimeout(saveAttendance(username, next.attendance, next.fetchedAt, binding).then(() => true), 3000)
  }
  return next
}

app.get('/api/attendance', async (c) => {
  const { credentials } = await readVault(c)
  if (!credentials) return c.json({ error: 'Sign in to Moodle first.', code: 'unauthenticated' }, 401)
  try {
    const saved = await loadSavedAttendance(credentials.username, c.env.DATABASE_URL)
    return c.json(
      { attendance: saved.attendance, fetchedAt: saved.fetchedAt, saved: Boolean(saved.fetchedAt) },
      200,
      { 'cache-control': 'no-store' },
    )
  } catch (error) {
    if (isDatabaseUnavailable(error)) {
      return c.json({ attendance: [], fetchedAt: null, saved: false }, 200, { 'cache-control': 'no-store' })
    }
    return c.json({ error: 'The attendance store did not answer. Try again in a moment.', code: 'attendance' }, 502, {
      'cache-control': 'no-store',
    })
  }
})

app.get('/api/sync', async (c) => {
  const { credentials, calendar, key, mode } = await readVault(c)
  if (!credentials) return c.json({ error: 'Sign in to Moodle first.', code: 'unauthenticated' }, 401)

  try {
    const snapshot = await mergeAndSaveAttendance(await scrape(credentials), credentials.username, c.env.DATABASE_URL)
    // Persist refreshed cookies (Moodle rotates MoodleSession silently).
    const refreshed: Credentials = { ...credentials, savedAt: new Date().toISOString() }
    await writeVault(c, key, { credentials: refreshed, calendar })
    return c.json({ ...snapshot, vault: mode }, 200, { 'cache-control': 'no-store' })
  } catch (error) {
    if (error instanceof MoodleError && error.code === 'session') {
      try {
        const fresh = await login(credentials.baseUrl, credentials.username, credentials.password)
        const snapshot = await mergeAndSaveAttendance(await scrape(fresh), fresh.username, c.env.DATABASE_URL)
        await writeVault(c, key, { credentials: fresh, calendar })
        return c.json({ ...snapshot, vault: mode, refreshed: true }, 200, { 'cache-control': 'no-store' })
      } catch (retry) {
        if (retry instanceof MoodleError) {
          const status = retry.code === 'credentials' || retry.code === 'captcha' ? 401 : 502
          return c.json({ error: retry.message, code: retry.code }, status)
        }
      }
    }
    if (error instanceof MoodleError) {
      const status = error.code === 'credentials' ? 401 : 502
      return c.json({ error: error.message, code: error.code }, status)
    }
    return c.json({ error: 'The sync failed for an unknown reason.' }, 502)
  }
})

/* ------------------------------ course files ----------------------------- */

app.get('/api/files/fetch', async (c) => {
  const { credentials } = await readVault(c)
  if (!credentials) return c.json({ error: 'Sign in to Moodle first.', code: 'unauthenticated' }, 401)
  const target = allowedFileUrl(credentials.baseUrl, c.req.query('url'))
  if (!target) {
    return c.json({ error: 'This link is not a downloadable Moodle course file.', code: 'bad_url' }, 400, {
      'cache-control': 'no-store',
    })
  }
  const key = await fileCacheKey(target)
  let file = await loadFileCache(credentials.username, key, c.env.DATABASE_URL)
  if (!file) {
    try {
      const fetched = await fetchMoodleFile(credentials, target)
      file = {
        bytes: fetched.bytes,
        contentType: fetched.contentType,
        filename: fetched.filename,
        size: fetched.bytes.length,
        fetchedAt: new Date().toISOString(),
      }
      await saveFileCache(credentials.username, key, file, c.env.DATABASE_URL)
    } catch (error) {
      if (error instanceof MoodleError) {
        const status = error.code === 'session' ? 401 : error.code === 'too-large' ? 413 : error.code === 'file' ? 404 : 502
        return c.json({ error: error.message, code: error.code }, status, { 'cache-control': 'no-store' })
      }
      return c.json({ error: 'Moodle did not send this file. Try again in a moment.' }, 502, { 'cache-control': 'no-store' })
    }
  }
  const filename = safeDownloadName(c.req.query('name'), file.filename)
  const headers = new Headers({
    'content-type': file.contentType || 'application/octet-stream',
    'content-length': String(file.bytes.length),
    'content-disposition': contentDisposition(filename),
    'cache-control': 'private, no-store',
    'x-file-cache': 'server',
  })
  const body = file.bytes.buffer.slice(file.bytes.byteOffset, file.bytes.byteOffset + file.bytes.byteLength) as ArrayBuffer
  return new Response(body, { status: 200, headers })
})

/* ----------------------------- calendar feed ---------------------------- */

async function readCalendar(c: { env: Env }): Promise<{
  saved: SavedCalendar | null
  key: CryptoKey
  credentials: Credentials | null
}> {
  const vault = await readVault(c)
  if (vault.calendar) return { saved: vault.calendar, key: vault.key, credentials: vault.credentials }
  const legacy = getCookie(c as never, LEGACY_CALENDAR_COOKIE)
  if (legacy) {
    const old = await decryptJson<SavedCalendar>(vault.key, legacy)
    if (old && typeof old.url === 'string') {
      return { saved: old, key: vault.key, credentials: vault.credentials }
    }
  }
  return { saved: null, key: vault.key, credentials: vault.credentials }
}

app.get('/api/calendar', async (c) => {
  const { saved, key, credentials } = await readCalendar(c)
  if (!saved) return c.json({ connected: false, events: [] }, 200, { 'cache-control': 'no-store' })
  if (getCookie(c, LEGACY_CALENDAR_COOKIE)) {
    // Move an old separate cookie into the vault on the first read.
    await writeVault(c, key, { credentials, calendar: saved })
    deleteCookie(c, LEGACY_CALENDAR_COOKIE, { path: '/' })
  }

  const cached = cachedFeed(saved.url)
  if (cached) return c.json({ ...cached, cached: true }, 200, { 'cache-control': 'no-store' })

  try {
    const feed = await fetchCalendar(saved.url)
    return c.json(feed, 200, { 'cache-control': 'no-store' })
  } catch {
    // Keep the saved link: a Google outage must not erase it. The student can
    // retry, or paste a fresh address.
    const empty: CalendarFeed = {
      connected: true,
      name: null,
      masked: maskUrl(saved.url),
      events: [],
      fetchedAt: new Date().toISOString(),
    }
    return c.json({ ...empty, error: BAD_LINK }, 200, { 'cache-control': 'no-store' })
  }
})

app.post('/api/calendar', async (c) => {
  const body = (await c.req.json().catch(() => null)) as { url?: unknown } | null
  if (!body || typeof body.url !== 'string') return c.json({ error: 'Send the iCal address.' }, 400)

  const cleaned = cleanCalendarUrl(body.url)
  if ('error' in cleaned) return c.json({ error: cleaned.error }, 400)

  try {
    const feed = await fetchCalendar(cleaned.url)
    const { key, credentials } = await readVault(c)
    const saved: SavedCalendar = { url: cleaned.url, savedAt: new Date().toISOString() }
    await writeVault(c, key, { credentials, calendar: saved })
    deleteCookie(c, LEGACY_CALENDAR_COOKIE, { path: '/' })
    return c.json(feed, 200, { 'cache-control': 'no-store' })
  } catch (error) {
    const message = error instanceof Error && error.message !== BAD_LINK ? error.message : BAD_LINK
    return c.json({ error: message }, 400, { 'cache-control': 'no-store' })
  }
})

app.post('/api/calendar/remove', async (c) => {
  const { saved, key, credentials } = await readCalendar(c)
  if (saved) forgetFeed(saved.url)
  deleteCookie(c, LEGACY_CALENDAR_COOKIE, { path: '/' })
  if (credentials) {
    await writeVault(c, key, { credentials, calendar: null })
  } else {
    deleteCookie(c, COOKIE, { path: '/' })
  }
  return c.json({ ok: true, connected: false }, 200, { 'cache-control': 'no-store' })
})

app.get('/api/push/key', (c) =>
  c.json(
    c.env.VAPID_PUBLIC_KEY
      ? { key: c.env.VAPID_PUBLIC_KEY, enabled: true }
      : {
          key: null,
          enabled: false,
          hint: 'Set VAPID_PUBLIC_KEY to allow Web Push while the app is closed. In-app alerts work now.',
        },
    200,
    { 'cache-control': 'no-store' },
  ),
)

function alertFailure(error: unknown): { status: 502 | 503; message: string } {
  if (error instanceof DatabaseUnavailable) return { status: 503, message: error.message }
  return { status: 502, message: 'The alert store did not answer. Try again in a moment.' }
}

app.get('/api/alerts', async (c) => {
  try {
    const items = await loadAlerts(c.env.DATABASE_URL, ALERT_LIMIT)
    return c.json({ items }, 200, { 'cache-control': 'no-store' })
  } catch (error) {
    const { status, message } = alertFailure(error)
    return c.json({ error: message, code: 'alerts' }, status)
  }
})

app.post('/api/alerts', async (c) => {
  const body = (await c.req.json().catch(() => null)) as { items?: unknown } | null
  if (!body || !Array.isArray(body.items)) return c.json({ error: 'Send an items array.' }, 400)
  const items = parseAlerts(body.items, ALERT_LIMIT)
  if (items.length === 0) return c.json({ error: 'No alert had an id and a title.' }, 422)
  try {
    const saved = await createAlerts(items, c.env.DATABASE_URL)
    return c.json({ ok: true, saved }, 200, { 'cache-control': 'no-store' })
  } catch (error) {
    const { status, message } = alertFailure(error)
    return c.json({ error: message, code: 'alerts' }, status)
  }
})

app.post('/api/alerts/read', async (c) => {
  const body = (await c.req.json().catch(() => null)) as { ids?: unknown; all?: unknown } | null
  if (!body) return c.json({ error: 'Send ids or all: true.' }, 400)
  let ids: string[] | 'all'
  if (body.all === true) {
    ids = 'all'
  } else if (Array.isArray(body.ids)) {
    ids = body.ids.filter((id): id is string => typeof id === 'string').slice(0, ALERT_LIMIT)
    if (ids.length === 0) return c.json({ error: 'Send ids or all: true.' }, 422)
  } else {
    return c.json({ error: 'Send ids or all: true.' }, 422)
  }
  try {
    const marked = await markAlertsRead(c.env.DATABASE_URL, ids)
    return c.json({ ok: true, marked }, 200, { 'cache-control': 'no-store' })
  } catch (error) {
    const { status, message } = alertFailure(error)
    return c.json({ error: message, code: 'alerts' }, status)
  }
})

app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))
app.all('*', (c) => {
  const assets = withNodeEnv(c).ASSETS
  // On Vercel static files are served by the platform and only /api/* reaches
  // this app, so there is no ASSETS binding. On Cloudflare it is always there.
  return assets ? assets.fetch(c.req.raw) : c.json({ error: 'Not found.' }, 404)
})

export default app
