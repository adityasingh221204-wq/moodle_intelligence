/* Made By Aditya Singh */
/* Service worker registration and the alert bridge.

   Two places can show an alert:
     - Browser: Notification API through the service worker (kept as before).
     - Android app: the native alert bridge (window.AndroidAlerts, added by
       MainActivity with addJavascriptInterface) schedules weekly class
       reminders with AlarmManager and posts notifications with the phone OS.
       It works even when the Capacitor bridge is missing because an old
       service worker served the page. Capacitor LocalNotifications stays as
       the fallback.

   Permission rules live in notificationPlan.ts (tested). */

import { Capacitor, registerPlugin } from '@capacitor/core'
import type { Assignment } from '../shared/types'
import type { TimetableClass } from './timetable'
import {
  classReminderJson,
  mapNativePermission,
  notificationId,
  permissionRequestAction,
  planClassAlerts,
  planDeadlineAlerts,
} from './notificationPlan'
import type { AppPermission } from './notificationPlan'

export type { AppPermission } from './notificationPlan'

export type ExactAlarmState = 'granted' | 'denied' | 'unknown'

export interface ClassReminderStatus {
  count: number
  batch: string
  at: string
}

interface NativeAlertsBridge {
  isAvailable(): boolean
  isRequestPending?(): boolean
  getPermission(): string
  requestPermission(): string
  getExactAlarm?(): string
  openSettings(): void
  openExactAlarmSettings?(): void
  scheduleClassReminders(json: string): number
  showAlert?(json: string): boolean
}

declare global {
  interface Window {
    AndroidAlerts?: NativeAlertsBridge
  }
}

/** The native bridge added by MainActivity. Present on every page load. */
function nativeAlerts(): NativeAlertsBridge | null {
  if (typeof window === 'undefined') return null
  const bridge = window.AndroidAlerts
  if (!bridge) return null
  try {
    return bridge.isAvailable() ? bridge : null
  } catch {
    return null
  }
}

/**
 * Android WebView (the app shell). Capacitor sets "; wv" in the user agent.
 * Checked before the bridge so the app still knows it is native while an old
 * service worker is being removed.
 */
export function isAndroidWebView(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return /Android/i.test(ua) && (/; wv\)/i.test(ua) || /\bwv\b/i.test(ua))
}

/**
 * The Android shell must not run a service worker. The service worker serves
 * the page itself, so Capacitor never injects its native bridge and the app
 * thinks it is a plain browser. Unregister old workers, drop their shell
 * cache and reload (up to twice) so no worker can keep serving the page.
 */
async function clearServiceWorker(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  try {
    const registrations = await navigator.serviceWorker.getRegistrations()
    const hadController = Boolean(navigator.serviceWorker.controller)
    await Promise.all(registrations.map((registration) => registration.unregister()))
    if (typeof caches !== 'undefined') {
      try {
        const keys = await caches.keys()
        await Promise.all(keys.map((key) => caches.delete(key)))
      } catch {
        /* ignore */
      }
    }
    if (hadController || registrations.length > 0) {
      let attempts = 0
      try {
        attempts = Number(sessionStorage.getItem('sip:sw-cleared') || '0')
      } catch {
        attempts = 0
      }
      if (attempts < 2) {
        try {
          sessionStorage.setItem('sip:sw-cleared', String(attempts + 1))
        } catch {
          /* ignore */
        }
        const url = new URL(window.location.href)
        url.searchParams.set('sw', String(Date.now()))
        window.location.replace(url.toString())
      }
    }
  } catch {
    /* ignore */
  }
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (isNativeApp() || isAndroidWebView()) {
    await clearServiceWorker()
    return null
  }
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  } catch {
    return null
  }
}

export function isNativeApp(): boolean {
  if (nativeAlerts()) return true
  try {
    if (Capacitor.isNativePlatform()) return true
  } catch {
    /* fall through to the WebView check */
  }
  return isAndroidWebView()
}

