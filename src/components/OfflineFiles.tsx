/* Made By Aditya Singh */
/* Offline PDFs list for YOU (phone and desktop): make, view, share/download. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, Eye, FileDown, FileText, RefreshCw, Share2 } from 'lucide-react'

import { cx } from '../lib/cx'
import {
  OFFLINE_FILE_LABELS,
  OFFLINE_FILE_ORDER,
  attendanceDataSignature,
  canShareFiles,
  fileSignature,
  formatMadeAt,
  getOfflineFile,
  listOfflineFiles,
  shareOrDownloadFile,
  viewOfflineFile,
  type OfflineFileInput,
  type OfflineFileKind,
  type OfflineFileMeta,
} from '../lib/offlineFiles'
import { buildOfflineFile } from '../lib/offlineFiles'

export interface OfflineFilesProps extends OfflineFileInput {
  mobile?: boolean
}

export function OfflineFiles(props: OfflineFilesProps) {
  const { mobile = false } = props
  const [metas, setMetas] = useState<Partial<Record<OfflineFileKind, OfflineFileMeta>>>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<OfflineFileKind | 'all' | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<OfflineFileInput>(props)
  inputRef.current = props
  const busyRef = useRef(false)
  const autoTimetableRef = useRef<string | null>(null)
  const autoAttendanceRef = useRef<string | null>(null)

  const signatures = useMemo(() => {
    const input: OfflineFileInput = {
      classes: props.classes,
      batch: props.batch,
      sheetName: props.sheetName,
      attendance: props.attendance,
      target: props.target,
      studentName: props.studentName,
    }
    return {
      timetable: fileSignature('timetable', input),
      week: fileSignature('week', input),
      attendance: fileSignature('attendance', input),
      attendanceData: attendanceDataSignature(props.attendance),
    }
  }, [props.classes, props.batch, props.sheetName, props.attendance, props.target, props.studentName])

  useEffect(() => {
    let cancelled = false
    void listOfflineFiles().then((list) => {
      if (cancelled) return
      const next: Partial<Record<OfflineFileKind, OfflineFileMeta>> = {}
      for (const meta of list) next[meta.id] = meta
      setMetas(next)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const generate = useCallback(async (kind: OfflineFileKind | 'all'): Promise<void> => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(kind)
    setError(null)
    setNote(null)
    try {
      const kinds: OfflineFileKind[] = kind === 'all' ? OFFLINE_FILE_ORDER : [kind]
      const made: Partial<Record<OfflineFileKind, OfflineFileMeta>> = {}
      for (const item of kinds) {
        const record = await buildOfflineFile(item, inputRef.current)
        const { blob: _blob, ...meta } = record
        made[item] = meta
      }
      setMetas((current) => ({ ...current, ...made }))
      setNote(kind === 'all' ? 'All three PDFs are saved on this device.' : `${OFFLINE_FILE_LABELS[kind].title} PDF updated.`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not make the PDF. Try again.')
    } finally {
      busyRef.current = false
      setBusy(null)
    }
  }, [])

  // Regenerate the timetable and week PDFs when the timetable or batch changes.
  useEffect(() => {
    if (loading || busyRef.current) return
    const saved = metas.timetable
    if (!saved || saved.signature === signatures.timetable) return
    if (autoTimetableRef.current === signatures.timetable) return
    autoTimetableRef.current = signatures.timetable
    void (async () => {
      await generate('timetable')
      if (metas.week) await generate('week')
    })()
  }, [signatures.timetable, metas.timetable, metas.week, loading, generate])

  // A sync that brings new Moodle attendance refreshes the saved sheet at once.
  // A target change alone leaves the sheet stale and shows "Newer version available".
  useEffect(() => {
    if (loading || busyRef.current) return
    const saved = metas.attendance
    if (!saved || !saved.dataSignature) return
    if (saved.dataSignature === signatures.attendanceData) return
    if (autoAttendanceRef.current === signatures.attendanceData) return
    autoAttendanceRef.current = signatures.attendanceData
    void generate('attendance')
  }, [signatures.attendanceData, metas.attendance, loading, generate])

  const [shareLabel] = useState(() => (canShareFiles() ? 'Share' : 'Download'))

  async function open(id: OfflineFileKind, mode: 'view' | 'share') {
    setError(null)
    const record = await getOfflineFile(id)
    if (!record) {
      setError('That PDF is missing on this device. Make it again.')
      return
    }
    if (mode === 'view') {
      viewOfflineFile(record)
      return
    }
    try {
      const result = await shareOrDownloadFile(record)
      setNote(result === 'shared' ? `${record.name} handed to the share sheet.` : `${record.name} downloaded.`)
    } catch {
      setError('Sharing did not work. Try Download again.')
    }
  }

  const card = mobile ? 'rounded-[20px] border border-[#d0cabd] bg-[#f7f4ee]' : 'rounded-xl border border-white/10 bg-black/25'
  const ink = mobile ? 'text-[#0a0a0a]' : 'text-ink'
  const soft = mobile ? 'text-[#56524a]' : 'text-muted'
  const pill = mobile
    ? 'border border-[#e03131] bg-[#f3d9d6] text-[#e03131]'
    : 'border border-[#e03131]/50 bg-[#e03131]/15 text-[#f2efe8]'

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileDown className={cx('size-4', mobile ? 'text-[#0a0a0a]' : 'text-[#f2efe8]')} />
          <div>
            <p className={cx('text-[13px] font-semibold', ink)}>Offline PDFs</p>
            <p className={cx('text-[11px]', soft)}>Saved on this device. Open them with no internet.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void generate('all')}
          disabled={busy !== null}
          className={cx(
            'inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[11.5px] font-semibold disabled:opacity-50',
            mobile ? 'bg-[#0a0a0a] text-white' : 'bg-[#e03131] text-[#f2efe8]',
          )}
        >
          <RefreshCw className={cx('size-3.5', busy === 'all' && 'animate-spin')} />
          {busy === 'all' ? 'Making PDFs…' : 'Make all 3 PDFs'}
        </button>
      </div>

      {loading ? (
        <p className={cx('text-[11.5px]', soft)}>Checking saved PDFs on this device…</p>
      ) : (
        <div className={cx(card, 'divide-y', mobile ? 'divide-[#e4dfd4]' : 'divide-white/8')}>
          {OFFLINE_FILE_ORDER.map((kind) => {
            const meta = metas[kind]
            const label = OFFLINE_FILE_LABELS[kind]
            const stale = Boolean(meta && meta.signature !== signatures[kind])
            const updating = busy === kind || busy === 'all'
            return (
              <div key={kind} className="px-3.5 py-3">
                <div className="flex items-start gap-2.5">
                  <span
                    className={cx(
                      'mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px]',
                      mobile ? 'bg-[#d0cabd] text-[#0a0a0a]' : 'bg-white/[0.08] text-[#f2efe8]',
                    )}
                  >
                    <FileText className="size-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className={cx('text-[12.5px] font-semibold', ink)}>{label.title}</p>
                      {stale ? <span className={cx('rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em]', pill)}>Newer version available</span> : null}
                    </div>
                    <p className={cx('text-[10.5px] leading-snug', soft)}>{label.line}</p>
                    <p className={cx('mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em]', soft)}>
                      {meta ? `${formatMadeAt(meta.madeAt)} · ${(meta.size / 1024).toFixed(0)} KB` : 'Not made yet'}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {meta ? (
                    <>
                      <ActionChip mobile={mobile} onClick={() => void open(kind, 'view')}>
                        <Eye className="size-3" /> View
                      </ActionChip>
                      <ActionChip mobile={mobile} onClick={() => void open(kind, 'share')}>
                        {shareLabel === 'Share' ? <Share2 className="size-3" /> : <Download className="size-3" />} {shareLabel}
                      </ActionChip>
                      {stale ? (
                        <ActionChip mobile={mobile} strong onClick={() => void generate(kind)} disabled={busy !== null}>
                          <RefreshCw className={cx('size-3', updating && 'animate-spin')} /> {updating ? 'Updating…' : 'Update'}
                        </ActionChip>
                      ) : null}
                    </>
                  ) : (
                    <ActionChip mobile={mobile} strong onClick={() => void generate(kind)} disabled={busy !== null}>
                      <FileDown className="size-3" /> {updating ? 'Making…' : 'Make PDF'}
                    </ActionChip>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {error ? <p className="text-[11.5px] leading-snug text-[#e03131]">{error}</p> : null}
      {note && !error ? <p className={cx('text-[11px] leading-snug', soft)}>{note}</p> : null}
    </div>
  )
}

function ActionChip({
  children,
  onClick,
  mobile,
  strong = false,
  disabled = false,
}: {
  children: React.ReactNode
  onClick: () => void
  mobile: boolean
  strong?: boolean
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[11px] font-semibold transition-colors disabled:opacity-50',
        strong
          ? mobile
            ? 'border-transparent bg-[#e03131] text-[#f2efe8]'
            : 'border-transparent bg-[#e03131] text-[#f2efe8]'
          : mobile
            ? 'border-[#0a0a0a] bg-white text-[#0a0a0a]'
            : 'border-white/15 bg-white/[0.04] text-[#f2efe8]',
      )}
    >
      {children}
    </button>
  )
}
