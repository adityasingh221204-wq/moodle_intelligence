/* Made By Aditya Singh */
/*
  Tests for the v2.3 SIT Zine release: rename, clock format toggle, settings
  sections, watermark header and brand icon files.
  Made By Aditya Singh
*/
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  APP_APK_LEGACY_PATH,
  APP_APK_PATH,
  APP_AUTHOR,
  APP_CREDIT,
  APP_NAME,
  APP_NAME_UPPER,
  APP_REPO_URL,
} from '../src/lib/brand'
import {
  CLOCK_FORMAT_KEY,
  formatClock,
  formatClockShort,
  formatTimeOfDay,
  formatTimeRange,
  loadClockFormat,
  saveClockFormat,
} from '../src/lib/clock'
import { SETTINGS_SECTIONS } from '../src/lib/settings'
import { classTimeLabel, classWhenText, type TimetableClass } from '../src/lib/timetable'
import { WHATS_NEW } from '../src/lib/version'

const root = join(__dirname, '..')

describe('SIT Zine rename', () => {
  it('uses the new name, author and links', () => {
    expect(APP_NAME).toBe('SIT Zine')
    expect(APP_NAME_UPPER).toBe('SIT ZINE')
    expect(APP_AUTHOR).toBe('Aditya Singh')
    expect(APP_CREDIT).toBe('Made By Aditya Singh')
    expect(APP_APK_PATH).toBe('/downloads/sit-zine.apk')
    expect(APP_APK_LEGACY_PATH).toBe('/downloads/sit-intelligence.apk')
    expect(APP_REPO_URL).toContain('github.com/adityasingh221204-wq/moodle_intelligence')
  })

  it('keeps the Android package id and the old APK route in config', () => {
    const gradle = readFileSync(join(root, 'android/app/build.gradle'), 'utf8')
    expect(gradle).toContain('applicationId "in.edu.sit.intelligence"')
    expect(gradle).toContain('versionCode 12')
    expect(gradle).toContain('versionName "2.7.1"')
    const strings = readFileSync(join(root, 'android/app/src/main/res/values/strings.xml'), 'utf8')
    expect(strings).toContain('<string name="app_name">SIT Zine</string>')
    expect(strings).toContain('<string name="package_name">in.edu.sit.intelligence</string>')
    const capacitor = readFileSync(join(root, 'capacitor.config.ts'), 'utf8')
    expect(capacitor).toContain("appId: 'in.edu.sit.intelligence'")
    expect(capacitor).toContain("appName: 'SIT Zine'")
  })

  it('shows the new name in the page title, manifest and service worker', () => {
    const html = readFileSync(join(root, 'index.html'), 'utf8')
    expect(html).toContain('<title>SIT Zine')
    expect(html).toContain('name="author" content="Aditya Singh"')
    expect(html).toContain('name="generator"')
    expect(html).not.toContain('SIT Intelligence — Ink zine')
    const manifest = JSON.parse(readFileSync(join(root, 'public/manifest.webmanifest'), 'utf8')) as {
      name: string
      short_name: string
      icons: Array<{ src: string; sizes: string }>
    }
    expect(manifest.name).toBe('SIT Zine')
    expect(manifest.short_name).toBe('SIT Zine')
    expect(manifest.icons.some((icon) => icon.src === '/icon-512.png' && icon.sizes === '512x512')).toBe(true)
    const sw = readFileSync(join(root, 'public/sw.js'), 'utf8')
    expect(sw).toContain("title: 'SIT Zine'")
  })

  it('ships the new icon source and every export size', () => {
    for (const file of [
      'public/icon.svg',
      'public/favicon.svg',
      'public/favicon.ico',
      'public/favicon-32.png',
      'public/favicon-512.png',
      'public/apple-touch-icon.png',
      'public/icon-192.png',
      'public/icon-512.png',
      'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png',
      'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png',
      'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png',
    ]) {
      expect(existsSync(join(root, file)), file).toBe(true)
    }
    const svg = readFileSync(join(root, 'public/icon.svg'), 'utf8')
    expect(svg).toContain('#0a0a0a')
    expect(svg).toContain('#f2efe8')
    expect(svg).toContain('#e03131')
    expect(svg).toContain('<svg')
  })

  it('lists the rename in the changelog and what is new', () => {
    expect(WHATS_NEW.length).toBeGreaterThanOrEqual(4)
    expect(WHATS_NEW.join(' ')).toContain('SIT Zine')
    expect(WHATS_NEW.some((line) => /12 hour/i.test(line))).toBe(true)
    expect(WHATS_NEW.some((line) => /Made By Aditya Singh/i.test(line))).toBe(true)
    expect(WHATS_NEW.some((line) => /Moodle attendance/i.test(line))).toBe(true)
  })
})

