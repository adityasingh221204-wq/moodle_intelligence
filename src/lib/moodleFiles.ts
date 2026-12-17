/* Made By Aditya Singh */
/*
  Real Moodle course files saved on the device for offline use.
  - Android shell: Capacitor Filesystem Directory.Data (app-private folder).
  - Browser: IndexedDB store "downloads" (blob kept locally).
  - Test / no IndexedDB: small in-memory fallback.
  Files are downloaded through the app's own /api/files/fetch route, because
  the WebView cannot call Moodle's pluginfile.php directly.
*/
import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { Browser } from '@capacitor/browser'

import type { Resource } from '../shared/types'
import { DOWNLOADS_STORE, openAppDb } from './cache'

export interface SavedFileMeta {
  id: string
  resourceId: string
  name: string
  courseId: string
  courseName: string
  section: string
  kind: string
  size: number
  mime: string
  savedAt: string
  storage: 'native' | 'idb' | 'memory'
  /** Relative path inside Directory.Data on the Android shell. */
  path?: string
  url: string
}

interface StoredFileRecord extends SavedFileMeta {
  blob?: Blob
}

const memory = new Map<string, StoredFileRecord>()
const ROOT_FOLDER = 'moodle-files'

export function __resetFileMemory(): void {
  memory.clear()
}

export function isNativeShell(): boolean {
  try {
    return Capacitor.isNativePlatform()
  } catch {
    return false
  }
}

export function fileActionId(resource: Pick<Resource, 'url'>): string {
  let hash = 5381
  for (let index = 0; index < resource.url.length; index += 1) {
    hash = ((hash << 5) + hash + resource.url.charCodeAt(index)) >>> 0
  }
  return `f${hash.toString(36)}`
}

export function safeFileName(name: string, fallback = 'moodle-file'): string {
  const cleaned = (name || fallback)
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
  return (cleaned || fallback).slice(0, 140)
}

export function extensionOf(name: string): string {
  const hit = /\.([a-z0-9]{2,5})$/i.exec(name.trim())
  return (hit?.[1] ?? '').toLowerCase()
}

export function kindFromMimeOrName(mime: string, name: string): string {
  const ext = extensionOf(name)
  if (ext) return ext === 'jpeg' ? 'JPG' : ext.toUpperCase().slice(0, 5)
  const type = mime.toLowerCase()
  if (type.includes('pdf')) return 'PDF'
  if (type.includes('presentation') || type.includes('powerpoint')) return 'PPTX'
  if (type.includes('spreadsheet') || type.includes('excel')) return 'XLSX'
  if (type.includes('word')) return 'DOCX'
  if (type.includes('zip')) return 'ZIP'
  if (type.startsWith('image/')) return type.split('/')[1]?.toUpperCase().slice(0, 5) || 'IMAGE'
  if (type.startsWith('video/')) return 'VIDEO'
  if (type.startsWith('audio/')) return 'AUDIO'
  if (type.startsWith('text/')) return 'TXT'
  return 'FILE'
}

export function mimeForName(name: string): string {
  const ext = extensionOf(name)
  const map: Record<string, string> = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    zip: 'application/zip',
    txt: 'text/plain',
    csv: 'text/csv',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    mp4: 'video/mp4',
    mp3: 'audio/mpeg',
  }
  return map[ext] ?? 'application/octet-stream'
}

export function isPdfFile(meta: Pick<SavedFileMeta, 'kind' | 'mime' | 'name'>): boolean {
  return /pdf/i.test(meta.kind) || meta.mime.includes('pdf') || extensionOf(meta.name) === 'pdf'
}

export function isViewableInBrowser(meta: Pick<SavedFileMeta, 'kind' | 'mime' | 'name'>): boolean {
  if (isPdfFile(meta)) return true
  const ext = extensionOf(meta.name)
  return ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'txt'].includes(ext) || meta.mime.startsWith('image/') || meta.mime.startsWith('text/')
}

export function storageBytes(files: SavedFileMeta[]): number {
  return files.reduce((sum, file) => sum + (Number.isFinite(file.size) ? file.size : 0), 0)
}

function toMeta(record: StoredFileRecord): SavedFileMeta {
  const { blob: _blob, ...meta } = record
  return meta
}

async function putRecord(record: StoredFileRecord): Promise<void> {
  const db = await openAppDb()
  if (!db) {
    memory.set(record.id, record)
    return
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction(DOWNLOADS_STORE, 'readwrite')
    tx.objectStore(DOWNLOADS_STORE).put(record)
    tx.oncomplete = () => resolve()
    tx.onerror = () => {
      memory.set(record.id, record)
      resolve()
    }
  })
}

