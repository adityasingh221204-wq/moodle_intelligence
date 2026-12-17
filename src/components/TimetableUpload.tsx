/* Made By Aditya Singh */
import { useRef, useState } from 'react'
import { CalendarRange, Check, Clock, GraduationCap, MapPin, Pencil, Plus, Trash2, TriangleAlert, Upload, Users } from 'lucide-react'

import { cx } from '../lib/cx'
import {
  DAY_NAMES,
  DAY_SHORT,
  batchOptions,
  classWhenText,
  dayOfWeek,
  defaultBatch,
  minutesOf,
  newClassId,
  sortClasses,
} from '../lib/timetable'
import type { TimetableClass, TimetableStore } from '../lib/timetable'
import type { TimetableUploadResult } from '../lib/sheet'
import type { ClockFormat } from '../lib/clock'

export interface TimetablePanelProps {
  store: TimetableStore
  result: TimetableUploadResult | null
  uploading: boolean
  onFile: (file: File, sheetName?: string) => Promise<void>
  /** Switch to another sheet of the same workbook without picking the file again. */
  onSheet?: (sheetName: string) => void
  onBatch: (batch: string) => void
  onSaveClass: (item: TimetableClass) => void
  onDeleteClass: (id: string) => void
}

const inputCls =
  'h-10 w-full rounded-xl border px-3 text-[12.5px] outline-none focus:border-[#e03131]/70'

function blankClass(batch: string): TimetableClass {
  return {
    id: newClassId(),
    day: dayOfWeek(new Date()),
    start: '',
    end: '',
    period: '',
    subject: '',
    teacher: '',
    room: '',
    batch,
    source: 'manual',
  }
}

function themeFor(mobile: boolean) {
  return mobile
    ? {
        card: 'rounded-[26px] border border-[#0a0a0a] bg-white p-4',
        ink: 'text-[#0a0a0a]',
        soft: 'text-[#56524a]',
        field: 'border-[#0a0a0a] bg-[#f2efe8] text-[#0a0a0a] placeholder:text-[#6f6a60]',
        chip: 'border-[#0a0a0a] bg-[#f2efe8] text-[#0a0a0a]',
        active: 'border-[#e03131] bg-[#e03131] text-[#f2efe8]',
        primary: 'bg-[#0a0a0a] text-white',
        danger: 'text-[#e03131]',
        tint: 'bg-[#e9e5dc] text-[#0a0a0a]',
        row: 'border-[#d0cabd] bg-[#f2efe8]',
        good: 'text-[#0a0a0a]',
      }
    : {
        card: 'glass rounded-[22px] border border-white/8 p-6',
        ink: 'text-ink',
        soft: 'text-muted',
        field: 'border-white/12 bg-black/40 text-ink placeholder:text-faint',
        chip: 'border-white/12 bg-white/[0.04] text-body',
        active: 'border-[#e03131] bg-[#e03131] text-[#f2efe8]',
        primary: 'bg-[#e03131] text-[#f2efe8]',
        danger: 'text-[#f2efe8]',
        tint: 'bg-[#e03131]/15 text-[#0a0a0a]',
        row: 'border-white/8 bg-black/25',
        good: 'text-[#f2efe8]',
      }
}

/* ------------------------------ class editor ----------------------------- */

