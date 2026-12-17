/* Made By Aditya Singh */
/* Events you add yourself. They live in this browser only. Nothing is sent to
   a server, and nothing is invented: the list starts empty and holds only what
   you typed. */

export type LocalKind = 'personal' | 'class' | 'exam'

export interface LocalEvent {
  id: string
  title: string
  /** Local day, YYYY-MM-DD. */
  date: string
  /** HH:MM, or '' for an all-day event. */
  start: string
  /** HH:MM, or ''. */
  end: string
  location: string
  note: string
  kind: LocalKind
}

const KEY = 'sit.events.v1'
const MAX = 300
const DAY = /^\d{4}-\d{2}-\d{2}$/
const CLOCK = /^\d{2}:\d{2}$/

export function newLocalEventId(): string {
  return `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

/** The instant we store for an event. All-day events sit at local noon so the
    day never slides by time zone. */
export function localEventInstant(event: Pick<LocalEvent, 'date' | 'start'>): string {
  const time = CLOCK.test(event.start) ? `${event.start}:00` : '12:00:00'
  return new Date(`${event.date}T${time}`).toISOString()
}

function text(value: unknown, limit: number): string {
  return typeof value === 'string' ? value.trim().slice(0, limit) : ''
}

function clean(raw: unknown): LocalEvent | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const title = text(item.title, 120)
  const date = text(item.date, 10)
  if (!title || !DAY.test(date)) return null
  const start = text(item.start, 5)
  const end = text(item.end, 5)
  const kind: LocalKind =
    item.kind === 'class' || item.kind === 'exam' || item.kind === 'personal' ? item.kind : 'personal'
  return {
    id: text(item.id, 40) || newLocalEventId(),
    title,
    date,
    start: CLOCK.test(start) ? start : '',
    end: CLOCK.test(end) ? end : '',
    location: text(item.location, 120),
    note: text(item.note, 400),
    kind,
  }
}

export function loadLocalEvents(): LocalEvent[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.map(clean).filter((item): item is LocalEvent => item !== null).slice(0, MAX)
  } catch {
    return []
  }
}

export function saveLocalEvents(list: LocalEvent[]): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)))
  } catch {
    /* Full or blocked storage: keep the list in memory for this visit. */
  }
}

export function sortLocalEvents(list: LocalEvent[]): LocalEvent[] {
  return [...list].sort((a, b) => {
    const left = `${a.date} ${a.start || '00:00'}`
    const right = `${b.date} ${b.start || '00:00'}`
    return left.localeCompare(right)
  })
}

/** Keep one copy per id, so editing replaces and adding appends. */
export function upsertLocalEvent(list: LocalEvent[], event: LocalEvent): LocalEvent[] {
  const next = list.some((item) => item.id === event.id)
    ? list.map((item) => (item.id === event.id ? event : item))
    : [...list, event]
  return sortLocalEvents(next)
}

export function removeLocalEvent(list: LocalEvent[], id: string): LocalEvent[] {
  return list.filter((item) => item.id !== id)
}

export function localKindLabel(kind: LocalKind): string {
  if (kind === 'class') return 'Class'
  if (kind === 'exam') return 'Exam'
  return 'Mine'
}