async function getRecord(id: string): Promise<StoredFileRecord | null> {
  const db = await openAppDb()
  if (!db) return memory.get(id) ?? null
  return new Promise((resolve) => {
    const tx = db.transaction(DOWNLOADS_STORE, 'readonly')
    const req = tx.objectStore(DOWNLOADS_STORE).get(id)
    req.onsuccess = () => resolve((req.result as StoredFileRecord | undefined) ?? memory.get(id) ?? null)
    req.onerror = () => resolve(memory.get(id) ?? null)
  })
}

async function deleteRecord(id: string): Promise<void> {
  memory.delete(id)
  const db = await openAppDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    const tx = db.transaction(DOWNLOADS_STORE, 'readwrite')
    tx.objectStore(DOWNLOADS_STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}

export async function listSavedFiles(): Promise<SavedFileMeta[]> {
  let records: StoredFileRecord[] = [...memory.values()]
  const db = await openAppDb()
  if (db) {
    records = await new Promise<StoredFileRecord[]>((resolve) => {
      const tx = db.transaction(DOWNLOADS_STORE, 'readonly')
      const req = tx.objectStore(DOWNLOADS_STORE).getAll()
      req.onsuccess = () => resolve(((req.result as StoredFileRecord[] | undefined) ?? []).concat([...memory.values()]))
      req.onerror = () => resolve([...memory.values()])
    })
  }
  const seen = new Set<string>()
  return records
    .filter((record) => (seen.has(record.id) ? false : (seen.add(record.id), true)))
    .map(toMeta)
    .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt))
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}

function base64ToBlob(data: string, mime: string): Blob {
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return new Blob([bytes], { type: mime || 'application/octet-stream' })
}

export async function saveSavedFile(
  resource: Resource,
  blob: Blob,
  options: { mime?: string; kind?: string; name?: string; urls?: string[] } = {},
): Promise<SavedFileMeta> {
  const id = fileActionId(resource)
  const name = options.name || resource.name || 'Moodle file'
  const mime = options.mime || blob.type || mimeForName(name)
  const kind = options.kind || kindFromMimeOrName(mime, name)
  const base: SavedFileMeta = {
    id,
    resourceId: resource.id,
    name,
    courseId: resource.courseId,
    courseName: resource.courseName,
    section: resource.section?.trim() || 'Course files',
    kind,
    size: blob.size,
    mime,
    savedAt: new Date().toISOString(),
    storage: 'idb',
    url: resource.url,
  }

  if (isNativeShell()) {
    try {
      const bytes = new Uint8Array(await blob.arrayBuffer())
      const path = `${ROOT_FOLDER}/${id}/${safeFileName(name)}`
      await Filesystem.writeFile({
        path,
        data: bytesToBase64(bytes),
        directory: Directory.Data,
        recursive: true,
      })
      const meta: SavedFileMeta = { ...base, storage: 'native', path }
      await putRecord(meta)
      return meta
    } catch {
      // Fall through to IndexedDB if the native folder is unavailable.
    }
  }

  const meta: SavedFileMeta = { ...base, storage: 'idb' }
  await putRecord({ ...meta, blob })
  return meta
}

export async function readSavedBlob(meta: SavedFileMeta): Promise<Blob | null> {
  const record = await getRecord(meta.id)
  if (record?.blob) return record.blob
  if (meta.storage === 'native' && meta.path) {
    try {
      const result = await Filesystem.readFile({ path: meta.path, directory: Directory.Data })
      const data = typeof result.data === 'string' ? result.data : await (result.data as Blob).text()
      return base64ToBlob(data, meta.mime || mimeForName(meta.name))
    } catch {
      return null
    }
  }
  return null
}

export function getSavedMeta(saved: SavedFileMeta[], resource: Resource): SavedFileMeta | undefined {
  return saved.find((item) => item.id === fileActionId(resource))
}

export interface DownloadResult {
  meta: SavedFileMeta
  contentType: string
}

