/* Made By Aditya Singh */
import { describe, expect, it } from 'vitest'

import { APP_VERSION, APP_VERSION_CODE, APP_VERSION_LABEL, CHANGELOG, V2_INGREDIENTS, versionPayload } from '../src/lib/version'

describe('version.json payload', () => {
  it('carries version, build, date and environment', () => {
    const date = new Date('2026-12-16T10:00:00.000Z')
    const payload = versionPayload('1797391935202', date, 'preview')
    expect(payload).toEqual({
      version: APP_VERSION,
      build: '1797391935202',
      date: '2026-12-16T10:00:00.000Z',
      environment: 'preview',
    })
    expect(Object.keys(JSON.parse(JSON.stringify(payload))).sort()).toEqual(['build', 'date', 'environment', 'version'])
  })

  it('defaults to production and a valid ISO date', () => {
    const payload = versionPayload('build-1')
    expect(payload.environment).toBe('production')
    expect(payload.version).toBe('2.7.1')
    expect(Number.isNaN(Date.parse(payload.date))).toBe(false)
  })

  it('matches the 2.7.1 app and Android version', () => {
    expect(APP_VERSION).toBe('2.7.1')
    expect(APP_VERSION_LABEL).toBe('v2.7.1')
    expect(APP_VERSION_CODE).toBe(12)
  })
})

describe('changelog (the path)', () => {
  it('lists v1.0 through v2.7.1 in order', () => {
    expect(CHANGELOG.map((item) => item.label)).toEqual(['v1.0', 'v1.1', 'v1.2', 'v2.0', 'v2.1', 'v2.2', 'v2.3', 'v2.4', 'v2.5', 'v2.6', 'v2.7', 'v2.7.1'])
    expect(CHANGELOG.map((item) => item.version)).toEqual(['1.0.0', '1.1.0', '1.2.0', '2.0.0', '2.1.0', '2.2.0', '2.3.0', '2.4.0', '2.5.0', '2.6.0', '2.7.0', '2.7.1'])
  })

  it('ends on the current app version and gives every stop one real line', () => {
    const last = CHANGELOG[CHANGELOG.length - 1]
    expect(last.version).toBe(APP_VERSION)
    for (const item of CHANGELOG) {
      expect(item.title.length).toBeGreaterThan(2)
      expect(item.line.length).toBeGreaterThan(20)
      expect(item.line.length).toBeLessThan(120)
    }
  })
})

describe('v2 ingredients', () => {
  it('is a numbered index with no empty entries', () => {
    expect(V2_INGREDIENTS.length).toBeGreaterThanOrEqual(6)
    expect(V2_INGREDIENTS.map((item) => item.index)).toEqual(V2_INGREDIENTS.map((_, i) => String(i + 1).padStart(2, '0')))
    for (const item of V2_INGREDIENTS) {
      expect(item.title.length).toBeGreaterThan(3)
      expect(item.line.length).toBeGreaterThan(15)
    }
  })

  it('names the timetable work from 1.2', () => {
    const titles = V2_INGREDIENTS.map((item) => item.title.toLowerCase())
    expect(titles.some((title) => title.includes('excel'))).toBe(true)
    expect(titles.some((title) => title.includes('batch'))).toBe(true)
    expect(titles.some((title) => title.includes('sheet'))).toBe(true)
  })
})
