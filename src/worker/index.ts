/*
  The API in front of the static app (Cloudflare Worker + Hono).

    GET  /api/health
    GET  /api/session     — is there a live encrypted session cookie?
    POST /api/login       — log in to lms.sitpune.edu.in, seal the session
    POST /api/logout
    GET  /api/sync        — scrape the live portal, return a snapshot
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
import { login, MoodleError, scrape } from './moodle'
import { ALERT_LIMIT, createAlerts, loadAlerts, markAlertsRead, parseAlerts } from './alerts'
import { DatabaseUnavailable } from './db'
import type { Credentials } from './moodle'
import { BAD_LINK, cachedFeed, cleanCalendarUrl, fetchCalendar, forgetFeed, maskUrl } from './calendar'
import type { CalendarFeed } from './calendar'

type Env = {
  ASSETS: Fetcher
  MOODLE_BASE_URL?: string
  VAULT_KEY?: string
  VAPID_PUBLIC_KEY?: string
  ENVIRONMENT?: string
  /* Postgres for the notification centre. Set locally in .env, when deployed
     with `npx wrangler secret put DATABASE_URL`. */
  DATABASE_URL?: string
}

type Variables = { vaultMode: 'secret' | 'fallback' }

const app = new Hono<{ Bindings: Env; Variables: Variables }>()
const COOKIE = 'sip_vault'
const CALENDAR_COOKIE = 'sip_cal'
const MAX_AGE = 60 * 60 * 24 * 30

app.use('/api/*', bodyLimit({ maxSize: 24 * 1024, onError: (c) => c.json({ error: 'Request is too large.' }, 413) }))

app.get('/api/health', (c) => c.json({ ok: true, at: new Date().toISOString() }))

async function readVault(c: { env: Env }): Promise<{ credentials: Credentials | null; key: CryptoKey; mode: 'secret' | 'fallback' }> {
  const { key, mode } = await vaultKey(c.env)
  const token = getCookie(c as never, COOKIE)
  if (!token) return { credentials: null, key, mode }
  const credentials = await decryptJson<Credentials>(key, token)
  return { credentials, key, mode }
}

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
    const { key, mode } = await vaultKey(c.env)
    const token = await encryptJson(key, credentials)
    setCookie(c, COOKIE, token, cookieOptions(c))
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
  return c.json({ ok: true })
})

app.get('/api/sync', async (c) => {
  const { credentials, key, mode } = await readVault(c)
  if (!credentials) return c.json({ error: 'Sign in to Moodle first.', code: 'unauthenticated' }, 401)

  try {
    const snapshot = await scrape(credentials)
    // Persist refreshed cookies (Moodle rotates MoodleSession silently).
    const refreshed: Credentials = { ...credentials, savedAt: new Date().toISOString() }
    setCookie(c, COOKIE, await encryptJson(key, refreshed), cookieOptions(c))
    return c.json({ ...snapshot, vault: mode }, 200, { 'cache-control': 'no-store' })
  } catch (error) {
    if (error instanceof MoodleError && error.code === 'session') {
      try {
        const fresh = await login(credentials.baseUrl, credentials.username, credentials.password)
        const snapshot = await scrape(fresh)
        setCookie(c, COOKIE, await encryptJson(key, fresh), cookieOptions(c))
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

/* ----------------------------- calendar feed ---------------------------- */

interface SavedCalendar {
  url: string
  savedAt: string
}

async function readCalendar(c: { env: Env }): Promise<{ saved: SavedCalendar | null; key: CryptoKey }> {
  const { key } = await vaultKey(c.env)
  const token = getCookie(c as never, CALENDAR_COOKIE)
  if (!token) return { saved: null, key }
  const saved = await decryptJson<SavedCalendar>(key, token)
  if (!saved || typeof saved.url !== 'string') return { saved: null, key }
  return { saved, key }
}

app.get('/api/calendar', async (c) => {
  const { saved } = await readCalendar(c)
  if (!saved) return c.json({ connected: false, events: [] }, 200, { 'cache-control': 'no-store' })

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
    const { key } = await vaultKey(c.env)
    const saved: SavedCalendar = { url: cleaned.url, savedAt: new Date().toISOString() }
    setCookie(c, CALENDAR_COOKIE, await encryptJson(key, saved), cookieOptions(c))
    return c.json(feed, 200, { 'cache-control': 'no-store' })
  } catch (error) {
    const message = error instanceof Error && error.message !== BAD_LINK ? error.message : BAD_LINK
    return c.json({ error: message }, 400, { 'cache-control': 'no-store' })
  }
})

app.post('/api/calendar/remove', async (c) => {
  const { saved } = await readCalendar(c)
  if (saved) forgetFeed(saved.url)
  deleteCookie(c, CALENDAR_COOKIE, { path: '/' })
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
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw))

export default app
