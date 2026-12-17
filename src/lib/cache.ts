/* Made By Aditya Singh */
/* IndexedDB snapshot cache: the offline vault for dead zones. The same small
   database also keeps offline PDF files (store "files"). */

import type { MoodleSnapshot } from '../shared/types'

export const DB_NAME = 'sip-intel'
export const STORE = 'snaps'
export const FILES_STORE = 'files'
const KEY = 'latest'
const DB_VERSION = 2

export function openAppDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null)
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
      if (!db.objectStoreNames.contains(FILES_STORE)) db.createObjectStore(FILES_STORE, { keyPath: 'id' })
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

export async function clearCache(): Promise<void> {
  const db = await openAppDb()
  if (!db) return
  return new Promise((resolve) => {
    const tx = db.transaction([STORE, FILES_STORE], 'readwrite')
    tx.objectStore(STORE).delete(KEY)
    // Keep offline PDFs: they are generated from the timetable, not private Moodle data.
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}
