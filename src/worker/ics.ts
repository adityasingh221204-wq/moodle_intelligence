/* Made By Aditya Singh */
/*
  A small, dependency-free iCalendar (RFC 5545) reader.

  It reads what a student calendar actually contains: SUMMARY, DTSTART,
  DTEND (with or without VALUE/TZID), LOCATION, DESCRIPTION and RRULE.
  Repeating events are expanded by date inside a window, so the phone shows
  real instances rather than one stale first occurrence.

  Read-only by design: nothing here can write back to Google, Outlook or Apple.
*/

export interface IcsEvent {
  id: string
  title: string
  /** ISO timestamp of the first instance. */
  start: string
  end: string | null
  allDay: boolean
  location: string | null
  description: string | null
  recurring: boolean
}

interface DateValue {
  /** UTC milliseconds. */
  time: number
  allDay: boolean
}

const DAY = 86_400_000

function unfold(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n[ \t]/g, '')
    .split('\n')
}

function unescapeText(value: string): string {
  return value
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim()
}

interface Property {
  name: string
  params: Record<string, string>
  value: string
}

function parseProperty(line: string): Property | null {
  const colon = line.indexOf(':')
  if (colon <= 0) return null
  const head = line.slice(0, colon)
  const value = line.slice(colon + 1)
  const [rawName, ...rawParams] = head.split(';')
  const params: Record<string, string> = {}
  for (const part of rawParams) {
    const eq = part.indexOf('=')
    if (eq <= 0) continue
    params[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1).replace(/^"|"$/g, '')
  }
  return { name: rawName.toUpperCase(), params, value }
}

/** The wall-clock offset of a time zone at one instant, in milliseconds. */
function zoneOffset(instant: number, timeZone: string): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(new Date(instant))
    const pick = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0)
    const asUtc = Date.UTC(pick('year'), pick('month') - 1, pick('day'), pick('hour') % 24, pick('minute'), pick('second'))
    return asUtc - instant
  } catch {
    return 0
  }
}

function wallTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string | null,
): number {
  const naive = Date.UTC(year, month - 1, day, hour, minute, second)
  if (!timeZone) return naive
  // Two passes settle the offset even across a daylight-saving change.
  let guess = naive
  for (let pass = 0; pass < 2; pass += 1) {
    guess = naive - zoneOffset(guess, timeZone)
  }
  return guess
}

function parseDateValue(property: Property): DateValue | null {
  const raw = property.value.trim()
  const dateOnly = property.params.VALUE === 'DATE' || /^\d{8}$/.test(raw)
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(raw)
  if (!match) return null
  const [, y, m, d, hh, mm, ss, utc] = match
  if (dateOnly) {
    // Noon UTC keeps the printed date stable in every time zone: an all-day
    // event must not slide to the day before in America or after in Asia.
    return { time: Date.UTC(Number(y), Number(m) - 1, Number(d), 12), allDay: true }
  }
  const timeZone = utc ? null : (property.params.TZID ?? null)
  const time = wallTimeToUtc(
    Number(y),
    Number(m),
    Number(d),
    Number(hh ?? 0),
    Number(mm ?? 0),
    Number(ss ?? 0),
    timeZone,
  )
  return { time, allDay: false }
}

interface Rule {
  freq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | null
  interval: number
  count: number | null
  until: number | null
  byDay: number[]
}

const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

function parseRule(value: string): Rule {
  const rule: Rule = { freq: null, interval: 1, count: null, until: null, byDay: [] }
  for (const chunk of value.split(';')) {
    const [rawKey, rawValue] = chunk.split('=')
    if (!rawKey || rawValue === undefined) continue
    const key = rawKey.toUpperCase()
    if (key === 'FREQ') {
      const freq = rawValue.toUpperCase()
      if (freq === 'DAILY' || freq === 'WEEKLY' || freq === 'MONTHLY' || freq === 'YEARLY') rule.freq = freq
    } else if (key === 'INTERVAL') {
      const n = Number(rawValue)
      if (Number.isFinite(n) && n > 0) rule.interval = Math.min(Math.floor(n), 52)
    } else if (key === 'COUNT') {
      const n = Number(rawValue)
      if (Number.isFinite(n) && n > 0) rule.count = Math.min(Math.floor(n), 1000)
    } else if (key === 'UNTIL') {
      const parsed = parseDateValue({ name: 'UNTIL', params: {}, value: rawValue })
      if (parsed) rule.until = parsed.time
    } else if (key === 'BYDAY') {
      for (const token of rawValue.split(',')) {
        const index = WEEKDAYS.indexOf(token.trim().slice(-2).toUpperCase())
        if (index >= 0 && !rule.byDay.includes(index)) rule.byDay.push(index)
      }
    }
  }
  return rule
}

