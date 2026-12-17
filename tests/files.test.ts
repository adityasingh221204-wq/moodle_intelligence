/* Made By Aditya Singh */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { findFolderLinks, findPluginfileInHtml, parseResources } from '../src/worker/moodle'
import { allowedFileUrl, contentDisposition, fileCacheKey, loadFileCache, safeDownloadName, saveFileCache, __clearMemoryFileCache } from '../src/worker/fileStore'
import { groupFilesByCourse, sortFileGroup, formatBytes } from '../src/lib/fileList'
import { detectNewCourses } from '../src/lib/courseWatch'
import {
  __resetFileMemory,
  downloadAndSaveFile,
  fileActionId,
  kindFromMimeOrName,
  listSavedFiles,
  readSavedBlob,
  removeAllSavedFiles,
  removeSavedFile,
  safeFileName,
  saveSavedFile,
  storageBytes,
} from '../src/lib/moodleFiles'
import { encryptJson, vaultKey } from '../src/worker/crypto'
import app from '../src/worker/index'
import type { Resource, SyllabusBlock } from '../src/shared/types'

const root = join(__dirname, '..')
const BASE = 'https://lms.sitpune.edu.in'
const courseHtml = readFileSync(join(root, 'tests/fixtures/course-files.html'), 'utf8')
const folderHtml = readFileSync(join(root, 'tests/fixtures/folder.html'), 'utf8')

afterEach(() => {
  vi.unstubAllGlobals()
  __resetFileMemory()
  __clearMemoryFileCache()
})

describe('course file link parsing', () => {
  it('reads real files with section, type and size; skips external links, pages and folder links', () => {
    const list = parseResources(courseHtml, '12', 'Data Structures', BASE)
    expect(list.map((item) => item.name)).toEqual([
      'Unit 1 notes',
      'Evaluation plan.pdf',
      'Syllabus DOCX',
      'Slides PPTX',
      'Question paper 2024',
      'Moodle file',
    ])
    expect(list[0]).toMatchObject({
      courseId: '12',
      courseName: 'Data Structures',
      section: 'Unit 1',
      kind: 'FILE',
      needsResolve: true,
      size: 2516582,
    })
    expect(list[1]).toMatchObject({ kind: 'PDF', section: 'Unit 1', needsResolve: true })
    expect(list[2]).toMatchObject({ kind: 'DOCX', size: 120 * 1024 })
    expect(list[3]).toMatchObject({ kind: 'PPTX' })
    expect(list[4]).toMatchObject({ section: 'Unit 2', kind: 'FILE' })
    // Generic "Download" link text gets a clean fallback name.
    expect(list[5]).toMatchObject({ name: 'Moodle file', kind: 'FILE' })
    expect(list.some((item) => item.name.includes('Reference site'))).toBe(false)
    expect(list.some((item) => item.name.includes('HTML reading page'))).toBe(false)
    expect(list.some((item) => item.name.includes('External notes'))).toBe(false)
    expect(list.some((item) => item.name.includes('Lab manuals'))).toBe(false)
  })

  it('reads folder pages and finds folder links on a course page', () => {
    const folders = findFolderLinks(courseHtml, BASE)
    expect(folders).toEqual([{ url: `${BASE}/mod/folder/view.php?id=410`, name: 'Lab manuals' }])
    const files = parseResources(folderHtml, '12', 'Data Structures', BASE, 'Lab manuals')
    expect(files.map((item) => item.name)).toEqual(['Lab manual 1.pdf', 'Lab manual 2.pdf'])
    expect(files[0]).toMatchObject({ section: 'Lab manuals', kind: 'PDF', size: 1153434 })
  })

  it('resolves a mod/resource view page to its pluginfile link', () => {
    const html = '<a href="/pluginfile.php/9/mod_resource/content/1/notes.pdf">Download</a>'
    expect(findPluginfileInHtml(html, BASE)).toBe(`${BASE}/pluginfile.php/9/mod_resource/content/1/notes.pdf`)
    expect(findPluginfileInHtml('<p>No file here</p>', BASE)).toBeNull()
  })
})

