/* Made By Aditya Singh */
/* IndexedDB cache: the offline vault for dead zones.
   Store "snaps" keeps the last Moodle snapshot. Store "downloads" keeps real
   Moodle course file bytes (or their metadata on the Android shell, where the
   file bytes live in Capacitor Filesystem). */

import type { MoodleSnapshot } from '../shared/types'

export const DB_NAME = 'sip-intel'
export const STORE = 'snaps'
export const DOWNLOADS_STORE = 'downloads'
const KEY = 'latest'
const DB_VERSION = 3

export function openAppDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null)
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
      if (!db.objectStoreNames.contains(DOWNLOADS_STORE)) db.createObjectStore(DOWNLOADS_STORE, { keyPath: 'id' })
      // v2 kept the old generated PDFs in "files". That feature is gone.
      if (db.objectStoreNames.contains('files')) db.deleteObjectStore('files')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => resolve(null)
  })
}

export interface CachedSnapshot {
  snapshot: MoodleSnapshot
  savedAt: string
}

export async function readCache(): Promise<CachedSnapshot | null> {
  const db = await openAppDb()
  if (!db) return null
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(KEY)
    req.onsuccess = () => resolve((req.result as CachedSnapshot | undefined) ?? null)
    req.onerror = () => resolve(null)
  })
}

export async function writeCache(snapshot: MoodleSnapshot): Promise<void> {
  const db = await openAppDb()
  if (!db) return
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put({ snapshot, savedAt: new Date().toISOString() } satisfies CachedSnapshot, KEY)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}

/** Remove the cached Moodle snapshot. Saved course files are managed from the
    Work > Files screen (and cleared on sign-out), so they stay across syncs. */
export async function clearCache(): Promise<void> {
  const db = await openAppDb()
  if (!db) return
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(KEY)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}
