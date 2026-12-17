/* Made By Aditya Singh */
/* Error page copy and routing. A pure function, so the routes can be tested
   without a browser. */

export interface ErrorInfo {
  code: string
  title: string
  body: string
}

export const ERROR_PAGES: Record<string, ErrorInfo> = {
  '403': {
    code: '403',
    title: 'This page is not open to you.',
    body: 'You do not have access to this screen. If a link brought you here, it may belong to another account.',
  },
  '404': {
    code: '404',
    title: 'This page is not on the timetable.',
    body: 'The address may have a typo, or the page has moved. Use the buttons below to get back to a screen that works.',
  },
  '500': {
    code: '500',
    title: 'Something broke on our side.',
    body: 'The page hit an unexpected error. Your data is safe. Reload the page to try again, or use the buttons below.',
  },
  '503': {
    code: '503',
    title: 'The service is taking a short break.',
    body: 'The server is busy or restarting for a moment. Wait a minute, then reload the page.',
  },
}

export const ERROR_CODES = ['403', '404', '500', '503'] as const

/**
 * Turn any failed request into a short line a student can read. Never shows
 * the raw "Request failed (502)." text: a bare gateway 502 means the sync
 * service (not the student) had a problem, and the saved data stays on screen.
 */
export function friendlyApiMessage(status: number, serverMessage?: string | null): string {
  const message = typeof serverMessage === 'string' ? serverMessage.trim() : ''
  if (message && !/^Request failed/i.test(message)) return message
  if (status === 0) return 'Could not reach the server. Check your connection and try again.'
  if (status === 502 || status === 504) {
    return 'Moodle or the sync service is not answering right now. Your saved data is still here. Try again in a minute.'
  }
  if (status === 503) return 'The service is busy for a moment. Your saved data is still here. Try again in a minute.'
  if (status >= 500) return 'The server hit a problem. Your saved data is still here. Try again in a minute.'
  if (status === 401) return 'Sign in to Moodle again.'
  if (status === 403) return 'The server refused this request. Try again.'
  if (status === 404) return 'That service is not available right now.'
  return `The server answered with an error (${status}). Try again.`
}

export function isMobilePath(path: string): boolean {
  return path === '/m' || path.startsWith('/m/')
}

/**
 * The error page for a path, or null for a real route.
 * `/404`, `/403`, `/500`, `/503` (and the same under `/m` or `/app`) show
 * that code. Any other unknown path shows 404. `/m/...` stays in the paper
 * phone theme.
 */
export function errorPageFor(path: string): { info: ErrorInfo; mobile: boolean } | null {
  if (path === '/' || path === '/app' || path === '/m') return null
  const code =
    ERROR_CODES.find((item) => path === `/${item}` || path === `/m/${item}` || path === `/app/${item}`) ?? '404'
  return { info: ERROR_PAGES[code], mobile: path.startsWith('/m') }
}
