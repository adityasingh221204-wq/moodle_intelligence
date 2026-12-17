/* Made By Aditya Singh */
import { describe, expect, it } from 'vitest'

import { ERROR_PAGES, errorPageFor, friendlyApiMessage, isMobilePath } from '../src/lib/errors'

describe('error pages', () => {
  it('returns null for the real routes', () => {
    expect(errorPageFor('/')).toBeNull()
    expect(errorPageFor('/app')).toBeNull()
    expect(errorPageFor('/m')).toBeNull()
  })

  it('shows the matching code for explicit error paths', () => {
    for (const code of ['403', '404', '500', '503']) {
      const page = errorPageFor(`/${code}`)
      expect(page?.info).toBe(ERROR_PAGES[code])
      expect(page?.mobile).toBe(false)
      expect(page?.info.code).toBe(code)
    }
  })

  it('keeps the phone theme under /m and the dashboard prefix under /app', () => {
    expect(errorPageFor('/m/404')).toMatchObject({ mobile: true, info: ERROR_PAGES['404'] })
    expect(errorPageFor('/m/500')).toMatchObject({ mobile: true, info: ERROR_PAGES['500'] })
    expect(errorPageFor('/app/500')).toMatchObject({ mobile: false, info: ERROR_PAGES['500'] })
  })

  it('treats any unknown path as a 404', () => {
    expect(errorPageFor('/nope')).toMatchObject({ mobile: false, info: ERROR_PAGES['404'] })
    expect(errorPageFor('/m/nope')).toMatchObject({ mobile: true, info: ERROR_PAGES['404'] })
    expect(errorPageFor('/app/courses/12')).toMatchObject({ mobile: false, info: ERROR_PAGES['404'] })
  })

  it('detects the phone path', () => {
    expect(isMobilePath('/m')).toBe(true)
    expect(isMobilePath('/m/404')).toBe(true)
    expect(isMobilePath('/app')).toBe(false)
    expect(isMobilePath('/mobile')).toBe(false)
  })

  it('every error page has a title and a body', () => {
    for (const info of Object.values(ERROR_PAGES)) {
      expect(info.code.length).toBe(3)
      expect(info.title.length).toBeGreaterThan(5)
      expect(info.body.length).toBeGreaterThan(20)
    }
  })
})

describe('friendly API errors', () => {
  it('never shows a raw "Request failed (502)." line', () => {
    for (const status of [500, 502, 503, 504]) {
      const message = friendlyApiMessage(status, null)
      expect(message).not.toMatch(/Request failed/i)
      expect(message).not.toContain('502')
      expect(message).toMatch(/try again|saved data|busy/i)
    }
    expect(friendlyApiMessage(502, 'Request failed (502).')).not.toMatch(/Request failed/i)
  })

  it('keeps a real server message and explains network and missing endpoints', () => {
    expect(friendlyApiMessage(401, 'Moodle rejected the username or password.')).toBe(
      'Moodle rejected the username or password.',
    )
    expect(friendlyApiMessage(0)).toMatch(/could not reach the server/i)
    expect(friendlyApiMessage(404)).toMatch(/not available/i)
    expect(friendlyApiMessage(418)).toContain('418')
  })
})
