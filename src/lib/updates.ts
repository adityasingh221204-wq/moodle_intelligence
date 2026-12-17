/* Made By Aditya Singh */
/* Keeps the open page in step with the deployed build.

   The phone app and the website load the same live site. A new deploy changes
   /version.json. When that value is not the one inside this bundle, the page is
   old, so it clears the offline shell and reloads itself. No new APK is needed
   for a change made only to the website. */

declare const __BUILD_ID__: string

const MARKER = 'sit:update-reload'
const EVERY = 5 * 60_000

async function clearShell(): Promise<void> {
  if (typeof caches === 'undefined') return
  try {
    const keys = await caches.keys()
    await Promise.all(keys.map((key) => caches.delete(key)))
  } catch {
    /* Cache API blocked: the reload still fetches the new files. */
  }
}

export function installUpdateCheck(): () => void {
  if (!import.meta.env.PROD || typeof window === 'undefined') return () => {}
  let checking = false
  let stopped = false

  async function check() {
    if (checking || stopped || document.visibilityState === 'hidden') return
    checking = true
    try {
      const response = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
      if (!response.ok) return
      const data = (await response.json()) as { build?: unknown }
      if (typeof data.build !== 'string' || data.build === __BUILD_ID__) {
        sessionStorage.removeItem(MARKER)
        return
      }
      // If the student is typing in a field, wait for the next check instead
      // of throwing the half-filled form away.
      const active = document.activeElement as HTMLElement | null
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable)
      ) {
        return
      }
      // Reload once per pair of builds, so a stuck cache cannot loop.
      const mark = `${__BUILD_ID__}>${data.build}`
      if (sessionStorage.getItem(MARKER) === mark) return
      sessionStorage.setItem(MARKER, mark)
      const registration = await navigator.serviceWorker?.getRegistration().catch(() => null)
      await registration?.update().catch(() => null)
      await clearShell()
      window.location.reload()
    } catch {
      /* Offline or a bad response: try again on the next tick. */
    } finally {
      checking = false
    }
  }

  const timer = window.setInterval(() => void check(), EVERY)
  const onWake = () => {
    if (document.visibilityState === 'visible') void check()
  }
  document.addEventListener('visibilitychange', onWake)
  window.addEventListener('focus', onWake)
  window.addEventListener('online', onWake)
  window.addEventListener('pageshow', onWake)
  void check()

  return () => {
    stopped = true
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onWake)
    window.removeEventListener('focus', onWake)
    window.removeEventListener('online', onWake)
    window.removeEventListener('pageshow', onWake)
  }
}