function ClassEditor({
  initial,
  batchChoices,
  theme,
  onSave,
  onCancel,
  onDelete,
}: {
  initial: TimetableClass
  batchChoices: string[]
  theme: ReturnType<typeof themeFor>
  onSave: (item: TimetableClass) => void
  onCancel: () => void
  onDelete?: () => void
}) {
  const [draft, setDraft] = useState<TimetableClass>(initial)
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<TimetableClass>) => setDraft((current) => ({ ...current, ...patch }))

  function save() {
    const subject = draft.subject.trim()
    if (!subject) {
      setError('Add a subject name first.')
      return
    }
    const start = draft.start.trim()
    const end = draft.end.trim()
    if ((start && minutesOf(start) === null) || (end && minutesOf(end) === null)) {
      setError('Use a 24-hour time like 09:00 or 10:30.')
      return
    }
    if (start && end && (minutesOf(end) ?? 0) <= (minutesOf(start) ?? 0)) {
      setError('The end time must be after the start time.')
      return
    }
    onSave({
      ...draft,
      subject: subject.slice(0, 120),
      teacher: draft.teacher.trim().slice(0, 80),
      room: draft.room.trim().slice(0, 80),
      period: draft.period.trim().slice(0, 24),
      batch: draft.batch.trim().slice(0, 40),
      start,
      end,
    })
  }

  return (
    <div className={cx('mt-2 rounded-[16px] border p-3', theme.row)}>
      <p className={cx('text-[11px] font-semibold uppercase tracking-[0.14em]', theme.soft)}>
        {initial.subject ? 'Edit class' : 'Add one class'}
      </p>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <label className="col-span-2 block">
          <span className={cx('mb-1 block text-[10.5px] font-medium', theme.soft)}>Subject</span>
          <input
            value={draft.subject}
            onChange={(event) => set({ subject: event.target.value })}
            placeholder="e.g. Data Structures"
            className={cx(inputCls, theme.field)}
          />
        </label>
        <label className="block">
          <span className={cx('mb-1 block text-[10.5px] font-medium', theme.soft)}>Day</span>
          <select
            value={draft.day}
            onChange={(event) => set({ day: Number(event.target.value) })}
            className={cx(inputCls, theme.field)}
          >
            {DAY_NAMES.map((day, index) => (
              <option key={day} value={index}>
                {day}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={cx('mb-1 block text-[10.5px] font-medium', theme.soft)}>Batch (blank = all)</span>
          <input
            value={draft.batch}
            onChange={(event) => set({ batch: event.target.value })}
            list="timetable-batch-choices"
            placeholder="All batches"
            className={cx(inputCls, theme.field)}
          />
          <datalist id="timetable-batch-choices">
            {batchChoices.map((choice) => (
              <option key={choice} value={choice} />
            ))}
          </datalist>
        </label>
        <label className="block">
          <span className={cx('mb-1 block text-[10.5px] font-medium', theme.soft)}>Start</span>
          <input
            type="time"
            value={draft.start}
            onChange={(event) => set({ start: event.target.value })}
            className={cx(inputCls, theme.field)}
          />
        </label>
        <label className="block">
          <span className={cx('mb-1 block text-[10.5px] font-medium', theme.soft)}>End</span>
          <input
            type="time"
            value={draft.end}
            onChange={(event) => set({ end: event.target.value })}
            className={cx(inputCls, theme.field)}
          />
        </label>
        <label className="block">
          <span className={cx('mb-1 block text-[10.5px] font-medium', theme.soft)}>Period (if no time)</span>
          <input
            value={draft.period}
            onChange={(event) => set({ period: event.target.value })}
            placeholder="e.g. P2"
            className={cx(inputCls, theme.field)}
          />
        </label>
        <label className="block">
          <span className={cx('mb-1 block text-[10.5px] font-medium', theme.soft)}>Room / location</span>
          <input
            value={draft.room}
            onChange={(event) => set({ room: event.target.value })}
            placeholder="e.g. C-204"
            className={cx(inputCls, theme.field)}
          />
        </label>
        <label className="col-span-2 block">
          <span className={cx('mb-1 block text-[10.5px] font-medium', theme.soft)}>Teacher / faculty</span>
          <input
            value={draft.teacher}
            onChange={(event) => set({ teacher: event.target.value })}
            placeholder="e.g. Prof. Rao"
            className={cx(inputCls, theme.field)}
          />
        </label>
      </div>
      {error ? (
        <p className={cx('mt-2 flex items-start gap-2 text-[11.5px]', theme.danger)}>
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          className={cx('inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold', theme.primary)}
        >
          <Check className="size-3.5" /> Save class
        </button>
        <button
          type="button"
          onClick={onCancel}
          className={cx('inline-flex h-9 items-center rounded-full border px-3.5 text-[12px]', theme.chip)}
        >
          Cancel
        </button>
        {onDelete ? (
          <button
            type="button"
            onClick={onDelete}
            className={cx('ml-auto inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[12px]', theme.chip, theme.danger)}
          >
            <Trash2 className="size-3.5" /> Delete class
          </button>
        ) : null}
      </div>
    </div>
  )
}

/* -------------------------------- panel -------------------------------- */

export function TimetableUpload({
  mobile = false,
  store,
  result,
  uploading,
  onFile,
  onSheet,
  onBatch,
  onSaveClass,
  onDeleteClass,
  clockFormat = '24',
}: TimetablePanelProps & { mobile?: boolean; clockFormat?: ClockFormat }) {
  const theme = themeFor(mobile)
  const fileRef = useRef<HTMLInputElement>(null)
  const [editor, setEditor] = useState<{ item: TimetableClass; isNew: boolean } | null>(null)
  const batches = batchOptions(store.classes, store.batch)
  const chosen = store.batch || defaultBatch(store.classes, '', '')
  const visible = sortClasses(store.classes)
  const grouped = DAY_NAMES.map((name, index) => ({ name, index, items: visible.filter((item) => item.day === index) })).filter(
    (group) => group.items.length > 0,
  )

  async function pick(file: File | undefined) {
    if (!file) return
    await onFile(file)
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className={theme.card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={cx('font-mono text-[10.5px] uppercase tracking-[0.26em]', theme.soft)}>Timetable</p>
          <h3 className={cx('mt-2 text-[16px]', theme.ink)}>Upload timetable</h3>
          <p className={cx('mt-1.5 max-w-lg text-[12px] leading-relaxed', theme.soft)}>
            Pick your weekly timetable sheet (.csv or .xlsx). It is read on this device only — never uploaded to a server.
            Columns can be a list (Day, Start, End, Subject, Teacher, Room, Batch) or a grid with days or periods across the
            top. Any sheet in a college master workbook works: pick your semester and class sheet below, and the batch
            chips and full faculty names come from that sheet.
          </p>
        </div>
        <span className={cx('rounded-full border px-2.5 py-1 text-[10.5px] font-medium', theme.chip)}>
          {store.classes.length} class{store.classes.length === 1 ? '' : 'es'}
        </span>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.tsv,.xlsx,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          onChange={(event) => void pick(event.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className={cx('inline-flex h-10 items-center gap-2 rounded-full px-4 text-[12.5px] font-semibold disabled:opacity-50', theme.primary)}
        >
          <Upload className="size-3.5" />
          {uploading ? 'Reading the sheet…' : store.classes.length > 0 ? 'Upload a new sheet' : 'Choose .csv or .xlsx'}
        </button>
        {store.sheetName ? (
          <span className={cx('truncate text-[11px]', theme.soft)}>
            {store.sheetName}
            {store.uploadedAt ? ` · read ${new Date(store.uploadedAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}
          </span>
        ) : null}
      </div>

      {result?.sheets && result.sheets.length > 1 ? (
        <div className={cx('mt-3 flex flex-wrap items-center gap-2 rounded-[16px] border px-3.5 py-2.5', theme.row)}>
          <label className={cx('text-[11.5px] font-semibold', theme.ink)} htmlFor="timetable-sheet-picker">
            Sheet in this workbook
          </label>
          <select
            id="timetable-sheet-picker"
            value={result.sheetName ?? result.sheets[0]}
            disabled={uploading}
            onChange={(event) => {
              if (onSheet) onSheet(event.target.value)
              else if (fileRef.current) fileRef.current.value = ''
            }}
            className={cx('h-9 min-w-0 flex-1 rounded-xl border px-2.5 text-[12px] outline-none', theme.field)}
          >
            {result.sheets.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <span className={cx('w-full text-[10.5px] leading-relaxed', theme.soft)}>
            We picked the sheet that looks like a timetable. Choose your own semester and class sheet from the full
            workbook list if it picked a different one.
          </span>
        </div>
      ) : null}

      {result && !result.ok ? (
        <div className={cx('mt-3 rounded-[16px] border px-3.5 py-3', mobile ? 'border-[#f2efe8] bg-[#f2efe8]' : 'border-[#e03131]/30 bg-[#e03131]/[0.08]')}>
          <p className={cx('flex items-center gap-2 text-[12px] font-semibold', theme.danger)}>
            <TriangleAlert className="size-3.5 shrink-0" /> Could not read “{result.fileName}”
          </p>
          <ul className={cx('mt-1.5 space-y-1 text-[11.5px] leading-relaxed', theme.danger)}>
            {result.errors.map((message, index) => (
              <li key={index}>· {message}</li>
            ))}
          </ul>
          <p className={cx('mt-2 text-[11px] leading-relaxed', theme.soft)}>
            Fix the sheet, save it again, then upload it. The classes you already have are unchanged.
          </p>
        </div>
      ) : null}

      {result && result.ok ? (
        <div className={cx('mt-3 rounded-[16px] border px-3.5 py-2.5', theme.row)}>
          <p className={cx('flex items-start gap-2 text-[11.5px] leading-relaxed', theme.good)}>
            <Check className="mt-0.5 size-3.5 shrink-0" />
            <span>
              Read {result.count} class{result.count === 1 ? '' : 'es'} from “{result.fileName}”
              {result.sheetName ? ` · sheet “${result.sheetName}”` : ''}. Sheet rows replace the old sheet rows; classes you
              added by hand stay.
              {result.warnings.map((warning, index) => (
                <span key={index} className={cx('mt-1 block', theme.soft)}>
                  · {warning}
                </span>
              ))}
            </span>
          </p>
        </div>
      ) : null}

      {/* Batch picker */}
      <div className={cx('mt-4 border-t pt-3.5', mobile ? 'border-[#d0cabd]' : 'border-white/8')}>
        <div className="flex items-center gap-2">
          <Users className={cx('size-3.5', theme.soft)} />
          <p className={cx('text-[12px] font-semibold', theme.ink)}>Your batch</p>
          <span className={cx('ml-auto text-[10.5px]', theme.soft)}>Rows with no batch show for every batch</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {batches.map((batch) => {
            const active = batch === chosen
            return (
              <button
                key={batch}
                type="button"
                onClick={() => onBatch(batch)}
                aria-pressed={active}
                className={cx(
                  'h-8 min-w-9 rounded-full border px-3 text-[12px] font-semibold transition-colors',
                  active ? theme.active : theme.chip,
                )}
              >
                {batch}
              </button>
            )
          })}
        </div>
        <p className={cx('mt-1.5 text-[10.5px] leading-relaxed', theme.soft)}>
          {batches.length === 0
            ? 'This sheet has no batch split — all classes show.'
            : (
              <>
                Showing batch <strong className={theme.ink}>{chosen || 'All'}</strong>. These chips come from the sheet
                you uploaded. Rows for another batch stay hidden. Tap another chip to change it any time.
              </>
            )}
        </p>
      </div>

      {/* Class list */}
      <div className={cx('mt-4 border-t pt-3.5', mobile ? 'border-[#d0cabd]' : 'border-white/8')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={cx('text-[12px] font-semibold', theme.ink)}>All classes in this timetable</p>
          <button
            type="button"
            onClick={() => setEditor({ item: blankClass(chosen), isNew: true })}
            className={cx('inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-semibold', theme.chip)}
          >
            <Plus className="size-3.5" /> Add class
          </button>
        </div>

        {editor && editor.isNew ? (
          <ClassEditor
            key={editor.item.id}
            initial={editor.item}
            batchChoices={batches}
            theme={theme}
            onSave={(item) => {
              onSaveClass(item)
              setEditor(null)
            }}
            onCancel={() => setEditor(null)}
          />
        ) : null}

        {visible.length === 0 && !editor ? (
          <p className={cx('mt-2 text-[11.5px] leading-relaxed', theme.soft)}>
            No classes yet. Upload a sheet above, or tap “Add class” to type one in by hand.
          </p>
        ) : null}

        <div className="mt-3 space-y-3">
          {grouped.map((group) => (
            <div key={group.index}>
              <p className={cx('flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em]', theme.soft)}>
                <CalendarRange className="size-3" /> {DAY_SHORT[group.index]}
              </p>
              <ul className="mt-1.5 space-y-1.5">
                {group.items.map((item) => {
                  const isEditing = editor && !editor.isNew && editor.item.id === item.id
                  return (
                    <li key={item.id} className={cx('rounded-[14px] border px-3 py-2.5', theme.row)}>
                      <div className="flex items-start gap-2.5">
                        <div className="min-w-0 flex-1">
                          <p className={cx('flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] font-semibold', theme.ink)}>
                            <span className={cx('inline-flex items-center gap-1 font-mono text-[11px] font-medium', theme.soft)}>
                              <Clock className="size-3" />
                              {classWhenText(item, clockFormat)}
                            </span>
                            <span className="truncate">{item.subject}</span>
                            {item.batch ? (
                              <span className={cx('rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold', theme.tint)}>
                                {item.batch}
                              </span>
                            ) : (
                              <span className={cx('rounded-full px-1.5 py-0.5 text-[9.5px] font-medium', theme.tint)}>
                                All batches
                              </span>
                            )}
                            {item.source === 'manual' ? (
                              <span className={cx('rounded-full border px-1.5 py-0.5 text-[9.5px] font-medium', theme.chip)}>
                                Added by you
                              </span>
                            ) : null}
                          </p>
                          <p className={cx('mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]', theme.soft)}>
                            {item.room ? (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="size-3" /> {item.room}
                              </span>
                            ) : null}
                            {item.teacher ? (
                              <span className="inline-flex items-center gap-1">
                                <GraduationCap className="size-3" /> {item.teacher}
                              </span>
                            ) : null}
                            {!item.room && !item.teacher ? <span>No room or teacher given</span> : null}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditor({ item, isNew: false })}
                            aria-label={`Edit ${item.subject}`}
                            className={cx('grid size-7 place-items-center rounded-full border', theme.chip)}
                          >
                            <Pencil className="size-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteClass(item.id)
                              if (isEditing) setEditor(null)
                            }}
                            aria-label={`Delete ${item.subject}`}
                            className={cx('grid size-7 place-items-center rounded-full border', theme.chip, theme.danger)}
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      </div>
                      {isEditing ? (
                        <ClassEditor
                          key={item.id}
                          initial={item}
                          batchChoices={batches}
                          theme={theme}
                          onSave={(next) => {
                            onSaveClass(next)
                            setEditor(null)
                          }}
                          onCancel={() => setEditor(null)}
                          onDelete={() => {
                            onDeleteClass(item.id)
                            setEditor(null)
                          }}
                        />
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>

        {visible.length > 0 ? (
          <p className={cx('mt-3 text-[10.5px] leading-relaxed', theme.soft)}>
            Day names and times are kept as the sheet gives them. Edit a class to fill a gap, or delete one you do not
            take. <span className={cx('sr-only')}>{DAY_SHORT.join(' ')}</span>
          </p>
        ) : null}
      </div>
    </div>
  )
}
