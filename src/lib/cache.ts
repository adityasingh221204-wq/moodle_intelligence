/* Made By Aditya Singh */
/* IndexedDB snapshot cache: the offline vault for dead zones. */

import type { MoodleSnapshot } from '../shared/types'

const DB_NAME = 'sip-intel'
const STORE = 'snaps'
const KEY = 'latest'

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null)
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE)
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
  const db = await open()
  if (!db) return null
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(KEY)
    req.onsuccess = () => resolve((req.result as CachedSnapshot | undefined) ?? null)
    req.onerror = () => resolve(null)
  })
}

export async function writeCache(snapshot: MoodleSnapshot): Promise<void> {
  const db = await open()
  if (!db) return
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put({ snapshot, savedAt: new Date().toISOString() } satisfies CachedSnapshot, KEY)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}

export async function clearCache(): Promise<void> {
  const db = await open()
  if (!db) return
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(KEY)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}
