/* Made By Aditya Singh */
/* Work > Files: real Moodle course files, grouped by course and section.
   Download one file or a whole course, open offline, share, see storage used
   and remove downloads. Phone (paper zine) and desktop (ink glass) shapes. */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  CloudDownload,
  Download,
  FileText,
  FolderOpen,
  HardDrive,
  RefreshCw,
  Share2,
  Trash2,
} from 'lucide-react'

import type { Assignment, Resource, SyllabusBlock } from '../shared/types'
import { cx } from '../lib/cx'
import { formatBytes, groupFilesByCourse, sortFileGroup } from '../lib/fileList'
import {
  downloadAndSaveFile,
  fileActionId,
  listSavedFiles,
  openSavedFile,
  removeAllSavedFiles,
  removeSavedFile,
  shareSavedFile,
  storageBytes,
  type SavedFileMeta,
} from '../lib/moodleFiles'

const STATUS_LABEL: Record<Assignment['status'], string> = {
  'not-submitted': 'Not submitted',
  draft: 'Draft',
  submitted: 'Submitted',
  graded: 'Graded',
  unknown: 'Status unknown',
}

export interface FilesViewProps {
  resources: Resource[]
  assignments: Assignment[]
  courses: SyllabusBlock[]
  lastSync: string | null
  syncNote?: string | null
  mobile?: boolean
  syncing?: boolean
  onSync?: () => void
  courseFilter?: string | null
  onClearCourseFilter?: () => void
}

