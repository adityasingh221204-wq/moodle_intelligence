/* Made By Aditya Singh */
/* Client for the Worker API. Every call carries the encrypted session cookie. */

import type { CourseAttendance, MoodleSnapshot, SessionState } from '../shared/types'
import { friendlyApiMessage } from './errors'

export interface SyncResponse extends MoodleSnapshot {
  vault?: 'secret' | 'fallback'
  refreshed?: boolean
}

/** One event from a subscribed iCal feed, as the Worker parsed it. */
export interface CalendarEventDto {
  id: string
  title: string
  start: string
  end: string | null
  allDay: boolean
  location: string | null
  description: string | null
  recurring: boolean
}

export interface CalendarFeedResponse {
  connected: boolean
  events: CalendarEventDto[]
  masked?: string
  name?: string | null
  fetchedAt?: string
  cached?: boolean
  error?: string
}

export class ApiError extends Error {
  code: string
  status: number
  constructor(status: number, message: string, code = 'error') {
    super(message)
    this.status = status
    this.code = code
  }
}

async function request<T>(path: string, init?: RequestInit, timeoutMs = 45_000): Promise<T> {
  let response: Response
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    response = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
      signal: init?.signal ?? controller.signal,
    })
  } catch {
    clearTimeout(timer)
    throw new ApiError(0, friendlyApiMessage(0), 'network')
  }
  clearTimeout(timer)
  // A gateway error (for example a bare 502 page) has no JSON body. Read the
  // text and parse it safely, so the student never sees "Request failed (502)".
  const raw = await response.text().catch(() => '')
  let data: Record<string, unknown> | null = null
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown
      if (parsed && typeof parsed === 'object') data = parsed as Record<string, unknown>
    } catch {
      data = null
    }
  }
  if (!response.ok) {
    throw new ApiError(
      response.status,
      friendlyApiMessage(response.status, typeof data?.error === 'string' ? data.error : null),
      typeof data?.code === 'string' ? data.code : 'error',
    )
  }
  if (!data) {
    throw new ApiError(response.status, 'The server sent an unexpected answer. Try again in a minute.', 'bad-response')
  }
  return data as T
}

export const api = {
  session: () => request<SessionState & { vault: 'secret' | 'fallback' }>('/api/session'),

  login: (username: string, password: string) =>
    request<{
      ok: true
      authenticated: true
      username: string
      fullName: string | null
      sesskey: string
      vault: 'secret' | 'fallback'
    }>('/api/login', { method: 'POST', body: JSON.stringify({ username, password }) }),

  logout: () => request<{ ok: true }>('/api/logout', { method: 'POST' }),

  sync: () => request<SyncResponse>('/api/sync', { method: 'GET' }),

  /** Last good Moodle attendance saved on the server for this user. */
  attendance: () =>
    request<{ attendance: CourseAttendance[]; fetchedAt: string | null; saved: boolean }>('/api/attendance'),

  pushKey: () => request<{ key: string | null; enabled: boolean; hint?: string }>('/api/push/key'),

  calendar: () => request<CalendarFeedResponse>('/api/calendar'),

  saveCalendar: (url: string) =>
    request<CalendarFeedResponse>('/api/calendar', { method: 'POST', body: JSON.stringify({ url }) }),

  removeCalendar: () => request<{ ok: true; connected: false }>('/api/calendar/remove', { method: 'POST' }),
}
