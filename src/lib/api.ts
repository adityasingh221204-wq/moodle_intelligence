/* Client for the Worker API. Every call carries the encrypted session cookie. */

import type { MoodleSnapshot, SessionState } from '../shared/types'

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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  })
  const data = (await response.json().catch(() => null)) as Record<string, unknown> | null
  if (!response.ok) {
    throw new ApiError(
      response.status,
      typeof data?.error === 'string' ? data.error : `Request failed (${response.status}).`,
      typeof data?.code === 'string' ? data.code : 'error',
    )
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

  pushKey: () => request<{ key: string | null; enabled: boolean; hint?: string }>('/api/push/key'),

  calendar: () => request<CalendarFeedResponse>('/api/calendar'),

  saveCalendar: (url: string) =>
    request<CalendarFeedResponse>('/api/calendar', { method: 'POST', body: JSON.stringify({ url }) }),

  removeCalendar: () => request<{ ok: true; connected: false }>('/api/calendar/remove', { method: 'POST' }),
}
