/* Made By Aditya Singh */
/*
  Calendar subscription: fetch a private iCal link on the server, parse it,
  and cache the result for ten minutes.

  The address is a secret. It is sealed in the same AES-256-GCM vault as the
  Moodle session, never echoed back in full, and never fetched from a browser
  (Google blocks that with CORS).
*/
import { parseIcs } from './ics'
import type { IcsEvent } from './ics'

export const BAD_LINK = 'This calendar link did not work. Check it and paste it again.'

const CACHE_MS = 10 * 60 * 1000
const MAX_BYTES = 2 * 1024 * 1024
const UA = 'SIT-Zine/2.3 (student calendar reader)'

export interface CalendarFeed {
  connected: true
  name: string | null
  masked: string
  events: IcsEvent[]
  fetchedAt: string
}

export interface CalendarCache {
  feed: CalendarFeed
  at: number
}

/** Module memory lasts as long as the Worker isolate, which is enough for a refresh burst. */
const cache = new Map<string, CalendarCache>()

export function cachedFeed(url: string): CalendarFeed | null {
  const hit = cache.get(url)
  if (!hit) return null
  if (Date.now() - hit.at > CACHE_MS) {
    cache.delete(url)
    return null
  }
  return hit.feed
}

export function rememberFeed(url: string, feed: CalendarFeed): void {
  if (cache.size > 40) cache.clear()
  cache.set(url, { feed, at: Date.now() })
}

export function forgetFeed(url: string): void {
  cache.delete(url)
}

/** Hide the secret part of the address: host plus the last few characters of the id. */
export function maskUrl(url: string): string {
  try {
    const parsed = new URL(url)
    const parts = parsed.pathname.split('/').filter(Boolean)
    const marker = parts.findIndex((part) => /^(public|private|basic|full)$/i.test(part))
    const secret = marker > 0 ? parts[marker - 1] : (parts[parts.length - 1] ?? '')
    // Show only four characters, and from the front when the tail is a domain.
    const tail = /\.(com|org|net|edu|io|in)$/i.test(secret) ? secret.slice(0, 4) : secret.slice(-4)
    return `${parsed.host}${tail ? `/…${tail}` : ''}`
  } catch {
    return 'saved calendar'
  }
}

const PRIVATE_HOST = /^(localhost|.*\.local|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$)/i

/** Return a clean https address, or an error string for the student. */
export function cleanCalendarUrl(input: string): { url: string } | { error: string } {
  const raw = input.trim()
  if (!raw) return { error: 'Paste the secret iCal address first.' }
  if (raw.length > 800) return { error: BAD_LINK }
  const withScheme = raw.replace(/^webcals?:\/\//i, 'https://').replace(/^http:\/\//i, 'https://')
  let parsed: URL
  try {
    parsed = new URL(withScheme)
  } catch {
    return { error: BAD_LINK }
  }
  if (parsed.protocol !== 'https:') return { error: 'The address must start with https:// or webcal://.' }
  if (PRIVATE_HOST.test(parsed.hostname)) return { error: BAD_LINK }
  parsed.hash = ''
  return { url: parsed.toString() }
}

const MAX_REDIRECTS = 4

export async function fetchCalendar(url: string): Promise<CalendarFeed> {
  let response: Response | null = null
  let current = url
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    try {
      response = await fetch(current, {
        headers: { 'user-agent': UA, accept: 'text/calendar, text/plain, */*' },
        redirect: 'manual',
        signal: AbortSignal.timeout(12_000),
      })
    } catch {
      throw new Error(BAD_LINK)
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location')
      if (!location) throw new Error(BAD_LINK)
      let next: string
      try {
        next = new URL(location, current).toString()
      } catch {
        throw new Error(BAD_LINK)
      }
      // Every hop must pass the same public-https check, so a public link
      // cannot bounce the Worker to a private address.
      const checked = cleanCalendarUrl(next)
      if ('error' in checked) throw new Error(BAD_LINK)
      current = checked.url
      response = null
      continue
    }
    break
  }
  if (!response) throw new Error(BAD_LINK)
  if (!response.ok) throw new Error(BAD_LINK)

  const declared = Number(response.headers.get('content-length') ?? 0)
  if (declared > MAX_BYTES) throw new Error('That calendar is too large to read (over 2 MB).')

  const text = await response.text()
  if (!text.trimStart().toUpperCase().startsWith('BEGIN:VCALENDAR')) throw new Error(BAD_LINK)

  const parsed = parseIcs(text)
  const feed: CalendarFeed = {
    connected: true,
    name: parsed.name,
    masked: maskUrl(url),
    events: parsed.events,
    fetchedAt: new Date().toISOString(),
  }
  rememberFeed(url, feed)
  return feed
}