/** Sync permission state before the async check runs, so the UI never flashes "unsupported". */
export function initialPermission(): AppPermission {
  if (isNativeApp()) return 'default'
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission
}

interface LocalNotificationsBridge {
  checkPermissions(): Promise<{ display?: string }>
  requestPermissions(): Promise<{ display?: string }>
  schedule(options: { notifications: Record<string, unknown>[] }): Promise<unknown>
  getPending(): Promise<{ notifications: { id: number; extra?: { kind?: string } | null }[] }>
  cancel(options: { notifications: { id: number }[] }): Promise<void>
  checkExactNotificationSetting?(): Promise<{ exact_alarm?: string }>
  changeExactNotificationSetting?(): Promise<{ exact_alarm?: string }>
}

async function localBridge(): Promise<LocalNotificationsBridge> {
  const mod = await import('@capacitor/local-notifications')
  return mod.LocalNotifications as unknown as LocalNotificationsBridge
}

const SettingsPlugin = registerPlugin<{ open(): Promise<void> }>('NotificationSettings')

const ASKED_KEY = 'sip:notifications-asked-v1'
const STATUS_KEY = 'sip:class-reminders-v1'
let nativePermission: AppPermission | null = null

function askedInSession(): boolean {
  try {
    return sessionStorage.getItem(ASKED_KEY) === '1'
  } catch {
    return false
  }
}