/** Add calendar units in UTC wall time, so an evening event stays in the evening. */
function addUnits(base: Date, rule: Rule, step: number): Date {
  const date = new Date(base.getTime())
  if (rule.freq === 'DAILY') date.setUTCDate(date.getUTCDate() + rule.interval * step)
  else if (rule.freq === 'WEEKLY') date.setUTCDate(date.getUTCDate() + 7 * rule.interval * step)
  else if (rule.freq === 'MONTHLY') date.setUTCMonth(date.getUTCMonth() + rule.interval * step)
  else if (rule.freq === 'YEARLY') date.setUTCFullYear(date.getUTCFullYear() + rule.interval * step)
  return date
}

function expand(start: number, rule: Rule, windowStart: number, windowEnd: number): number[] {
  const limit = rule.count ?? 730
  const first = new Date(start)
  const out: number[] = []

  if (rule.freq === 'WEEKLY' && rule.byDay.length > 0) {
    // Walk week by week and place one instance per listed weekday.
    const weekStart = new Date(start)
    weekStart.setUTCDate(weekStart.getUTCDate() - weekStart.getUTCDay())
    let produced = 0
    for (let week = 0; week < 120 && produced < limit; week += 1) {
      const anchor = addUnits(weekStart, rule, week)
      if (anchor.getTime() > windowEnd) break
      for (const day of rule.byDay) {
        const instance = new Date(anchor)
        instance.setUTCDate(instance.getUTCDate() + day)
        instance.setUTCHours(first.getUTCHours(), first.getUTCMinutes(), first.getUTCSeconds(), 0)
        const time = instance.getTime()
        if (time < start) continue
        if (rule.until !== null && time > rule.until) break
        produced += 1
        if (time >= windowStart && time <= windowEnd) out.push(time)
        if (produced >= limit || out.length >= 600) return out
      }
    }
    return out
  }

  for (let step = 0; step < limit; step += 1) {
    const time = addUnits(first, rule, step).getTime()
    if (time > windowEnd) break
    if (rule.until !== null && time > rule.until) break
    if (time >= start && time >= windowStart) out.push(time)
    if (out.length >= 600) break
  }
  return out
}

/** Read a calendar. Only dated VEVENTs inside the window are returned. */
export function parseIcs(
  text: string,
  options: { from?: Date; to?: Date; max?: number } = {},
): { events: IcsEvent[]; name: string | null } {
  const windowStart = (options.from ?? new Date(Date.now() - 30 * DAY)).getTime()
  const windowEnd = (options.to ?? new Date(Date.now() + 365 * DAY)).getTime()
  const max = options.max ?? 400

  const lines = unfold(text)
  const events: IcsEvent[] = []
  let calendarName: string | null = null
  let block: Property[] | null = null

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      block = []
      continue
    }
    if (line === 'END:VEVENT') {
      if (block) {
        const properties = block
        const pick = (name: string) => properties.find((property) => property.name === name) ?? null
        const summary = pick('SUMMARY')
        const startProperty = pick('DTSTART')
        const endProperty = pick('DTEND')
        const uid = pick('UID')?.value ?? summary?.value ?? 'event'
        const ruleProperty = pick('RRULE')

        if (startProperty) {
          const startValue = parseDateValue(startProperty)
          if (startValue) {
            const endValue = endProperty ? parseDateValue(endProperty) : null
            const duration =
              endValue && !startValue.allDay && endValue.time > startValue.time
                ? endValue.time - startValue.time
                : startValue.allDay
                  ? DAY
                  : 30 * 60_000
            const rule = ruleProperty ? parseRule(ruleProperty.value) : null
            // EXDATE lists single instances the calendar cancelled.
            const excluded = new Set<number>()
            for (const exdate of properties.filter((property) => property.name === 'EXDATE')) {
              for (const value of exdate.value.split(',')) {
                const parsedEx = parseDateValue({ name: 'EXDATE', params: exdate.params, value: value.trim() })
                if (parsedEx) excluded.add(parsedEx.time)
              }
            }
            const instances = (
              rule && rule.freq ? expand(startValue.time, rule, windowStart, windowEnd) : [startValue.time]
            ).filter((time) => !excluded.has(time))

            for (const time of instances) {
              if (time < windowStart || time > windowEnd) continue
              events.push({
                id: `${uid}@${new Date(time).toISOString()}`,
                title: unescapeText(summary?.value ?? 'Untitled event'),
                start: new Date(time).toISOString(),
                end: startValue.allDay ? null : new Date(time + duration).toISOString(),
                allDay: startValue.allDay,
                location: pick('LOCATION') ? unescapeText(pick('LOCATION')!.value) || null : null,
                description: pick('DESCRIPTION') ? unescapeText(pick('DESCRIPTION')!.value).slice(0, 500) || null : null,
                recurring: Boolean(rule?.freq),
              })
            }
          }
        }
      }
      block = null
      continue
    }
    if (block) {
      const property = parseProperty(line)
      if (property) block.push(property)
      continue
    }
    if (line.startsWith('X-WR-CALNAME:') && !calendarName) {
      calendarName = unescapeText(line.slice('X-WR-CALNAME:'.length))
    }
  }

  events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
  return { events: events.slice(0, max), name: calendarName }
}
