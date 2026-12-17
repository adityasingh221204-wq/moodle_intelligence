/* Made By Aditya Singh */
/*
  The notification centre's records, stored in Postgres (table: alerts).

  Only this feature moved out of the browser: the drawer used to keep its rows
  in localStorage, so they died with the browser profile. Now the Worker writes
  them with parameterized INSERTs and reads them back with one SELECT, and the
  browser keeps a local mirror so the drawer still opens offline.

  Every value travels as a query parameter ($1, $2, …). No value is ever
  pasted into the SQL text.
*/
import type { NotificationItem } from '../lib/diff'
import { withAlertsClient } from './db'

export const ALERT_LIMIT = 120

const KINDS = new Set(['announcement', 'assignment', 'resource', 'attendance', 'grade'])

interface AlertRow {
  id: string
  kind: string
  title: string
  body: string
  url: string
  course_name: string
  happened_at: Date
  read: boolean
  seen_at: Date
}

function asItem(row: AlertRow): NotificationItem {
  return {
    id: row.id,
    kind: (KINDS.has(row.kind) ? row.kind : 'attendance') as NotificationItem['kind'],
    title: row.title,
    body: row.body,
    url: row.url,
    courseName: row.course_name,
    at: new Date(row.happened_at).toISOString(),
    read: row.read,
    seenAt: new Date(row.seen_at).toISOString(),
  }
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max).trim() : ''
}

function iso(value: string): string {
  const stamp = Date.parse(value)
  return Number.isNaN(stamp) ? new Date().toISOString() : new Date(stamp).toISOString()
}

/** Validate one incoming alert. Null when it has no id or no title. */
export function parseAlert(input: unknown): NotificationItem | null {
  if (!input || typeof input !== 'object') return null
  const raw = input as Record<string, unknown>
  const id = text(raw.id, 200)
  const title = text(raw.title, 300)
  if (!id || !title) return null
  const kind = text(raw.kind, 20)
  return {
    id,
    kind: (KINDS.has(kind) ? kind : 'attendance') as NotificationItem['kind'],
    title,
    body: text(raw.body, 1000),
    url: text(raw.url, 2000),
    courseName: text(raw.courseName, 200),
    at: iso(text(raw.at, 40)),
    read: raw.read === true,
    seenAt: iso(text(raw.seenAt, 40)),
  }
}

/** Validate a request body's items array. Bad entries are dropped, not stored. */
export function parseAlerts(input: unknown, limit = ALERT_LIMIT): NotificationItem[] {
  if (!Array.isArray(input)) return []
  const items: NotificationItem[] = []
  for (const entry of input.slice(0, limit)) {
    const item = parseAlert(entry)
    if (item) items.push(item)
  }
  return items
}

/** Newest first, at most `limit` rows. */
export async function loadAlerts(binding?: string, limit = ALERT_LIMIT): Promise<NotificationItem[]> {
  return withAlertsClient(binding, async (client) => {
    const result = await client.query<AlertRow>(
      `select id, kind, title, body, url, course_name, happened_at, "read", seen_at
         from alerts
        order by happened_at desc
        limit $1`,
      [limit],
    )
    return result.rows.map(asItem)
  })
}

/** Insert the alerts the diff engine just raised. A known id is left alone. */
export async function createAlerts(items: NotificationItem[], binding?: string): Promise<number> {
  if (items.length === 0) return 0
  return withAlertsClient(binding, async (client) => {
    let saved = 0
    try {
      await client.query('begin')
      for (const item of items) {
        const result = await client.query(
          `insert into alerts (id, kind, title, body, url, course_name, happened_at, "read", seen_at)
                values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           on conflict (id) do nothing`,
          [item.id, item.kind, item.title, item.body, item.url, item.courseName, item.at, item.read, item.seenAt],
        )
        saved += result.rowCount ?? 0
      }
      await client.query('commit')
      return saved
    } catch (error) {
      await client.query('rollback').catch(() => undefined)
      throw error
    }
  })
}

/** Mark one alert, or every unread alert, as read. */
export async function markAlertsRead(binding: string | undefined, ids: string[] | 'all'): Promise<number> {
  const filter = ids === 'all' ? null : ids.slice(0, ALERT_LIMIT)
  return withAlertsClient(binding, async (client) => {
    const result = await client.query(
      `update alerts
          set "read" = true
        where "read" = false
          and ($1::text[] is null or id = any($1::text[]))
        returning id`,
      [filter],
    )
    return result.rowCount ?? 0
  })
}