describe('file list grouping', () => {
  const resources: Resource[] = [
    { id: 'a', courseId: '12', courseName: 'Data Structures', name: 'B.pdf', kind: 'PDF', url: `${BASE}/pluginfile.php/1/b.pdf`, section: 'Unit 2' },
    { id: 'b', courseId: '12', courseName: 'Data Structures', name: 'A.pdf', kind: 'PDF', url: `${BASE}/pluginfile.php/1/a.pdf`, section: 'Unit 1' },
    { id: 'c', courseId: '13', courseName: 'Database Systems', name: 'C.pptx', kind: 'PPTX', url: `${BASE}/pluginfile.php/1/c.pptx`, section: null },
  ]

  it('groups by course then section, keeping Moodle course order', () => {
    const groups = groupFilesByCourse(resources, [
      { courseId: '12', courseName: 'Data Structures' },
      { courseId: '13', courseName: 'Database Systems' },
      { courseId: '14', courseName: 'Maths III' },
    ])
    expect(groups.map((group) => group.courseName)).toEqual(['Data Structures', 'Database Systems', 'Maths III'])
    expect(groups[0].sections.map((section) => section.section)).toEqual(['Unit 2', 'Unit 1'])
    expect(groups[1].sections[0].section).toBe('Course files')
    expect(groups[2].files).toEqual([])
  })

  it('sorts files by name and filters to one course', () => {
    const sorted = sortFileGroup(groupFilesByCourse(resources, [], '12')[0])
    expect(sorted.sections.find((section) => section.section === 'Unit 1')?.files[0].name).toBe('A.pdf')
    expect(groupFilesByCourse(resources, [], '13')).toHaveLength(1)
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.0 MB')
  })
})

describe('course list refresh', () => {
  it('flags new Moodle courses when Sem 6 appears, but not on first sync', () => {
    const sem5: SyllabusBlock[] = [{ courseId: '12', courseName: 'Data Structures', weeklyClasses: null }]
    const sem6: SyllabusBlock[] = [
      { courseId: '12', courseName: 'Data Structures', weeklyClasses: null },
      { courseId: '21', courseName: 'Machine Learning', weeklyClasses: null },
    ]
    expect(detectNewCourses([], sem5)).toEqual([])
    expect(detectNewCourses(sem5, sem6)).toEqual(['Machine Learning'])
    expect(detectNewCourses(sem5, sem5)).toEqual([])
  })
})