/** Fetch one file through the authenticated server route and save it locally. */
export async function downloadAndSaveFile(resource: Resource): Promise<DownloadResult> {
  const endpoint = `/api/files/fetch?url=${encodeURIComponent(resource.url)}&name=${encodeURIComponent(resource.name)}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 60_000)
  let response: Response
  try {
    response = await fetch(endpoint, { credentials: 'same-origin', signal: controller.signal })
  } catch {
    clearTimeout(timer)
    throw new Error('Could not reach the app server. Check your connection and try again.')
  }
  clearTimeout(timer)
  if (!response.ok) {
    let message = 'Moodle did not send this file. Try again in a moment.'
    try {
      const body = (await response.json()) as { error?: string }
      if (body?.error) message = body.error
    } catch {
      /* keep calm fallback */
    }
    const error = new Error(message) as Error & { status?: number }
    error.status = response.status
    throw error
  }
  const headerType = (response.headers.get('content-type') ?? '').split(';')[0].trim()
  const blob = await response.blob()
  const contentType = blob.type || headerType || mimeForName(resource.name)
  const typedBlob = blob.type ? blob : new Blob([blob], { type: contentType })
  const kind =
    resource.kind && !['FILE', 'RESOURCE'].includes(resource.kind.toUpperCase())
      ? resource.kind
      : kindFromMimeOrName(contentType, resource.name)
  const meta = await saveSavedFile(resource, typedBlob, { mime: contentType, kind })
  return { meta, contentType }
}

export type OpenResult = 'opened' | 'needs-app'

async function nativeFileUri(meta: SavedFileMeta): Promise<string | null> {
  if (!meta.path) return null
  try {
    const result = await Filesystem.getUri({ path: meta.path, directory: Directory.Data })
    return result.uri
  } catch {
    return null
  }
}

/** Open a saved file offline. PDFs try the system viewer; other formats go
    through the Android open-with / share sheet. */
export async function openSavedFile(meta: SavedFileMeta): Promise<OpenResult> {
  if (isNativeShell()) {
    const uri = await nativeFileUri(meta)
    if (uri && isViewableInBrowser(meta)) {
      try {
        await Browser.open({ url: uri })
        return 'opened'
      } catch {
        /* fall through to the open-with sheet */
      }
    }
    if (uri) {
      try {
        await Share.share({ title: meta.name, text: meta.name, url: uri, files: [uri], dialogTitle: 'Open with another app' })
      } catch {
        /* user closed the sheet or no app exists */
      }
    }
    return 'needs-app'
  }

  const blob = await readSavedBlob(meta)
  if (!blob) throw new Error('This saved file is missing. Download it again.')
  const objectUrl = URL.createObjectURL(blob)
  if (isViewableInBrowser(meta)) {
    const viewer = window.open(objectUrl, '_blank', 'noopener')
    if (!viewer) {
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.target = '_blank'
      anchor.rel = 'noopener'
      anchor.click()
    }
    setTimeout(() => URL.revokeObjectURL(objectUrl), 120_000)
    return 'opened'
  }
  const file = new File([blob], meta.name, { type: meta.mime || blob.type || 'application/octet-stream' })
  const nav = navigator as Navigator & { canShare?: (data: { files?: File[] }) => boolean }
  if (typeof navigator.share === 'function' && (typeof nav.canShare !== 'function' || nav.canShare({ files: [file] }))) {
    try {
      await navigator.share({ files: [file], title: meta.name })
      URL.revokeObjectURL(objectUrl)
      return 'needs-app'
    } catch {
      /* user cancelled; keep the saved file and let them tap Share */
    }
  }
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = meta.name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000)
  return 'needs-app'
}

export async function shareSavedFile(meta: SavedFileMeta): Promise<boolean> {
  if (isNativeShell()) {
    const uri = await nativeFileUri(meta)
    if (!uri) return false
    try {
      await Share.share({ title: meta.name, text: meta.name, url: uri, files: [uri], dialogTitle: 'Share file' })
      return true
    } catch {
      return false
    }
  }
  const blob = await readSavedBlob(meta)
  if (!blob) throw new Error('This saved file is missing. Download it again.')
  const file = new File([blob], meta.name, { type: meta.mime || blob.type || 'application/octet-stream' })
  const nav = navigator as Navigator & { canShare?: (data: { files?: File[] }) => boolean }
  if (typeof navigator.share === 'function' && (typeof nav.canShare !== 'function' || nav.canShare({ files: [file] }))) {
    try {
      await navigator.share({ files: [file], title: meta.name })
      return true
    } catch {
      /* fall back to download */
    }
  }
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = meta.name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000)
  return true
}

export async function removeSavedFile(meta: SavedFileMeta): Promise<void> {
  if (meta.storage === 'native' && meta.path) {
    await Filesystem.deleteFile({ path: meta.path, directory: Directory.Data }).catch(() => undefined)
  }
  await deleteRecord(meta.id)
}

export async function removeAllSavedFiles(): Promise<void> {
  const saved = await listSavedFiles()
  for (const meta of saved) await removeSavedFile(meta)
  if (isNativeShell()) {
    await Filesystem.rmdir({ path: ROOT_FOLDER, directory: Directory.Data, recursive: true }).catch(() => undefined)
  }
}
