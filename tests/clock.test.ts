/* Made By Aditya Singh */
import { describe, expect, it } from 'vitest'

import { classCountdown, formatClock, formatDateDMY } from '../src/lib/clock'
import type { TimetableClass } from '../src/lib/timetable'

const cls: TimetableClass = {
  id: 'c1',
  day: 1,
  start: '09:00',
  end: '10:00',
  period: '',
  subject: 'Data Structures',
  teacher: '',
  room: '',
  batch: '',
  source: 'sheet',
}

describe('live clock formats', () => {
  it('prints HH:MM:SS and DD-MM-YYYY with leading zeros', () => {
    const date = new Date(2026, 11, 16, 8, 4, 7)
    expect(formatClock(date)).toBe('08:04:07')
    expect(formatDateDMY(date)).toBe('16-12-2026')
    const early = new Date(2027, 0, 5, 23, 59, 1)
    expect(formatClock(early)).toBe('23:59:01')
    expect(formatDateDMY(early)).toBe('05-01-2027')
  })

  it('counts the minutes left in class and minutes until the next class', () => {
    expect(classCountdown(cls, new Date(2026, 11, 15, 8, 45, 0))).toBe('starts in 15 min')
    expect(classCountdown(cls, new Date(2026, 11, 15, 8, 45, 30))).toBe('starts in 15 min')
    expect(classCountdown(cls, new Date(2026, 11, 15, 9, 0, 0))).toBe('60 min left')
    expect(classCountdown(cls, new Date(2026, 11, 15, 9, 42, 10))).toBe('18 min left')
    expect(classCountdown(cls, new Date(2026, 11, 15, 10, 0, 0))).toBe('')
    expect(classCountdown({ ...cls, start: '' }, new Date())).toBe('')
  })
})