export function FilesView({
  resources,
  assignments,
  courses,
  lastSync,
  syncNote,
  mobile = false,
  syncing = false,
  onSync,
  courseFilter,
  onClearCourseFilter,
}: FilesViewProps) {
  const [saved, setSaved] = useState<SavedFileMeta[]>([])
  const [busy, setBusy] = useState<Record<string, string>>({})
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshSaved = useCallback(async () => {
    try {
      setSaved(await listSavedFiles())
    } catch {
      setSaved([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshSaved()
  }, [refreshSaved])

  const savedMap = useMemo(() => new Map(saved.map((item) => [item.id, item])), [saved])
  const usage = useMemo(() => storageBytes(saved), [saved])

  const groups = useMemo(() => {
    const courseList = courses.length > 0 ? courses : []
    const raw = groupFilesByCourse(resources, courseList, courseFilter ?? null)
    const withResources = raw.length > 0 ? raw : courseFilter ? [] : []
    return withResources.map(sortFileGroup)
  }, [resources, courses, courseFilter])

  const filterName = courseFilter ? courses.find((course) => course.courseId === courseFilter)?.courseName ?? 'Selected course' : null

  function setFileBusy(id: string, state: string) {
    setBusy((current) => {
      const next = { ...current }
      if (state) next[id] = state
      else delete next[id]
      return next
    })
  }

  async function downloadOne(resource: Resource): Promise<SavedFileMeta | null> {
    const id = fileActionId(resource)
    setFileBusy(id, 'Saving…')
    try {
      const { meta } = await downloadAndSaveFile(resource)
      setSaved(await listSavedFiles())
      setError(null)
      return meta
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Could not download this file.'
      setError(`${resource.name}: ${message}`)
      return null
    } finally {
      setFileBusy(id, '')
    }
  }

  async function openResource(resource: Resource) {
    const id = fileActionId(resource)
    let meta = savedMap.get(id)
    if (!meta) meta = (await downloadOne(resource)) ?? undefined
    if (!meta) return
    setNote(null)
    setError(null)
    setFileBusy(id, 'Opening…')
    try {
      const result = await openSavedFile(meta)
      setNote(result === 'needs-app' ? `Saved. Open ${meta.name} with another app from the share sheet, or tap Share.` : null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not open this saved file.')
    } finally {
      setFileBusy(id, '')
    }
  }

  async function shareResource(resource: Resource) {
    const id = fileActionId(resource)
    let meta = savedMap.get(id)
    if (!meta) meta = (await downloadOne(resource)) ?? undefined
    if (!meta) return
    setNote(null)
    setError(null)
    setFileBusy(id, 'Preparing…')
    try {
      const shared = await shareSavedFile(meta)
      if (!shared) setNote('Saved. Use Open to pick another app for this file.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not share this file.')
    } finally {
      setFileBusy(id, '')
    }
  }

  async function removeOne(meta: SavedFileMeta) {
    setError(null)
    try {
      await removeSavedFile(meta)
      setNote(null)
      setSaved(await listSavedFiles())
    } catch {
      setError('Could not remove this download. Try again.')
    }
  }

  async function removeAll() {
    setError(null)
    try {
      await removeAllSavedFiles()
      setSaved([])
      setNote('All saved files were removed from this device.')
    } catch {
      setError('Could not remove all downloads. Try again.')
    }
  }

  async function downloadCourse(courseId: string) {
    const group = groups.find((item) => item.courseId === courseId)
    if (!group) return
    const pending = group.files.filter((file) => !savedMap.has(fileActionId(file)))
    if (pending.length === 0) {
      setNote(`All files in ${group.courseName} are already saved on this device.`)
      return
    }
    setError(null)
    setNote(null)
    let done = 0
    let failed = 0
    for (const resource of pending) {
      const id = fileActionId(resource)
      setFileBusy(id, 'Saving…')
      try {
        await downloadAndSaveFile(resource)
        done += 1
        setBusy((current) => ({ ...current, [courseId]: `Saving ${done}/${pending.length}…` }))
      } catch {
        failed += 1
      } finally {
        setFileBusy(id, '')
      }
    }
    setBusy((current) => {
      const next = { ...current }
      delete next[courseId]
      return next
    })
    setSaved(await listSavedFiles())
    if (failed > 0) {
      setError(`${failed} of ${pending.length} files in ${group.courseName} could not be downloaded. The saved list is unchanged. Tap a file to retry.`)
    } else {
      setNote(`Saved ${done} file${done === 1 ? '' : 's'} from ${group.courseName} for offline use.`)
    }
  }

  const ink = mobile ? 'text-[#0a0a0a]' : 'text-ink'
  const soft = mobile ? 'text-[#56524a]' : 'text-muted'
  const faint = mobile ? 'text-[#6f6a60]' : 'text-faint'
  const cardCls = mobile
    ? 'rounded-[24px] border border-[#0a0a0a] bg-white'
    : 'rounded-[22px] border border-white/8 bg-white/[0.025]'
  const lineCls = mobile ? 'border-[#e4dfd4]' : 'border-white/8'
  const chipCls = mobile
    ? 'border-[#0a0a0a]/25 bg-[#f2efe8] text-[#0a0a0a]'
    : 'border-white/12 bg-white/[0.04] text-body'
  const primaryBtn = mobile
    ? 'bg-[#0a0a0a] text-white'
    : 'bg-[#f2efe8] text-[#0a0a0a]'
  const outlineBtn = mobile
    ? 'border border-[#0a0a0a]/30 bg-white text-[#0a0a0a]'
    : 'border border-white/15 bg-transparent text-body hover:text-ink'

  const totalFiles = resources.length
  const savedCount = saved.length

  return (
    <div className={cx('space-y-4', mobile && 'pb-4')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className={cx(mobile ? 'text-[28px] font-semibold leading-tight tracking-[-0.02em]' : 'text-[24px] font-medium tracking-tight', ink)}>Files</h1>
            <span className={cx('rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em]', chipCls)}>
              {totalFiles} on Moodle
            </span>
          </div>
          <p className={cx('mt-1 max-w-[62ch] text-[12px] leading-relaxed', soft)}>
            Real files from your Moodle courses: notes, slides, question papers, evaluation plans and anything else faculty upload. Save them once, open with no internet.
          </p>
          <p className={cx('mt-1 font-mono text-[9.5px] uppercase tracking-[0.12em]', faint)}>
            {lastSync ? `Last synced ${new Date(lastSync).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Not synced yet'}
          </p>
        </div>
        {onSync ? (
          <button
            type="button"
            onClick={onSync}
            disabled={syncing}
            className={cx('inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[11.5px] font-semibold disabled:opacity-50', primaryBtn)}
          >
            <RefreshCw className={cx('size-3.5', syncing && 'animate-spin')} /> {syncing ? 'Syncing…' : 'Sync Moodle'}
          </button>
        ) : null}
      </div>

      {syncNote ? (
        <div className={cx('flex items-start gap-2 rounded-[16px] px-3.5 py-2.5 text-[11.5px] leading-snug', mobile ? 'bg-[#e9e5dc] text-[#56524a]' : 'border border-white/10 bg-white/[0.03] text-muted')}>
          <RefreshCw className="mt-0.5 size-3.5 shrink-0" />
          <span>{syncNote}</span>
        </div>
      ) : null}

      <div className={cx(cardCls, 'flex flex-wrap items-center gap-3 p-4')}>
        <span className={cx('grid size-10 shrink-0 place-items-center rounded-[14px]', mobile ? 'bg-[#d0cabd] text-[#0a0a0a]' : 'bg-white/[0.06] text-[#f2efe8]')}>
          <HardDrive className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className={cx('text-[13px] font-semibold', ink)}>
            {savedCount} file{savedCount === 1 ? '' : 's'} saved on this device
          </p>
          <p className={cx('mt-0.5 text-[11px]', soft)}>
            {usage > 0 ? `${formatBytes(usage)} used` : '0 B used'} · opens offline from Work &gt; Files
          </p>
        </div>
        {savedCount > 0 ? (
          <button
            type="button"
            onClick={() => void removeAll()}
            className={cx('inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold', outlineBtn)}
          >
            <Trash2 className="size-3.5" /> Remove all
          </button>
        ) : null}
      </div>

      {note ? (
        <div className={cx('flex items-start gap-2 rounded-[16px] px-3.5 py-2.5 text-[11.5px] leading-snug', mobile ? 'bg-[#e9e5dc] text-[#56524a]' : 'border border-white/10 bg-white/[0.03] text-muted')}>
          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
          <span>{note}</span>
        </div>
      ) : null}
      {error ? (
        <div className={cx('flex items-start gap-2 rounded-[16px] px-3.5 py-2.5 text-[11.5px] leading-snug', mobile ? 'bg-[#f3d9d6] text-[#b3241f]' : 'border border-[#e03131]/30 bg-[#e03131]/10 text-[#f2efe8]')}>
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-semibold underline">Close</button>
        </div>
      ) : null}

      {filterName ? (
        <div className="flex items-center gap-2">
          <span className={cx('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold', chipCls)}>
            <FolderOpen className="size-3.5" /> {filterName}
          </span>
          {onClearCourseFilter ? (
            <button type="button" onClick={onClearCourseFilter} className={cx('text-[11px] font-semibold underline', soft)}>
              Show all courses
            </button>
          ) : null}
        </div>
      ) : null}

      {loading ? (
        <div className={cx(cardCls, 'p-5 text-[12px]', soft)}>Reading saved downloads…</div>
      ) : groups.length === 0 ? (
        <div className={cx(cardCls, 'p-5')}>
          <FileText className={cx('size-5', soft)} />
          <p className={cx('mt-2 text-[14px] font-semibold', ink)}>
            {courseFilter ? 'No files found for this course yet' : 'No course files found yet'}
          </p>
          <p className={cx('mt-1 text-[12px] leading-relaxed', soft)}>
            Sync with Moodle to read the course pages. If a course has files on Moodle but no files show here, save that course page HTML from a signed-in browser and send it so the parser can be tuned.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const courseAssignments = assignments.filter((item) => item.courseId === group.courseId)
            const savedInCourse = group.files.filter((file) => savedMap.has(fileActionId(file))).length
            const courseBusy = busy[group.courseId]
            return (
              <section key={group.courseId} className={cx(cardCls, 'overflow-hidden')}>
                <div className={cx('flex flex-wrap items-center gap-3 border-b px-4 py-3.5', lineCls)}>
                  <div className="min-w-0 flex-1">
                    <h2 className={cx('truncate text-[14.5px] font-semibold', ink)}>{group.courseName}</h2>
                    <p className={cx('mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em]', faint)}>
                      {group.files.length} file{group.files.length === 1 ? '' : 's'} · {savedInCourse} offline
                    </p>
                  </div>
                  {group.files.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => void downloadCourse(group.courseId)}
                      disabled={Boolean(courseBusy) || savedInCourse === group.files.length}
                      className={cx('inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold disabled:opacity-45', primaryBtn)}
                    >
                      <CloudDownload className="size-3.5" /> {courseBusy ?? (savedInCourse === group.files.length ? 'All saved' : 'Download all')}
                    </button>
                  ) : null}
                </div>

                {courseAssignments.length > 0 ? (
                  <div className={cx('border-b px-4 py-3', lineCls)}>
                    <p className={cx('font-mono text-[9.5px] uppercase tracking-[0.14em]', faint)}>Assignments &amp; quizzes</p>
                    <ul className="mt-2 space-y-1.5">
                      {courseAssignments.slice(0, 8).map((assignment) => (
                        <li key={assignment.id} className="flex items-start gap-2 text-[11.5px]">
                          <span className={cx('mt-[3px] size-1.5 shrink-0 rounded-full', assignment.status === 'submitted' || assignment.status === 'graded' ? 'bg-[#0a0a0a]' : mobile ? 'bg-[#e03131]' : 'bg-[#e03131]')} />
                          <span className={cx('min-w-0 flex-1', ink)}>
                            <span className="font-medium">{assignment.name}</span>
                            <span className={cx('ml-1.5', soft)}>
                              · {assignment.dueAt ? `due ${new Date(assignment.dueAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'no due date'} · {STATUS_LABEL[assignment.status]}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {group.sections.length === 0 ? (
                  <p className={cx('px-4 py-4 text-[12px] leading-relaxed', soft)}>
                    No downloadable files found on this course page yet. Sync again after faculty upload new material.
                  </p>
                ) : (
                  group.sections.map((section) => (
                    <div key={`${group.courseId}:${section.section}`}>
                      <div className={cx('border-b px-4 py-2 font-mono text-[9.5px] uppercase tracking-[0.16em]', lineCls, faint, mobile ? 'bg-[#f7f4ee]' : 'bg-white/[0.02]')}>
                        {section.section}
                      </div>
                      <ul>
                        {section.files.map((resource) => {
                          const id = fileActionId(resource)
                          const meta = savedMap.get(id)
                          const state = busy[id]
                          const kind = meta?.kind ?? resource.kind ?? 'FILE'
                          const size = formatBytes(meta?.size ?? resource.size)
                          return (
                            <li key={resource.id} className={cx('border-b last:border-b-0', lineCls)}>
                              <div className="flex items-center gap-3 px-4 py-3">
                                <button
                                  type="button"
                                  onClick={() => void openResource(resource)}
                                  disabled={Boolean(state)}
                                  className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:opacity-60"
                                >
                                  <span className={cx('grid h-9 w-11 shrink-0 place-items-center rounded-[10px] border font-mono text-[8.5px] font-bold uppercase tracking-[0.04em]', chipCls)}>
                                    {kind.slice(0, 5)}
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className={cx('block truncate text-[12.5px] font-medium', ink)}>{resource.name}</span>
                                    <span className={cx('mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px]', soft)}>
                                      {size ? <span>{size}</span> : null}
                                      {meta ? (
                                        <span className={cx('inline-flex items-center gap-1 font-semibold', ink)}>
                                          <CheckCircle2 className="size-3" /> Offline
                                        </span>
                                      ) : (
                                        <span>Online</span>
                                      )}
                                      {state ? <span>{state}</span> : null}
                                    </span>
                                  </span>
                                </button>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => void openResource(resource)}
                                    disabled={Boolean(state)}
                                    className={cx('inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-semibold disabled:opacity-50', meta ? primaryBtn : outlineBtn)}
                                    aria-label={meta ? `Open ${resource.name}` : `Download ${resource.name}`}
                                  >
                                    {meta ? <FolderOpen className="size-3.5" /> : <Download className="size-3.5" />}
                                    <span className="hidden sm:inline">{meta ? 'Open' : 'Download'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void shareResource(resource)}
                                    disabled={Boolean(state)}
                                    className={cx('grid size-8 place-items-center rounded-full disabled:opacity-45', outlineBtn)}
                                    aria-label={`Share ${resource.name}`}
                                  >
                                    <Share2 className="size-3.5" />
                                  </button>
                                  {meta ? (
                                    <button
                                      type="button"
                                      onClick={() => void removeOne(meta)}
                                      disabled={Boolean(state)}
                                      className={cx('grid size-8 place-items-center rounded-full disabled:opacity-45', outlineBtn)}
                                      aria-label={`Remove ${resource.name} from this device`}
                                    >
                                      <Trash2 className="size-3.5" />
                                    </button>
                                  ) : null}
                                </div>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  ))
                )}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
