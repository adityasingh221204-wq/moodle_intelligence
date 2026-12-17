/* Made By Aditya Singh */
import { afterEach, describe, expect, it, vi } from 'vitest'

import { parseIcs } from '../src/worker/ics'
import { BAD_LINK, cleanCalendarUrl, fetchCalendar, maskUrl } from '../src/worker/calendar'

const WINDOW = {
  from: new Date('2026-12-01T00:00:00.000Z'),
  to: new Date('2026-12-31T23:59:59.000Z'),
  max: 50,
}

function ics(...lines: string[]): string {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Test//EN', ...lines, 'END:VCALENDAR'].join('\r\n')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('parseIcs', () => {
  it('reads a single timed event with location and description', () => {
    const text = ics(
      'BEGIN:VEVENT',
      'UID:class-1',
      'DTSTART:20261218T100000Z',
      'DTEND:20261218T110000Z',
      'SUMMARY:Data Structures lecture',
      'LOCATION:SIT Pune\\, C-204',
      'DESCRIPTION:Topic: graphs\\nBring the lab file',
      'END:VEVENT',
    )
    const { events, name } = parseIcs(text, WINDOW)
    expect(name).toBeNull()
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      id: 'class-1@2026-12-18T10:00:00.000Z',
      title: 'Data Structures lecture',
      start: '2026-12-18T10:00:00.000Z',
      end: '2026-12-18T11:00:00.000Z',
      allDay: false,
      location: 'SIT Pune, C-204',
      description: 'Topic: graphs Bring the lab file',
      recurring: false,
    })
  })

  it('keeps all-day events on their day and reads the calendar name', () => {
    const text = ics(
      'X-WR-CALNAME:College Calendar',
      'BEGIN:VEVENT',
      'UID:holiday-1',
      'DTSTART;VALUE=DATE:20261225',
      'SUMMARY:Winter break',
      'END:VEVENT',
    )
    const { events, name } = parseIcs(text, WINDOW)
    expect(name).toBe('College Calendar')
    expect(events[0]).toMatchObject({
      title: 'Winter break',
      start: '2026-12-25T12:00:00.000Z',
      end: null,
      allDay: true,
    })
  })

  it('unfolds wrapped lines and trims empty location and description', () => {
    const text = ics(
      'BEGIN:VEVENT',
      'UID:folded',
      'DTSTART:20261220T090000Z',
      'SUMMARY:Long title that is',
      '  wrapped across lines',
      'LOCATION:',
      'DESCRIPTION:',
      'END:VEVENT',
    )
    const { events } = parseIcs(text, WINDOW)
    expect(events[0].title).toBe('Long title that is wrapped across lines')
    expect(events[0].location).toBeNull()
    expect(events[0].description).toBeNull()
  })

  it('expands a weekly repeating event on the listed weekdays', () => {
    const text = ics(
      'BEGIN:VEVENT',
      'UID:weekly-1',
      'DTSTART:20261207T100000Z',
      'DTEND:20261207T110000Z',
      'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4',
      'SUMMARY:Lab session',
      'END:VEVENT',
    )
    const { events } = parseIcs(text, WINDOW)
    expect(events.map((event) => event.start)).toEqual([
      '2026-12-07T10:00:00.000Z',
      '2026-12-09T10:00:00.000Z',
      '2026-12-14T10:00:00.000Z',
      '2026-12-16T10:00:00.000Z',
    ])
    expect(events.every((event) => event.recurring)).toBe(true)
    expect(events[0].end).toBe('2026-12-07T11:00:00.000Z')
  })

  it('drops an instance listed in EXDATE', () => {
    const text = ics(
      'BEGIN:VEVENT',
      'UID:weekly-2',
      'DTSTART:20261207T100000Z',
      'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4',
      'EXDATE:20261209T100000Z',
      'SUMMARY:Lab session',
      'END:VEVENT',
    )
    const { events } = parseIcs(text, WINDOW)
    expect(events.map((event) => event.start)).toEqual([
      '2026-12-07T10:00:00.000Z',
      '2026-12-14T10:00:00.000Z',
      '2026-12-16T10:00:00.000Z',
    ])
  })

  it('stops a weekly repeat at UNTIL', () => {
    const text = ics(
      'BEGIN:VEVENT',
      'UID:weekly-3',
      'DTSTART:20261207T100000Z',
      'RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20261221T100000Z',
      'SUMMARY:Lab session',
      'END:VEVENT',
    )
    const { events } = parseIcs(text, WINDOW)
    expect(events.map((event) => event.start)).toEqual([
      '2026-12-07T10:00:00.000Z',
      '2026-12-14T10:00:00.000Z',
      '2026-12-21T10:00:00.000Z',
    ])
  })

  it('drops events outside the requested window and caps the list', () => {
    const text = ics(
      'BEGIN:VEVENT',
      'UID:old',
      'DTSTART:20260101T100000Z',
      'SUMMARY:Last year',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:new',
      'DTSTART:20261215T100000Z',
      'SUMMARY:Inside',
      'END:VEVENT',
    )
    const { events } = parseIcs(text, WINDOW)
    expect(events.map((event) => event.title)).toEqual(['Inside'])

    const capped = parseIcs(text, { ...WINDOW, from: new Date('2025-01-01T00:00:00.000Z'), max: 1 })
    expect(capped.events).toHaveLength(1)
  })
})