function markAskedInSession(): void {
  try {
    sessionStorage.setItem(ASKED_KEY, '1')
  } catch {
    /* ignore */
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

/** Sync read. On the phone this is the last value from check/ask. */
export function notificationPermission(): AppPermission {
  const native = nativeAlerts()
  if (native) {
    try {
      nativePermission = mapNativePermission(native.getPermission())
    } catch {
      nativePermission = nativePermission ?? 'default'
    }
    return nativePermission
  }
  if (isNativeApp()) return nativePermission ?? 'default'
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission
}

/** Read the real state. On the phone this asks the native bridge. */
export async function checkNotificationPermission(): Promise<AppPermission> {
  const native = nativeAlerts()
  if (native) {
    try {
      nativePermission = mapNativePermission(native.getPermission())
    } catch {
      nativePermission = nativePermission ?? 'default'
    }
    return nativePermission
  }
  if (isNativeApp()) {
    try {
      nativePermission = mapNativePermission(await (await localBridge()).checkPermissions())
    } catch {
      nativePermission = nativePermission ?? 'default'
    }
    return nativePermission
  }
  return notificationPermission()
}

/** Exact alarm access (Android 12+): without it a reminder may arrive late. */
export async function checkExactAlarm(): Promise<ExactAlarmState> {
  const native = nativeAlerts()
  if (native && typeof native.getExactAlarm === 'function') {
    try {
      return native.getExactAlarm() === 'granted' ? 'granted' : 'denied'
    } catch {
      return 'unknown'
    }
  }
  if (isNativeApp()) {
    try {
      const plugin = await localBridge()
      if (typeof plugin.checkExactNotificationSetting === 'function') {
        const result = await plugin.checkExactNotificationSetting()
        return result?.exact_alarm === 'granted' ? 'granted' : 'denied'
      }
    } catch {
      /* plugin missing: unknown */
    }
  }
  return 'unknown'
}

/** Open the phone's "Alarms & reminders" switch for this app (Android 12+). */
export async function openExactAlarmSettings(): Promise<boolean> {
  const native = nativeAlerts()
  if (native && typeof native.openExactAlarmSettings === 'function') {
    try {
      native.openExactAlarmSettings()
      return true
    } catch {
      return false
    }
  }
  if (!isNativeApp()) return false
  try {
    const plugin = await localBridge()
    if (typeof plugin.changeExactNotificationSetting === 'function') {
      await plugin.changeExactNotificationSetting()
      return true
    }
  } catch {
    /* fall through */
  }
  return false
}

/**
 * Ask for permission.
 *  - manual (a tap on "Allow notifications") always asks when the state is
 *    still prompt; it never turns into a silent no-op.
 *  - the automatic first-launch prompt asks once per session.
 *  - on the phone a clear no shows the settings button instead.
 */
export async function askNotificationPermission(options: { manual?: boolean } = {}): Promise<AppPermission> {
  const manual = Boolean(options.manual)
  const native = nativeAlerts()
  if (native) {
    let current = await checkNotificationPermission()
    const action = permissionRequestAction({ native: true, current, askedInSession: askedInSession(), manual })
    if (action !== 'request') return current
    try {
      const answer = native.requestPermission()
      if (answer !== 'requested') {
        nativePermission = mapNativePermission(answer)
        return nativePermission
      }
      markAskedInSession()
      // Wait for the system dialog to finish. The bridge clears its pending
      // flag in onRequestPermissionsResult; the state then reads the result.
      const deadline = Date.now() + 60_000
      while (Date.now() < deadline) {
        await delay(300)
        const state = await checkNotificationPermission()
        if (state === 'granted' || state === 'denied') return state
        let pending = true
        try {
          pending = typeof native.isRequestPending === 'function' ? native.isRequestPending() : false
        } catch {
          pending = false
        }
        if (!pending) return state
      }
      return await checkNotificationPermission()
    } catch {
      return current
    }
  }
  if (typeof Notification === 'undefined' && !isNativeApp()) return 'unsupported'
  if (isNativeApp()) {
    let current = await checkNotificationPermission()
    const action = permissionRequestAction({ native: true, current, askedInSession: askedInSession(), manual })
    if (action !== 'request') return current
    try {
      const next = mapNativePermission(await (await localBridge()).requestPermissions())
      if (next !== 'default' || manual) markAskedInSession()
      nativePermission = next
      return next
    } catch {
      // The Capacitor bridge may be missing for this load. Keep the button alive.
      return current
    }
  }
  const current: AppPermission = Notification.permission
  const action = permissionRequestAction({ native: false, current, askedInSession: askedInSession(), manual })
  if (action !== 'request') return current
  markAskedInSession()
  try {
    return await Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

/** Open this app's notification settings page in the phone settings. */
export async function openNotificationSettings(): Promise<boolean> {
  if (!isNativeApp()) return false
  const native = nativeAlerts()
  if (native) {
    try {
      native.openSettings()
      return true
    } catch {
      return false
    }
  }
  try {
    await SettingsPlugin.open()
    return true
  } catch {
    return false
  }
}

/** Show one alert now. Phone: native notification. Browser: service worker. */
export async function showAlert(title: string, body: string, url: string, tag: string): Promise<boolean> {
  const native = nativeAlerts()
  if (isNativeApp() && native) {
    if ((await checkNotificationPermission()) !== 'granted') return false
    try {
      if (typeof native.showAlert !== 'function') return false
      return Boolean(native.showAlert(JSON.stringify({ id: notificationId(`alert:${tag}`), title, body, url })))
    } catch {
      return false
    }
  }
  if (isNativeApp()) {
    if ((await checkNotificationPermission()) !== 'granted') return false
    try {
      const local = await localBridge()
      await local.schedule({
        notifications: [
          {
            id: notificationId(`alert:${tag}`),
            title,
            body,
            schedule: { at: new Date(Date.now() + 250), allowWhileIdle: true },
            extra: { url, tag, kind: 'alert' },
          },
        ],
      })
      return true
    } catch {
      return false
    }
  }
  if (notificationPermission() !== 'granted') return false
  const registration = await navigator.serviceWorker?.ready.catch(() => null)
  if (registration) {
    await registration.showNotification(title, {
      body,
      tag,
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      data: { url },
      vibrate: [40, 30, 40],
    } as NotificationOptions)
    return true
  }
  new Notification(title, { body, tag, icon: '/favicon.svg' })
  return true
}

/**
 * Hand upcoming deadline reminders (24h, 6h and 1h before due) to the phone
 * OS, so they arrive even when the app is closed. Old planned reminders are
 * replaced on every sync. Doing nothing in the browser or without permission.
 */
export async function syncScheduledAlerts(assignments: Assignment[]): Promise<number> {
  if (!isNativeApp()) return 0
  if (nativeAlerts()) return 0 // class reminders + immediate alerts go through the native bridge
  if ((await checkNotificationPermission()) !== 'granted') return 0
  try {
    const local = await localBridge()
    const pending = await local.getPending().catch(() => ({ notifications: [] }))
    const planned = pending.notifications.filter((item) => item.extra?.kind === 'deadline-plan')
    if (planned.length > 0) {
      await local.cancel({ notifications: planned.map((item) => ({ id: item.id })) }).catch(() => undefined)
    }
    const plan = planDeadlineAlerts(assignments)
    if (plan.length === 0) return 0
    await local.schedule({
      notifications: plan.map((item) => ({
        id: item.id,
        title: item.title,
        body: item.body,
        schedule: { at: new Date(item.at), allowWhileIdle: true },
        extra: { url: item.url, tag: item.tag, kind: 'deadline-plan' },
      })),
    })
    return plan.length
  } catch {
    return 0
  }
}

function rememberClassReminders(count: number, batch: string): void {
  try {
    const record: ClassReminderStatus = { count, batch, at: new Date().toISOString() }
    localStorage.setItem(STATUS_KEY, JSON.stringify(record))
  } catch {
    /* private mode: no saved status */
  }
}

/** Last reminder sync on this device, so the You screen can say what is booked. */
export function loadClassReminderStatus(): ClassReminderStatus | null {
  try {
    const raw = localStorage.getItem(STATUS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ClassReminderStatus> | null
    if (!parsed || typeof parsed.count !== 'number' || typeof parsed.batch !== 'string' || typeof parsed.at !== 'string') {
      return null
    }
    return { count: parsed.count, batch: parsed.batch, at: parsed.at }
  } catch {
    return null
  }
}

/**
 * Hand the weekly class reminders to the phone OS: one reminder 15 minutes
 * before each class of the chosen batch, repeated every week. Old class
 * reminders are replaced whenever the timetable or batch changes (an empty
 * plan clears them). Nothing is scheduled in the browser or without permission.
 */
export async function syncClassAlerts(classes: TimetableClass[], batch: string): Promise<number> {
  if (!isNativeApp()) return 0
  if ((await checkNotificationPermission()) !== 'granted') return 0
  const native = nativeAlerts()
  if (native) {
    try {
      const json = classReminderJson(classes, batch)
      const count = Number(native.scheduleClassReminders(json)) || 0
      rememberClassReminders(count, batch)
      return count
    } catch {
      return 0
    }
  }
  try {
    const local = await localBridge()
    const pending = await local.getPending().catch(() => ({ notifications: [] }))
    const planned = pending.notifications.filter((item) => item.extra?.kind === 'class-plan')
    if (planned.length > 0) {
      await local.cancel({ notifications: planned.map((item) => ({ id: item.id })) }).catch(() => undefined)
    }
    const plan = planClassAlerts(classes, batch)
    if (plan.length === 0) {
      rememberClassReminders(0, batch)
      return 0
    }
    await local.schedule({
      notifications: plan.map((item) => ({
        id: item.id,
        title: item.title,
        body: item.body,
        schedule: {
          on: { weekday: item.weekday, hour: item.hour, minute: item.minute },
          allowWhileIdle: true,
        },
        extra: { url: '/m?tab=timetable', tag: item.tag, kind: 'class-plan' },
      })),
    })
    rememberClassReminders(plan.length, batch)
    return plan.length
  } catch {
    return 0
  }
}
