/* Made By Aditya Singh */
import { useMemo, useState } from 'react'
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'

import type { CalendarEventDto } from '../lib/api'
import type { MoodleSnapshot } from '../shared/types'
import { downloadIcs } from '../lib/diff'
import { EventEditor } from './EventEditor'
import {
  loadLocalEvents,
  removeLocalEvent,
  saveLocalEvents,
  upsertLocalEvent,
} from '../lib/localEvents'
import type { LocalEvent } from '../lib/localEvents'
import {
  TIMETABLE_COLOUR,
  dayKey,
  eventLabel,
  eventTimeLabel,
  googleCalendarUrl,
  groupByDay,
  mergeEvents,
  monthGrid,
} from '../lib/calendar'
import type { CalendarEvent } from '../lib/calendar'
import { filterClasses } from '../lib/timetable'
import type { TimetableClass } from '../lib/timetable'
import { cx } from '../lib/cx'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const kindTone: Record<CalendarEvent['kind'], string> = {
  deadline: '#e03131',
  quiz: '#e03131',
  notice: '#0a0a0a',
  class: '#0a0a0a',
  exam: '#e03131',
  personal: '#0a0a0a',
  timetable: TIMETABLE_COLOUR,
  event: '#e03131',
}

export function CalendarPanel({
  snapshot,
  mobile = false,
  feed = [],
  timetable = [],
  batch = '',
}: {
  snapshot: MoodleSnapshot | null
  mobile?: boolean
  feed?: CalendarEventDto[]
  timetable?: TimetableClass[]
  batch?: string
}) {
  const [owned, setOwned] = useState<LocalEvent[]>(() => loadLocalEvents())
  const [editor, setEditor] = useState<{ event: LocalEvent | null } | null>(null)
  const events = useMemo(
    () => mergeEvents(snapshot, feed, owned, timetable, batch),
    [snapshot, feed, owned, timetable, batch],
  )
  const classCount = useMemo(() => filterClasses(timetable, batch).length, [timetable, batch])
  const byDay = useMemo(() => groupByDay(events), [events])
  const now = new Date()
  const [cursor, setCursor] = useState(() => ({ year: now.getFullYear(), month: now.getMonth() }))
  const [selected, setSelected] = useState(() => dayKey(now))

  const cells = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor])
  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })
  const selectedEvents = byDay.get(selected) ?? []
  const monthCount = events.filter((event) => {
    const date = new Date(event.at)
    return date.getFullYear() === cursor.year && date.getMonth() === cursor.month
  }).length
  const kinds: CalendarEvent['kind'][] = [
    'deadline',
    'quiz',
    'notice',
    ...(events.some((event) => event.kind === 'event') ? (['event'] as const) : []),
    ...(feed.length > 0 ? (['class', 'exam'] as const) : []),
    ...(events.some((event) => event.kind === 'timetable') ? (['timetable'] as const) : []),
    ...(owned.length > 0 ? (['personal'] as const) : []),
  ]

  function saveOwned(next: LocalEvent) {
    const list = upsertLocalEvent(owned, next)
    setOwned(list)
    saveLocalEvents(list)
    setEditor(null)
    setSelected(next.date)
    setCursor({ year: Number(next.date.slice(0, 4)), month: Number(next.date.slice(5, 7)) - 1 })
  }

  function deleteOwned(id: string) {
    const list = removeLocalEvent(owned, id)
    setOwned(list)
    saveLocalEvents(list)
    setEditor(null)
  }

  function shift(delta: number) {
    setCursor((current) => {
      const next = new Date(current.year, current.month + delta, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  }

  const soft = mobile ? 'text-[#56524a]' : 'text-muted'
  const ink = mobile ? 'text-[#0a0a0a]' : 'text-ink'
  const cardCls = mobile
    ? 'rounded-[26px] border border-[#0a0a0a] bg-white'
    : 'glass rounded-[22px] border border-white/8'
  const chipCls = mobile
    ? 'border-[#0a0a0a] bg-white text-[#0a0a0a]'
    : 'border-white/12 bg-white/[0.04] text-body'

  return (
    <div className={cx(mobile ? 'space-y-3' : 'space-y-4')}>
      <div className={cx(cardCls, mobile ? 'p-4' : 'p-5')}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className={cx('text-[10px] font-semibold uppercase tracking-[0.2em]', soft)}>Calendar</p>
            <h2 className={cx('mt-1 text-[18px] font-semibold leading-tight', ink)}>{monthLabel}</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shift(-1)}
              aria-label="Previous month"
              className={cx('grid size-9 place-items-center rounded-full border', chipCls)}
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const today = new Date()
                setCursor({ year: today.getFullYear(), month: today.getMonth() })
                setSelected(dayKey(today))
              }}
              className={cx('h-9 rounded-full border px-3 text-[11.5px] font-semibold', chipCls)}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shift(1)}
              aria-label="Next month"
              className={cx('grid size-9 place-items-center rounded-full border', chipCls)}
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1">
          {WEEKDAYS.map((day) => (
            <span
              key={day}
              className={cx('pb-1 text-center text-[9.5px] font-semibold uppercase tracking-[0.1em]', soft)}
            >
              {day}
            </span>
          ))}
          {cells.map((date) => {
            const key = dayKey(date)
            const dayEvents = byDay.get(key) ?? []
            const outside = date.getMonth() !== cursor.month
            const isToday = key === dayKey(new Date())
            const isSelected = key === selected
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelected(key)}
                aria-label={`${date.toDateString()}, ${dayEvents.length} item${dayEvents.length === 1 ? '' : 's'}`}
                aria-pressed={isSelected}
                className={cx(
                  'relative flex h-11 flex-col items-center justify-center rounded-[10px] text-[12.5px] transition-colors',
                  isSelected
                    ? mobile
                      ? 'bg-[#0a0a0a] font-semibold text-white'
                      : 'bg-white font-semibold text-black'
                    : outside
                      ? mobile
                        ? 'text-[#6f6a60]'
                        : 'text-white/25'
                      : mobile
                        ? 'text-[#0a0a0a] hover:bg-[#d0cabd]'
                        : 'text-body hover:bg-white/[0.06]',
                )}
              >
                <span className={cx(isToday && !isSelected && (mobile ? 'text-[#0a0a0a]' : 'text-[#f2efe8]'))}>
                  {date.getDate()}
                </span>
                <span className="mt-0.5 flex h-1.5 items-center gap-[3px]">
                  {dayEvents.slice(0, 3).map((event) => (
                    <span
                      key={event.id}
                      className="size-1.5 rounded-full"
                      style={{ background: kindTone[event.kind], opacity: outside ? 0.45 : 1 }}
                    />
                  ))}
                </span>
              </button>
            )
          })}
        </div>

        <div
          className={cx(
            'mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t pt-3 text-[10.5px]',
            mobile ? 'border-[#d0cabd]' : 'border-white/8',
            soft,
          )}
        >
          {kinds.map((kind) => (
            <span key={kind} className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full" style={{ background: kindTone[kind] }} />
              {kind === 'deadline' ? 'Due' : kind === 'quiz' ? 'Quiz' : kind === 'notice' ? 'Notice' : kind === 'timetable' ? 'Class' : eventLabel(kind)}
            </span>
          ))}
          <span className="ml-auto">{monthCount} this month</span>
        </div>
      </div>

      <div className={cx(cardCls, mobile ? 'p-4' : 'p-5')}>
        <div className="flex items-center justify-between gap-2">
          <h3 className={cx('text-[14px] font-semibold', ink)}>
            {new Date(`${selected}T12:00:00`).toLocaleDateString(undefined, {
              weekday: 'long',
              day: 'numeric',
              month: 'short',
            })}
          </h3>
          <div className="flex items-center gap-2">
            <span className={cx('text-[11px]', soft)}>
              {selectedEvents.length === 0 ? 'free' : `${selectedEvents.length} item${selectedEvents.length === 1 ? '' : 's'}`}
            </span>
            <button
              type="button"
              onClick={() => setEditor({ event: null })}
              className={cx(
                'inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold',
                chipCls,
              )}
            >
              <Plus className="size-3.5" /> Add event
            </button>
          </div>
        </div>

        {editor ? (
          <EventEditor
            key={editor.event?.id ?? `new-${selected}`}
            initial={editor.event}
            date={selected}
            mobile={mobile}
            onSave={saveOwned}
            onCancel={() => setEditor(null)}
            onDelete={editor.event ? () => deleteOwned(editor.event!.id) : undefined}
          />
        ) : null}

        {selectedEvents.length === 0 ? (
          <p className={cx('mt-2 text-[12px] leading-relaxed', soft)}>
            Nothing on this day. Moodle deadlines and your calendar events appear here as each one is published.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {selectedEvents.map((event) => (
              <li
                key={event.id}
                className={cx(
                  'rounded-[16px] border p-3',
                  mobile ? 'border-[#d0cabd] bg-[#f2efe8]' : 'border-white/8 bg-black/25',
                )}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="mt-1 size-2 shrink-0 rounded-full"
                    style={{ background: kindTone[event.kind] }}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className={cx('text-[10px] font-semibold uppercase tracking-[0.14em]', soft)}>
                      {eventLabel(event.kind)}
                      {' · '}
                      {event.source === 'moodle'
                        ? new Date(event.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : eventTimeLabel(event)}
                      {event.submitted ? ' · submitted' : ''}
                    </p>
                    <p className={cx('mt-0.5 text-[13px] font-semibold leading-snug', ink)}>{event.title}</p>
                    <p className={cx('mt-0.5 truncate text-[11px]', soft)}>
                      {event.source === 'timetable'
                        ? [event.teacher, event.batch ? `Batch ${event.batch}` : ''].filter(Boolean).join(' · ') || 'Timetable'
                        : event.course}
                    </p>
                    {event.source !== 'moodle' && event.location ? (
                      <p className={cx('mt-0.5 flex items-center gap-1 text-[11px]', soft)}>
                        <MapPin className="size-3 shrink-0" />
                        <span className="truncate">{event.location}</span>
                      </p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {event.source === 'local' ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setEditor({
                                event: owned.find((item) => `local:${item.id}` === event.id) ?? null,
                              })
                            }
                            className={cx(
                              'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[10.5px] font-medium',
                              chipCls,
                            )}
                          >
                            <Pencil className="size-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteOwned(event.id.replace(/^local:/, ''))}
                            className={cx(
                              'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[10.5px] font-medium',
                              chipCls,
                              mobile ? 'text-[#e03131]' : 'text-[#f2efe8]',
                            )}
                          >
                            <Trash2 className="size-3" /> Delete
                          </button>
                        </>
                      ) : null}
                      <a
                        href={googleCalendarUrl(event)}
                        target="_blank"
                        rel="noreferrer"
                        className={cx(
                          'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[10.5px] font-medium',
                          chipCls,
                        )}
                      >
                        <CalendarPlus className="size-3" /> Google Calendar
                      </a>
                      {event.url ? (
                        <a
                          href={event.url}
                          target="_blank"
                          rel="noreferrer"
                          className={cx(
                            'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[10.5px] font-medium',
                            chipCls,
                          )}
                        >
                          <ExternalLink className="size-3" /> Moodle
                        </a>
                      ) : null}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={() => snapshot && downloadIcs(snapshot, { timetable, batch })}
          disabled={!snapshot}
          className={cx(
            'mt-3 flex w-full items-center gap-3 rounded-[16px] border px-3.5 py-3 text-left disabled:opacity-40',
            chipCls,
          )}
        >
          <Download className="size-4 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className={cx('block text-[12px] font-semibold', ink)}>Add deadlines and classes to your phone calendar</span>
            <span className={cx('block text-[10.5px]', soft)}>
              .ics file · {(snapshot?.assignments ?? []).filter((item) => item.dueAt).length} deadlines with a 6-hour alarm
              {classCount > 0 ? ` · ${classCount} weekly class${classCount === 1 ? '' : 'es'}` : ''}
            </span>
          </span>
          <CalendarDays className="size-4 shrink-0 opacity-60" />
        </button>

        {events.length === 0 ? (
          <p className={cx('mt-3 flex items-center gap-2 text-[11px]', soft)}>
            <FileText className="size-3.5" /> No dated item yet. Sync after faculty publish the timetable.
          </p>
        ) : null}
      </div>
    </div>
  )
}