describe('clock format toggle', () => {
  it('defaults to 24 hour and saves the 12 hour choice', () => {
    const store = new Map<string, string>()
    const fake = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    }
    ;(globalThis as unknown as { localStorage: typeof fake }).localStorage = fake
    expect(loadClockFormat()).toBe('24')
    saveClockFormat('12')
    expect(store.get(CLOCK_FORMAT_KEY)).toBe('12')
    expect(loadClockFormat()).toBe('12')
    saveClockFormat('24')
    expect(loadClockFormat()).toBe('24')
  })

  it('prints am/pm in 12 hour and keeps HH:MM:SS in 24 hour', () => {
    const morning = new Date(2026, 11, 16, 8, 4, 7)
    const evening = new Date(2026, 11, 16, 13, 5, 9)
    expect(formatClock(morning)).toBe('08:04:07')
    expect(formatClock(morning, '12')).toBe('08:04:07 am')
    expect(formatClock(evening, '12')).toBe('01:05:09 pm')
    expect(formatClock(new Date(2026, 0, 1, 0, 0, 0), '12')).toBe('12:00:00 am')
    expect(formatClockShort(new Date(2026, 0, 1, 12, 30), '12')).toBe('12:30 pm')
    expect(formatTimeOfDay('09:00', '12')).toBe('09:00 am')
    expect(formatTimeOfDay('00:05', '12')).toBe('12:05 am')
    expect(formatTimeOfDay('21:45', '24')).toBe('21:45')
    expect(formatTimeRange('09:00', '10:00', '12')).toBe('09:00 am – 10:00 am')
  })

  it('shows am/pm on class times only when 12 hour is chosen', () => {
    const cls: TimetableClass = {
      id: 'c1',
      day: 0,
      start: '09:00',
      end: '10:00',
      period: '',
      subject: 'Data Structures',
      teacher: '',
      room: '',
      batch: 'A1',
      source: 'sheet',
    }
    expect(classWhenText(cls)).toBe('09:00 – 10:00')
    expect(classWhenText(cls, '12')).toBe('09:00 am – 10:00 am')
    expect(classTimeLabel(cls, '12')).toBe('09:00 am – 10:00 am')
  })
})

describe('MORE settings sections', () => {
  it('lists the six Settings panel groups in order with their rows', () => {
    expect(SETTINGS_SECTIONS.map((section) => section.title)).toEqual([
      'Moodle hub',
      'Timetable',
      'Appearance',
      'Alert settings',
      'Notices and files',
      'App and data',
    ])
    expect(SETTINGS_SECTIONS.map((section) => section.index)).toEqual(['01', '02', '03', '04', '05', '06'])
    const rows = SETTINGS_SECTIONS.flatMap((section) => section.rows)
    for (const expected of ['Upload new Excel', 'Batch', 'Semester sheet', 'Allow notifications', 'Allow exact reminders', 'Clock format', 'Privacy blur', 'Download APK', 'Course files']) {
      expect(rows).toContain(expected)
    }
  })

  it('renders three More cards, the Settings panel and the credit', () => {
    const more = readFileSync(join(root, 'src/sections/mobile/YouSettings.tsx'), 'utf8')
    expect(more).toContain('Edit profile')
    expect(more).toContain('Settings')
    expect(more).toContain('About')
    expect(more).toContain('Settings2')
    expect(more).toContain('Allow exact reminders')
    expect(more).toContain('Clock format')
    expect(more).toContain('Download APK')
    expect(more).toContain('APP_CREDIT')
    expect(more).toContain('onClockFormat')
    expect(more).toContain('Moodle hub')
    expect(more).toContain('Notices and files')
    expect(more).not.toContain('OfflineFiles')
    const access = readFileSync(join(root, 'src/components/AccessBar.tsx'), 'utf8')
    expect(access).toContain("label: 'More'")
    expect(access).not.toContain("label: 'You'")
  })
})

describe('Made By Aditya Singh watermark', () => {
  it('sits at the top of the main source files', () => {
    const files = [
      'src/App.tsx',
      'src/main.tsx',
      'src/pages/Landing.tsx',
      'src/pages/Dashboard.tsx',
      'src/sections/mobile/MobileDeck.tsx',
      'src/sections/mobile/YouSettings.tsx',
      'src/sections/dashboard/ToolsView.tsx',
      'src/components/AboutCard.tsx',
      'src/components/LiveClock.tsx',
      'src/components/TodayCard.tsx',
      'src/lib/clock.ts',
      'src/lib/version.ts',
      'src/lib/brand.ts',
      'src/lib/settings.ts',
      'public/sw.js',
      'index.html',
      'scripts/make-android-assets.mjs',
      'scripts/brand-icon.mjs',
      'android/app/src/main/java/in/edu/sit/intelligence/MainActivity.java',
    ]
    for (const file of files) {
      const head = readFileSync(join(root, file), 'utf8').slice(0, 260)
      expect(head, file).toContain('Made By Aditya Singh')
    }
  })

  it('is a subtle credit in the footers and About', () => {
    const landing = readFileSync(join(root, 'src/pages/Landing.tsx'), 'utf8')
    expect(landing).toContain('APP_CREDIT')
    const tools = readFileSync(join(root, 'src/sections/dashboard/ToolsView.tsx'), 'utf8')
    expect(tools).toContain('APP_CREDIT')
    const about = readFileSync(join(root, 'src/components/AboutCard.tsx'), 'utf8')
    expect(about).toContain('APP_CREDIT')
  })
})