describe('server file route and cache', () => {
  it('allows only Moodle file URLs on the same origin', () => {
    expect(allowedFileUrl(BASE, `${BASE}/pluginfile.php/1/mod_resource/content/1/a.pdf`)).toBe(`${BASE}/pluginfile.php/1/mod_resource/content/1/a.pdf`)
    expect(allowedFileUrl(BASE, `${BASE}/mod/resource/view.php?id=4`)).toBe(`${BASE}/mod/resource/view.php?id=4`)
    expect(allowedFileUrl(BASE, 'https://evil.example/pluginfile.php/1/a.pdf')).toBeNull()
    expect(allowedFileUrl(BASE, `${BASE}/course/view.php?id=12`)).toBeNull()
    expect(allowedFileUrl(BASE, 'javascript:alert(1)')).toBeNull()
    expect(allowedFileUrl(BASE, `${BASE}/pluginfile.php/1/mod_page/content/1/page.html`)).toBeNull()
  })

  it('sanitises download names and builds a safe Content-Disposition', () => {
    expect(safeDownloadName('../notes?.pdf', 'fallback.pdf')).toBe('.._notes_.pdf')
    expect(contentDisposition('Unit 1 notes.pdf')).toContain('attachment; filename="Unit 1 notes.pdf"')
    expect(contentDisposition('नोट्स.pdf')).toContain("filename*=UTF-8''")
  })

  it('caches bytes in memory and falls back when the database is missing', async () => {
    const key = await fileCacheKey(`${BASE}/pluginfile.php/1/a.pdf`)
    const file = { bytes: new Uint8Array([1, 2, 3]), contentType: 'application/pdf', filename: 'a.pdf', size: 3 }
    await saveFileCache('22CS101', key, file, undefined)
    const hit = await loadFileCache('22CS101', key, undefined)
    expect(hit?.bytes).toEqual(new Uint8Array([1, 2, 3]))
    expect(hit?.filename).toBe('a.pdf')
    expect(await loadFileCache('other', key, undefined)).toBeNull()
  })

  it('rejects unauthenticated download requests with 401', async () => {
    const response = await app.request(`http://localhost/api/files/fetch?url=${encodeURIComponent(`${BASE}/pluginfile.php/1/a.pdf`)}`)
    expect(response.status).toBe(401)
    expect((await response.json()) as { code: string }).toMatchObject({ code: 'unauthenticated' })
  })

  it('downloads with the vault session, rejects bad URLs, and serves the second open from cache', async () => {
    const { key } = await vaultKey({})
    const cookie = await encryptJson(key, {
      credentials: {
        baseUrl: BASE,
        username: '22CS101',
        password: 'secret',
        fullName: 'Aarav Sharma',
        cookies: { MoodleSession: 'abc123456789' },
        sesskey: 'sesskey42',
        savedAt: '2026-12-17T00:00:00.000Z',
      },
      calendar: null,
    })
    const headers = { cookie: `sip_vault=${cookie}` }
    const bad = await app.request(`http://localhost/api/files/fetch?url=${encodeURIComponent('https://evil.example/pluginfile.php/1/a.pdf')}`, { headers })
    expect(bad.status).toBe(400)

    const fetchMock = vi.fn(async () => new Response(new Uint8Array([37, 80, 68, 70]), {
      status: 200,
      headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="notes.pdf"' },
    }))
    vi.stubGlobal('fetch', fetchMock)
    const url = `http://localhost/api/files/fetch?url=${encodeURIComponent(`${BASE}/pluginfile.php/1/mod_resource/content/1/notes.pdf`)}&name=${encodeURIComponent('Notes.pdf')}`
    const first = await app.request(url, { headers })
    expect(first.status).toBe(200)
    expect(first.headers.get('content-type')).toBe('application/pdf')
    expect(first.headers.get('content-disposition')).toContain('Notes.pdf')
    expect(new Uint8Array(await first.arrayBuffer())).toEqual(new Uint8Array([37, 80, 68, 70]))
    const second = await app.request(url, { headers })
    expect(second.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('offline file store', () => {
  const resource: Resource = {
    id: `${BASE}/pluginfile.php/1/mod_resource/content/1/notes.pdf`,
    courseId: '12',
    courseName: 'Data Structures',
    name: 'Unit 1 notes.pdf',
    kind: 'PDF',
    url: `${BASE}/pluginfile.php/1/mod_resource/content/1/notes.pdf`,
    section: 'Unit 1',
  }

  it('saves, lists, reads and removes a file in the fallback store', async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'application/pdf' })
    const meta = await saveSavedFile(resource, blob)
    expect(meta).toMatchObject({ name: 'Unit 1 notes.pdf', kind: 'PDF', size: 4, courseName: 'Data Structures', section: 'Unit 1' })
    expect(meta.id).toBe(fileActionId(resource))
    const list = await listSavedFiles()
    expect(list.map((item) => item.id)).toContain(meta.id)
    expect(storageBytes(list)).toBeGreaterThanOrEqual(4)
    const read = await readSavedBlob(meta)
    expect(read?.size).toBe(4)
    await removeSavedFile(meta)
    expect((await listSavedFiles()).some((item) => item.id === meta.id)).toBe(false)
  })

  it('downloads through /api/files/fetch and saves the bytes locally', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array([9, 8, 7]), {
      status: 200,
      headers: { 'content-type': 'application/pdf' },
    })))
    const { meta, contentType } = await downloadAndSaveFile(resource)
    expect(contentType).toBe('application/pdf')
    expect(meta.size).toBe(3)
    expect((await readSavedBlob(meta))?.size).toBe(3)
    await removeAllSavedFiles()
    expect(await listSavedFiles()).toEqual([])
  })

  it('shows a calm error when the server refuses a file', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'This file is no longer on Moodle.' }), { status: 404, headers: { 'content-type': 'application/json' } })))
    await expect(downloadAndSaveFile(resource)).rejects.toThrow('This file is no longer on Moodle.')
  })

  it('sanitises names and guesses types from MIME or extension', () => {
    expect(safeFileName('Unit 1: notes?.pdf')).toBe('Unit 1_ notes_.pdf')
    expect(kindFromMimeOrName('application/pdf', 'file')).toBe('PDF')
    expect(kindFromMimeOrName('application/vnd.openxmlformats-officedocument.presentationml.presentation', 'slides')).toBe('PPTX')
    expect(kindFromMimeOrName('application/octet-stream', 'paper.docx')).toBe('DOCX')
  })
})
