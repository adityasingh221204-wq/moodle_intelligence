// Made By Aditya Singh
// The service worker behind Web Push alerts and the offline shell.
const CACHE = 'sip-shell-v3'
const SHELLS = ['/', '/app', '/m']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(['/manifest.webmanifest', '/favicon.svg', '/icon-192.png', ...SHELLS]))
      .catch(() => undefined),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))),
  )
  self.clients.claim()
})

/** The closest saved page for a path: /m or /app first, then the landing page. */
async function offlinePage(pathname) {
  const shell = pathname.startsWith('/m') ? '/m' : pathname.startsWith('/app') ? '/app' : '/'
  return (await caches.match(shell)) ?? (await caches.match('/'))
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return
  // The build stamp must always come from the network, never from the cache.
  if (url.pathname === '/version.json') return

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put(request, copy))
        }
        return response
      })
      .catch(async () => {
        const hit = await caches.match(request)
        if (hit) return hit
        if (request.mode === 'navigate') {
          const page = await offlinePage(url.pathname)
          if (page) return page
        }
        return Response.error()
      }),
  )
})

// Web Push payloads: { title, body, url, tag }
self.addEventListener('push', (event) => {
  let payload = { title: 'SIT Zine', body: 'Moodle has an update.', url: '/app', tag: 'moodle' }
  try {
    payload = { ...payload, ...(event.data ? event.data.json() : {}) }
  } catch {
    if (event.data) payload.body = event.data.text()
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      tag: payload.tag,
      data: { url: payload.url },
      vibrate: [40, 30, 40],
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = event.notification.data?.url ?? '/app'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => 'focus' in client)
      if (existing) {
        existing.navigate(target)
        return existing.focus()
      }
      return self.clients.openWindow(target)
    }),
  )
})
