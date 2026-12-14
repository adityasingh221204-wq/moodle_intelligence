/* Service worker registration and the in-app / OS notification bridge. */

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  } catch {
    return null
  }
}

export function notificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission
}

export async function askNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported'
  if (Notification.permission !== 'default') return Notification.permission
  try {
    return await Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

/** Show one alert through the service worker, so it survives a tab switch. */
export async function showAlert(title: string, body: string, url: string, tag: string): Promise<boolean> {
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