describe('cleanCalendarUrl', () => {
  it('keeps a valid https calendar link', () => {
    const input = 'https://calendar.google.com/calendar/ical/abc123%40group.calendar.google.com/public/basic.ics'
    expect(cleanCalendarUrl(input)).toEqual({ url: input })
  })

  it('turns webcal and http links into https', () => {
    expect(cleanCalendarUrl('webcal://example.org/team.ics')).toEqual({ url: 'https://example.org/team.ics' })
    expect(cleanCalendarUrl('webcals://example.org/team.ics')).toEqual({ url: 'https://example.org/team.ics' })
    expect(cleanCalendarUrl('http://example.org/team.ics')).toEqual({ url: 'https://example.org/team.ics' })
  })

  it('rejects empty, malformed, private and oversized input', () => {
    expect(cleanCalendarUrl('   ')).toEqual({ error: 'Paste the secret iCal address first.' })
    expect(cleanCalendarUrl('not a link')).toEqual({ error: BAD_LINK })
    expect(cleanCalendarUrl('https://127.0.0.1/cal.ics')).toEqual({ error: BAD_LINK })
    expect(cleanCalendarUrl('https://localhost/cal.ics')).toEqual({ error: BAD_LINK })
    expect(cleanCalendarUrl('https://192.168.1.20/cal.ics')).toEqual({ error: BAD_LINK })
    expect(cleanCalendarUrl('https://10.0.0.5/cal.ics')).toEqual({ error: BAD_LINK })
    expect(cleanCalendarUrl(`https://example.org/${'a'.repeat(900)}`)).toEqual({ error: BAD_LINK })
    const otherScheme = cleanCalendarUrl('ftp://example.org/cal.ics')
    expect('error' in otherScheme).toBe(true)
  })
})

describe('maskUrl', () => {
  it('shows the host and four characters, never the secret', () => {
    const google = 'https://calendar.google.com/calendar/ical/en.usa%23holiday%40group.v.calendar.google.com/public/basic.ics'
    expect(maskUrl(google)).toBe('calendar.google.com/…en.u')
    expect(maskUrl(google)).not.toContain('holiday')

    expect(maskUrl('https://www.officeholidays.com/ics/india')).toBe('www.officeholidays.com/…ndia')
    expect(maskUrl('not a url')).toBe('saved calendar')
  })
})

describe('fetchCalendar', () => {
  it('follows a public redirect and returns parsed events', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === 'https://feed.example.org/start.ics') {
        return new Response(null, { status: 302, headers: { location: 'https://feed.example.org/final.ics' } })
      }
      return new Response(
        ics(
          'BEGIN:VEVENT',
          'UID:e1',
          'DTSTART:20261218T100000Z',
          'SUMMARY:Lecture',
          'END:VEVENT',
        ),
        { status: 200, headers: { 'content-type': 'text/calendar' } },
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    const feed = await fetchCalendar('https://feed.example.org/start.ics')
    expect(feed.connected).toBe(true)
    expect(feed.events).toHaveLength(1)
    expect(feed.masked.startsWith('feed.example.org')).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('refuses a redirect to a private address', async () => {
    const fetchMock = vi.fn(
      async () => new Response(null, { status: 302, headers: { location: 'https://127.0.0.1/secret.ics' } }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchCalendar('https://feed.example.org/start.ics')).rejects.toThrow(BAD_LINK)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('returns the bad-link message for a non-calendar page, an error status and a network failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => respondText('<html>Not a calendar</html>')))
    await expect(fetchCalendar('https://example.org/page')).rejects.toThrow(BAD_LINK)

    vi.stubGlobal('fetch', vi.fn(async () => respondText('gone', 500)))
    await expect(fetchCalendar('https://example.org/page')).rejects.toThrow(BAD_LINK)

    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))))
    await expect(fetchCalendar('https://example.org/page')).rejects.toThrow(BAD_LINK)
  })

  it('rejects a declared size over the limit', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('BEGIN:VCALENDAR', { status: 200, headers: { 'content-length': '5000000' } })),
    )
    await expect(fetchCalendar('https://example.org/big.ics')).rejects.toThrow(/too large/i)
  })
})

function respondText(body: string, status = 200): Response {
  return new Response(body, { status, headers: { 'content-type': 'text/html' } })
}
