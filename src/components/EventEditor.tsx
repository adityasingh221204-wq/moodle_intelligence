import { useState } from 'react'
import { CalendarPlus, Check, Trash2, X } from 'lucide-react'

import type { LocalEvent, LocalKind } from '../lib/localEvents'
import { newLocalEventId } from '../lib/localEvents'
import { cx } from '../lib/cx'

/*
  Add or edit one event you keep yourself. Nothing here talks to Google or
  Moodle: the list lives in this browser.
*/

export function EventEditor({
  initial,
  date,
  mobile = false,
  onSave,
  onDelete,
  onCancel,
}: {
  initial: LocalEvent | null
  date: string
  mobile?: boolean
  onSave: (event: LocalEvent) => void
  onDelete?: () => void
  onCancel: () => void
}) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [day, setDay] = useState(initial?.date ?? date)
  const [start, setStart] = useState(initial?.start ?? '')
  const [end, setEnd] = useState(initial?.end ?? '')
  const [location, setLocation] = useState(initial?.location ?? '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [kind, setKind] = useState<LocalKind>(initial?.kind ?? 'personal')
  const [error, setError] = useState<string | null>(null)

  const ink = mobile ? 'text-[#14130F]' : 'text-ink'
  const soft = mobile ? 'text-[#6E6A5E]' : 'text-muted'
  const field = mobile
    ? 'border-[#E1DBCD] bg-[#FBFAF4] text-[#14130F] placeholder:text-[#A8A392]'
    : 'border-white/12 bg-black/40 text-ink placeholder:text-faint'
  const chip = mobile
    ? 'border-[#E1DBCD] bg-white text-[#14130F]'
    : 'border-white/12 bg-white/[0.04] text-body'
  const primary = mobile ? 'bg-[#14130F] text-white' : 'bg-[linear-gradient(100deg,#c9b8ff,#8b5cff_40%,#38e8ff)] text-[#08060f]'
  const label = cx('mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em]', soft)
  const input = cx('h-10 w-full rounded-xl border px-3 text-[12.5px] outline-none focus:border-[#8B5CFF]/70', field)

  function submit() {
    if (!title.trim()) {
      setError('Type a title first.')
      return
    }
    if (!day) {
      setError('Pick a date first.')
      return
    }
    if (start && end && end < start) {
      setError('The end time is before the start time.')
      return
    }
    onSave({
      id: initial?.id ?? newLocalEventId(),
      title: title.trim(),
      date: day,
      start,
      end: end && start ? end : '',
      location: location.trim(),
      note: note.trim(),
      kind,
    })
  }

  const kinds: { value: LocalKind; text: string }[] = [
    { value: 'personal', text: 'Mine' },
    { value: 'class', text: 'Class' },
    { value: 'exam', text: 'Exam' },
  ]

  return (
    <div
      className={cx(
        'mt-3 rounded-[16px] border p-3',
        mobile ? 'border-[#E1DBCD] bg-[#FBFAF4]' : 'border-white/8 bg-black/25',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className={cx('text-[12px] font-semibold', ink)}>{initial ? 'Edit event' : 'New event'}</p>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close editor"
          className={cx('grid size-7 place-items-center rounded-full border', chip)}
        >
          <X className="size-3.5" />
        </button>
      </div>

      <div className="mt-2.5 space-y-2">
        <label className="block">
          <span className={label}>Title</span>
          <input
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              setError(null)
            }}
            placeholder="Revision with friends"
            autoFocus
            className={input}
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className={label}>Date</span>
            <input type="date" value={day} onChange={(event) => setDay(event.target.value)} className={input} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className={label}>Start</span>
              <input type="time" value={start} onChange={(event) => setStart(event.target.value)} className={input} />
            </label>
            <label className="block">
              <span className={label}>End</span>
              <input type="time" value={end} onChange={(event) => setEnd(event.target.value)} className={input} />
            </label>
          </div>
        </div>

        <label className="block">
          <span className={label}>Place</span>
          <input
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="Room, lab or link"
            className={input}
          />
        </label>

        <label className="block">
          <span className={label}>Note</span>
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Optional"
            className={input}
          />
        </label>

        <div>
          <span className={label}>Type</span>
          <div className="flex items-center gap-1.5">
            {kinds.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setKind(item.value)}
                aria-pressed={kind === item.value}
                className={cx(
                  'h-8 flex-1 rounded-full border text-[11.5px] font-semibold',
                  kind === item.value
                    ? mobile
                      ? 'border-[#14130F] bg-[#14130F] text-white'
                      : 'border-white/70 bg-white text-black'
                    : chip,
                )}
              >
                {item.text}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error ? <p className="mt-2 text-[11.5px] text-[#C0262A]">{error}</p> : null}

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={submit}
          className={cx('flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-[12px] font-semibold', primary)}
        >
          {initial ? <Check className="size-3.5" /> : <CalendarPlus className="size-3.5" />}
          {initial ? 'Save changes' : 'Add event'}
        </button>
        {initial && onDelete ? (
          <button
            type="button"
            onClick={onDelete}
            className={cx(
              'flex h-9 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-semibold',
              chip,
              mobile ? 'text-[#9A2A16]' : 'text-[#ffb3a8]',
            )}
          >
            <Trash2 className="size-3.5" /> Delete
          </button>
        ) : null}
      </div>

      <p className={cx('mt-2 text-[10px] leading-relaxed', soft)}>
        Your own events stay in this browser. They are not sent to SIT or Google.
      </p>
    </div>
  )
}
