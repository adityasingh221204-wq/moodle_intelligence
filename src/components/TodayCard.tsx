/* Made By Aditya Singh */
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CalendarDays, Clock, GraduationCap, MapPin, TriangleAlert, Upload } from 'lucide-react'

import { cx } from '../lib/cx'
import { classCountdown, formatClock, formatDateDMY, type ClockFormat } from '../lib/clock'
import { dayKey } from '../lib/calendar'
import {
  DAY_NAMES,
  classWhenText,
  filterClasses,
  todaySchedule,
} from '../lib/timetable'
import type { TimetableClass } from '../lib/timetable'
import type { TimetableUploadResult } from '../lib/sheet'
import type { CourseAttendance, MoodleCalendarEvent, SessionStatus } from '../shared/types'
import { courseForSubject } from '../lib/bunk'
import { MARK_STATUS, type MarkChoice } from '../lib/marks'

/*
  "Today" card: the next class, the rest of today's classes, and — once the
  last class is over — the first class of the next day that has any. Dated
  entries from the Moodle calendar sit beside it. Everything comes from the
  uploaded sheet or Moodle; nothing is invented.
*/

const ACCENT = '#e03131'

function themeFor(mobile: boolean) {
  return {
    card: mobile ? 'rounded-[26px] border border-[#0a0a0a] bg-white p-4' : 'glass rounded-[22px] border border-white/8 p-5',
    ink: mobile ? 'text-[#0a0a0a]' : 'text-ink',
    soft: mobile ? 'text-[#56524a]' : 'text-muted',
    faint: mobile ? 'text-[#6f6a60]' : 'text-faint',
    chip: mobile ? 'border-[#0a0a0a] bg-[#f2efe8] text-[#0a0a0a]' : 'border-white/12 bg-white/[0.04] text-body',
    row: mobile ? 'border-[#d0cabd] bg-[#f2efe8]' : 'border-white/8 bg-black/25',
    primary: mobile ? 'bg-[#0a0a0a] text-white' : 'bg-[#e03131] text-[#f2efe8]',
    tint: 'border-[#e03131] bg-[#e03131] text-[#f2efe8]',
    danger: mobile ? 'text-[#e03131]' : 'text-[#f2efe8]',
  }
}

function clockLabel(iso: string, format: ClockFormat = '24'): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return format === '12'
    ? date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
    : date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })
}

