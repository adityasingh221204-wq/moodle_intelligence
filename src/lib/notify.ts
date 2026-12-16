/* Service worker registration and the alert bridge.

   Two places can show an alert:
     - Browser: Notification API through the service worker (kept as before).
     - Android app: Capacitor Local Notifications. The service worker path does
       not show notifications inside the Android shell, so the app posts
       through the native bridge and schedules upcoming deadline reminders with
       the phone OS, so they arrive even when the app is closed.

   Permission rules live in notificationPlan.ts (tested). */

import { Capacitor, registerPlugin } from '@capacitor/core'
import type { Assignment } from '../shared/types'
import type { TimetableClass } from './timetable'
import { mapNativePermission, notificationId, permissionRequestAction, planClassAlerts, planDeadlineAlerts } from './notificationPlan'
import type { AppPermission } from './notificationPlan'

export type { AppPermission } from './notificationPlan'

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
 * thinks it is a plain browser. Unregister old workers and reload once so the
 * bridge is injected on the next load.
 */
async function clearServiceWorker(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  try {
    const registrations = await navigator.serviceWorker.getRegistrations()
    const hadController = Boolean(navigator.serviceWorker.controller)
    await Promise.all(registrations.map((registration) => registration.unregister()))
    if (hadController) {
      let reloaded = false
      try {
        reloaded = sessionStorage.getItem('sip:sw-cleared') === '1'
        sessionStorage.setItem('sip:sw-cleared', '1')
      } catch {
        /* ignore */
      }
      if (!reloaded) window.location.reload()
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
}

async function localBridge(): Promise<LocalNotificationsBridge> {
  const mod = await import('@capacitor/local-notifications')
  return mod.LocalNotifications as unknown as LocalNotificationsBridge
}

const SettingsPlugin = registerPlugin<{ open(): Promise<void> }>('NotificationSettings')

const ASKED_KEY = 'sip:notifications-asked-v1'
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

/** Sync read. On the phone this is the last value from check/ask. */
export function notificationPermission(): AppPermission {
  if (isNativeApp()) return nativePermission ?? 'default'
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission
}

/** Read the real state. On the phone this asks the native bridge. */
export async function checkNotificationPermission(): Promise<AppPermission> {
  if (isNativeApp()) {
    try {
      nativePermission = mapNativePermission(await (await localBridge()).checkPermissions())
    } catch {
      nativePermission = 'default'
    }
    return nativePermission
  }
  return notificationPermission()
}

/**
 * Ask for permission. Never asks twice in one session, and on the phone never
 * re-asks after a clear no (the system would ignore it anyway): the UI sends
 * the student to the phone settings instead.
 */
export async function askNotificationPermission(): Promise<AppPermission> {
  if (isNativeApp()) {
    const current = await checkNotificationPermission()
    const action = permissionRequestAction({ native: true, current, askedInSession: askedInSession() })
    if (action !== 'request') return current
    markAskedInSession()
    try {
      nativePermission = mapNativePermission(await (await localBridge()).requestPermissions())
    } catch {
      nativePermission = current
    }
    return nativePermission
  }
  if (typeof Notification === 'undefined') return 'unsupported'
  const current: AppPermission = Notification.permission
  const action = permissionRequestAction({ native: false, current, askedInSession: askedInSession() })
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
  try {
    await SettingsPlugin.open()
    return true
  } catch {
    return false
  }
}

/** Show one alert. Phone: native local notification. Browser: service worker. */
export async function showAlert(title: string, body: string, url: string, tag: string): Promise<boolean> {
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

/**
 * Hand the weekly class reminders to the phone OS: one reminder 15 minutes
 * before each class of the chosen batch, repeated every week. Old class
 * reminders are replaced whenever the timetable or batch changes. Nothing is
 * scheduled in the browser or without permission.
 */
export async function syncClassAlerts(classes: TimetableClass[], batch: string): Promise<number> {
  if (!isNativeApp()) return 0
  if ((await checkNotificationPermission()) !== 'granted') return 0
  try {
    const local = await localBridge()
    const pending = await local.getPending().catch(() => ({ notifications: [] }))
    const planned = pending.notifications.filter((item) => item.extra?.kind === 'class-plan')
    if (planned.length > 0) {
      await local.cancel({ notifications: planned.map((item) => ({ id: item.id })) }).catch(() => undefined)
    }
    const plan = planClassAlerts(classes, batch)
    if (plan.length === 0) return 0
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
    return plan.length
  } catch {
    return 0
  }
}
