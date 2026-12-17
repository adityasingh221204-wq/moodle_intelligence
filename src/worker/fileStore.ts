/* Made By Aditya Singh */
/*
  Validated server download route cache for real Moodle course files.
  - allowedFileUrl keeps the Worker from fetching any host or path the app did
    not intend (no open proxy / SSRF).
  - A small in-isolate memory cache (24 MB) answers repeated opens fast.
  - Postgres table file_cache keeps bytes between isolates and devices.
    If the database or migration is missing, files still download from Moodle.
*/
import { withAlertsClient } from './db'

export const MAX_FILE_BYTES = 30 * 1024 * 1024
const MEMORY_LIMIT = 24 * 1024 * 1024

export interface CachedFile {
  bytes: Uint8Array
  contentType: string
  filename: string
  size: number
  fetchedAt?: string | null
}

const memory = new Map<string, CachedFile>()
let memoryBytes = 0

export function __clearMemoryFileCache(): void {
  memory.clear()
  memoryBytes = 0
}

export function allowedFileUrl(baseUrl: string, raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null
  let base: URL
  let url: URL
  try {
    base = new URL(baseUrl)
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.origin !== base.origin) return null
  if (!/^https?:$/.test(url.protocol)) return null
  if (url.username || url.password) return null
  const path = url.pathname
  const allowed =
    /\/pluginfile\.php\//.test(path) ||
    /\/webservice\/pluginfile\.php\//.test(path) ||
    /\/mod\/resource\/view\.php$/.test(path) ||
    /\/mod\/page\/view\.php$/.test(path) ||
    /\/mod\/folder\/view\.php$/.test(path)
  if (!allowed) return null
  if (/\/mod_page\//.test(path) && /\.html?$/i.test(path)) return null
  return url.toString()
}

export async function fileCacheKey(url: string): Promise<string> {
  const data = new TextEncoder().encode(url)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

function memorySet(key: string, file: CachedFile): void {
  if (file.size > MEMORY_LIMIT) return
  const existing = memory.get(key)
  if (existing) memoryBytes -= existing.size
  memory.set(key, file)
  memoryBytes += file.size
  while (memoryBytes > MEMORY_LIMIT && memory.size > 0) {
    const oldest = memory.keys().next().value as string | undefined
    if (!oldest) break
    const dropped = memory.get(oldest)
    memory.delete(oldest)
    if (dropped) memoryBytes -= dropped.size
  }
}

export async function loadFileCache(username: string, key: string, binding?: string): Promise<CachedFile | null> {
  const memKey = `${username.trim().toLowerCase()}:${key}`
  const hit = memory.get(memKey)
  if (hit) return hit
  try {
    const row = await withAlertsClient(binding, async (client) => {
      const result = await client.query(
        `select filename, content_type, size, data, fetched_at from file_cache where username = $1 and cache_key = $2`,
        [username.trim().toLowerCase(), key],
      )
      return result.rows[0] as { filename?: string; content_type?: string; size?: number; data?: string; fetched_at?: string | Date } | undefined
    })
    if (!row || typeof row.data !== 'string') return null
    const bytes = fromBase64(row.data)
    const file: CachedFile = {
      bytes,
      contentType: row.content_type || 'application/octet-stream',
      filename: row.filename || 'moodle-file',
      size: row.size ?? bytes.length,
      fetchedAt: row.fetched_at instanceof Date ? row.fetched_at.toISOString() : row.fetched_at ?? null,
    }
    memorySet(memKey, file)
    return file
  } catch {
    return null
  }
}

export async function saveFileCache(
  username: string,
  key: string,
  file: CachedFile,
  binding?: string,
): Promise<void> {
  const memKey = `${username.trim().toLowerCase()}:${key}`
  memorySet(memKey, file)
  if (file.bytes.length > MAX_FILE_BYTES) return
  try {
    await withAlertsClient(binding, async (client) => {
      await client.query(
        `insert into file_cache (username, cache_key, filename, content_type, size, data, fetched_at)
              values ($1, $2, $3, $4, $5, $6, now())
         on conflict (username, cache_key) do update
              set filename = excluded.filename,
                  content_type = excluded.content_type,
                  size = excluded.size,
                  data = excluded.data,
                  fetched_at = now()`,
        [username.trim().toLowerCase(), key, file.filename, file.contentType, file.size, toBase64(file.bytes)],
      )
    })
  } catch {
    // No DB or migration missing: the memory cache and direct Moodle download still work.
  }
}

export function safeDownloadName(name: string | undefined, fallback: string): string {
  const chosen = (name ?? '').trim() || fallback || 'moodle-file'
  const clean = chosen.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim()
  return (clean || 'moodle-file').slice(0, 160)
}

export function contentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`
}