export function TodayCard({
  classes,
  batch,
  moodleEvents,
  mobile = false,
  uploading,
  result,
  onFile,
  goCalendar,
  goTimetable,
  clockFormat = '24',
  attendance = [],
  onMark,
}: {
  classes: TimetableClass[]
  batch: string
  moodleEvents: MoodleCalendarEvent[]
  mobile?: boolean
  uploading: boolean
  result: TimetableUploadResult | null
  onFile: (file: File) => Promise<void>
  goCalendar: () => void
  goTimetable: () => void
  clockFormat?: ClockFormat
  attendance?: CourseAttendance[]
  onMark?: (courseId: string, status: SessionStatus, mark: { id: string; date: string; description: string }) => void
}) {
  const theme = themeFor(mobile)
  const [now, setNow] = useState(() => new Date())
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // The clock ticks every second so the current class, minutes left and
    // next-class countdown all follow the same time.
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const schedule = useMemo(() => todaySchedule(classes, batch, now), [classes, batch, now])
  const matching = useMemo(() => filterClasses(classes, batch).length, [classes, batch])
  const hasTimetable = classes.length > 0
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  const todayKey = dayKey(now)
  const tomorrowKey = dayKey(tomorrow)
  const sortedMoodle = useMemo(
    () => [...moodleEvents].sort((a, b) => Date.parse(a.start) - Date.parse(b.start)),
    [moodleEvents],
  )
  const moodleToday = sortedMoodle.filter((event) => dayKey(event.start) === todayKey)
  const moodleTomorrow = sortedMoodle.filter((event) => dayKey(event.start) === tomorrowKey)
  const moodleList = moodleToday.length > 0 ? moodleToday : schedule.next ? [] : moodleTomorrow
  const moodleLabel = moodleToday.length > 0 ? 'From Moodle calendar today' : 'From Moodle calendar tomorrow'

  async function pick(file: File | undefined) {
    if (!file) return
    await onFile(file)
    if (fileRef.current) fileRef.current.value = ''
  }

  const hiddenInput = (
    <input
      ref={fileRef}
      type="file"
      accept=".csv,.tsv,.xlsx,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      className="sr-only"
      onChange={(event) => void pick(event.target.files?.[0])}
      aria-label="Upload timetable sheet"
    />
  )

  const dateLine = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })

  return (
    <section className={cx(theme.card, mobile ? 'mb-3' : 'mb-5')} aria-label="Today's timetable">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className={cx('font-mono text-[10px] uppercase tracking-[0.22em]', theme.faint)}>Today</p>
          <h2 className={cx('mt-1 text-[17px] font-semibold leading-tight', theme.ink)}>{dateLine}</h2>
          <p className={cx('mt-1.5 inline-flex items-baseline gap-2 font-mono tabular-nums', theme.ink)}>
            <span className="text-[20px] font-bold tracking-[0.04em]" suppressHydrationWarning>
              {formatClock(now, clockFormat)}
            </span>
            <span className={cx('text-[11px] font-medium tracking-[0.14em]', theme.soft)} suppressHydrationWarning>
              {formatDateDMY(now)}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {hasTimetable ? (
            <span className={cx('inline-flex h-8 items-center rounded-full border px-2.5 text-[11px] font-bold uppercase tracking-[0.08em]', theme.tint)}>
              Batch {batch || 'All'}
            </span>
          ) : null}
          <button
            type="button"
            onClick={goCalendar}
            className={cx('inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium', theme.chip)}
            aria-label="Open calendar"
          >
            <CalendarDays className="size-3.5" /> Calendar
          </button>
        </div>
      </div>

      {/* No timetable yet */}
      {!hasTimetable ? (
        <div className={cx('mt-3 rounded-[16px] border px-3.5 py-3.5', theme.row)}>
          <p className={cx('text-[13.5px] font-semibold', theme.ink)}>No timetable yet</p>
          <p className={cx('mt-1 text-[11.5px] leading-relaxed', theme.soft)}>
            Upload your weekly timetable sheet (.csv or .xlsx) with your classes, hours, room and teacher. It is read on
            this device, and your next class shows here.
          </p>
          {hiddenInput}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className={cx('inline-flex h-10 items-center gap-2 rounded-full px-4 text-[12.5px] font-semibold disabled:opacity-50', theme.primary)}
            >
              <Upload className="size-3.5" /> {uploading ? 'Reading the sheet…' : 'Upload timetable'}
            </button>
            <button
              type="button"
              onClick={goTimetable}
              className={cx('inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-[12px]', theme.chip)}
            >
              Batch & help <ArrowRight className="size-3.5" />
            </button>
          </div>
          {result ? (
            <UploadFeedback result={result} theme={theme} />
          ) : (
            <p className={cx('mt-2 text-[10.5px] leading-relaxed', theme.soft)}>
              Columns like Day, Start, End, Subject, Teacher, Room, Batch — or a grid with days or periods across the top.
            </p>
          )}
        </div>
      ) : null}

      {/* Timetable exists but nothing matches the chosen batch */}
      {hasTimetable && matching === 0 ? (
        <p className={cx('mt-3 text-[12px] leading-relaxed', theme.soft)}>
          No classes in this timetable match batch <strong className={theme.ink}>{batch}</strong>. Pick your batch in{' '}
          {mobile ? 'You' : 'Tools'} → Upload timetable.
        </p>
      ) : null}

      {/* Next class (or the next day's first class) */}
      {schedule.next ? (
        <div className={cx('mt-3 rounded-[18px] border p-3.5', theme.row)}>
          <div className="flex items-center justify-between gap-2">
            <span className={cx('inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em]', theme.faint)}>
              <span className="size-2 rounded-full" style={{ background: ACCENT }} aria-hidden />
              {schedule.nextIsNow ? 'In class now' : 'Next class'}
              {classCountdown(schedule.next, now) ? (
                <span className="shrink-0 whitespace-nowrap font-bold normal-case tracking-[0.04em] text-[#e03131]">
                  · {classCountdown(schedule.next, now)}
                </span>
              ) : null}
            </span>
            <span className={cx('inline-flex items-center gap-1 font-mono text-[11.5px] font-semibold', theme.ink)}>
              <Clock className="size-3.5" style={{ color: ACCENT }} />
              {classWhenText(schedule.next, clockFormat)}
            </span>
          </div>
          <p className={cx('mt-2 text-[19px] font-semibold leading-tight', theme.ink)}>{schedule.next.subject}</p>
          <div className={cx('mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px]', theme.soft)}>
            {schedule.next.room ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 shrink-0" style={{ color: ACCENT }} /> {schedule.next.room}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 shrink-0 opacity-50" /> Room not given
              </span>
            )}
            {schedule.next.teacher ? (
              <span className="inline-flex items-center gap-1">
                <GraduationCap className="size-3.5 shrink-0" style={{ color: ACCENT }} /> {schedule.next.teacher}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <GraduationCap className="size-3.5 shrink-0 opacity-50" /> Teacher not given
              </span>
            )}
            <span className={cx('rounded-full border px-2 py-0.5 text-[10px] font-bold', theme.tint)}>
              Batch {schedule.next.batch || batch || 'All'}
            </span>
          </div>
          <TodayMarks item={schedule.next} todayKey={todayKey} attendance={attendance} onMark={onMark} mobile={mobile} />
        </div>
      ) : null}

      {schedule.next && schedule.rest.length > 0 ? (
        <div className="mt-3">
          <p className={cx('font-mono text-[10px] uppercase tracking-[0.16em]', theme.faint)}>Later today</p>
          <ul className="mt-1.5 space-y-1.5">
            {schedule.rest.map((item) => (
              <li
                key={item.id}
                className={cx('flex items-start gap-2.5 rounded-[14px] border px-3 py-2', theme.row)}
              >
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full" style={{ background: ACCENT }} aria-hidden />
                <span className={cx('w-[92px] shrink-0 font-mono text-[10.5px]', theme.soft)}>{classWhenText(item, clockFormat)}</span>
                <span className="min-w-0 flex-1">
                  <span className={cx('block truncate text-[12.5px] font-semibold', theme.ink)}>{item.subject}</span>
                  <span className={cx('mt-0.5 block truncate text-[10.5px]', theme.soft)}>
                    {[item.room, item.teacher].filter(Boolean).join(' · ') || 'No room or teacher given'}
                    {item.batch ? ` · ${item.batch}` : ''}
                  </span>
                  <TodayMarks item={item} todayKey={todayKey} attendance={attendance} onMark={onMark} mobile={mobile} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* After the last class: tomorrow's (next day's) first class */}
      {hasTimetable && !schedule.next ? (
        <div className="mt-3">
          {schedule.today.length > 0 ? (
            <p className={cx('text-[11.5px]', theme.soft)}>All of today's classes are over.</p>
          ) : (
            <p className={cx('text-[11.5px]', theme.soft)}>No classes today for batch {batch || 'All'}.</p>
          )}
          {schedule.nextDayFirst ? (
            <div className={cx('mt-2 rounded-[16px] border px-3.5 py-3', theme.row)}>
              <p className={cx('font-mono text-[10px] uppercase tracking-[0.16em]', theme.faint)}>
                {schedule.nextDayLabel} · first class
              </p>
              <div className="mt-1.5 flex items-start gap-2.5">
                <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: ACCENT }} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className={cx('text-[14px] font-semibold leading-snug', theme.ink)}>{schedule.nextDayFirst.subject}</p>
                  <p className={cx('mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px]', theme.soft)}>
                    <span>{classWhenText(schedule.nextDayFirst, clockFormat)}</span>
                    {schedule.nextDayFirst.room ? <span>· {schedule.nextDayFirst.room}</span> : null}
                    {schedule.nextDayFirst.teacher ? <span>· {schedule.nextDayFirst.teacher}</span> : null}
                    <span>· {DAY_NAMES[schedule.nextDayFirst.day]}</span>
                  </p>
                </div>
              </div>
            </div>
          ) : matching > 0 ? (
            <p className={cx('mt-1 text-[11.5px]', theme.soft)}>No other classes are on the timetable for this batch.</p>
          ) : null}
        </div>
      ) : null}

      {/* Dated entries from the Moodle calendar */}
      {moodleList.length > 0 ? (
        <div className={cx('mt-3 border-t pt-3', mobile ? 'border-[#d0cabd]' : 'border-white/8')}>
          <p className={cx('font-mono text-[10px] uppercase tracking-[0.16em]', theme.faint)}>{moodleLabel}</p>
          <ul className="mt-1.5 space-y-1.5">
            {moodleList.map((event) => (
              <li key={`${event.id}@${event.start}`} className="flex items-start gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full" style={{ background: '#e03131' }} aria-hidden />
                <span className={cx('w-[76px] shrink-0 font-mono text-[11px]', theme.soft)}>
                  {event.allDay ? 'All day' : clockLabel(event.start, clockFormat)}
                </span>
                <span className="min-w-0 flex-1">
                  {event.url ? (
                    <a
                      href={event.url}
                      target="_blank"
                      rel="noreferrer"
                      className={cx('block truncate text-[12.5px] font-semibold hover:underline', theme.ink)}
                    >
                      {event.title}
                    </a>
                  ) : (
                    <span className={cx('block truncate text-[12.5px] font-semibold', theme.ink)}>{event.title}</span>
                  )}
                  <span className={cx('mt-0.5 block truncate text-[10.5px]', theme.soft)}>
                    {[event.courseName, event.location].filter(Boolean).join(' · ') || 'Moodle calendar'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {hasTimetable && result ? <UploadFeedback result={result} theme={theme} /> : null}
    </section>
  )
}

function UploadFeedback({ result, theme }: { result: TimetableUploadResult; theme: ReturnType<typeof themeFor> }) {
  if (result.ok) return null
  return (
    <div className={cx('mt-3 rounded-[14px] border px-3 py-2.5', theme.row)}>
      <p className={cx('flex items-start gap-2 text-[11.5px] leading-relaxed', theme.danger)}>
        <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
        <span>
          Could not read “{result.fileName}”:
          {result.errors.map((message, index) => (
            <span key={index} className="mt-1 block">
              · {message}
            </span>
          ))}
        </span>
      </p>
    </div>
  )
}

/** Per-class attended / bunked / cancelled marks. Updates the shared attendance snapshot live. */
function TodayMarks({
  item,
  todayKey,
  attendance,
  onMark,
  mobile,
}: {
  item: TimetableClass
  todayKey: string
  attendance: CourseAttendance[]
  onMark?: (courseId: string, status: SessionStatus, mark: { id: string; date: string; description: string }) => void
  mobile: boolean
}) {
  if (!onMark) return null
  const course = courseForSubject(item.subject, attendance)
  if (!course) return null
  const prefix = `mark:${course.courseId}:${todayKey}:${item.id}`
  const current = course.sessions.find((session) => session.id.startsWith(prefix))?.status ?? null
  const apply = (choice: MarkChoice) => {
    onMark(course.courseId, MARK_STATUS[choice], {
      id: prefix,
      date: `${todayKey}T${item.start || '12:00'}:00`,
      description: `${item.subject}${item.start ? ` · ${item.start}` : ''}`,
    })
  }
  const choices: Array<{ choice: MarkChoice; label: string }> = [
    { choice: 'attended', label: 'Attended' },
    { choice: 'bunked', label: 'Bunked' },
    { choice: 'cancelled', label: 'Cancelled' },
  ]
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-label={`Mark ${item.subject}`}>
      {choices.map(({ choice, label }) => {
        const active = current === MARK_STATUS[choice]
        const tone =
          choice === 'attended'
            ? active
              ? 'border-transparent bg-[#0a0a0a] text-[#f2efe8]'
              : mobile
                ? 'border-[#0a0a0a] bg-[#f2efe8] text-[#0a0a0a]'
                : 'border-white/15 bg-white/[0.04] text-body'
            : choice === 'bunked'
              ? active
                ? 'border-transparent bg-[#e03131] text-[#f2efe8]'
                : mobile
                  ? 'border-[#0a0a0a] bg-[#f2efe8] text-[#0a0a0a]'
                  : 'border-white/15 bg-white/[0.04] text-body'
              : active
                ? 'border-transparent bg-[#56524a] text-[#f2efe8]'
                : mobile
                  ? 'border-[#0a0a0a] bg-[#f2efe8] text-[#0a0a0a]'
                  : 'border-white/15 bg-white/[0.04] text-body'
        return (
          <button
            key={choice}
            type="button"
            onClick={() => apply(choice)}
            aria-pressed={active}
            className={`inline-flex h-7 items-center rounded-full border px-2.5 text-[10px] font-semibold transition-colors ${tone}`}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}

export const TODAY_CLASS_COLOUR = ACCENT
