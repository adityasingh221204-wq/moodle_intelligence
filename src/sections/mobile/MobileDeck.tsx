import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BellOff,
  BellRing,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileText,
  Inbox,
  LogIn,
  LogOut,
  Megaphone,
  Pencil,
  Radio,
  RefreshCw,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  TriangleAlert,
  User,
} from 'lucide-react'

import type { Assignment, CourseAttendance, MoodleSnapshot, SessionState } from '../../shared/types'
import { aggregate, formatPercent, statsFor, thresholdLabel } from '../../shared/attendance'
import type { AttendanceStats } from '../../shared/attendance'
import type { CalendarEventDto, CalendarFeedResponse } from '../../lib/api'
import type { Prefs } from '../../lib/diff'
import { urgencyQueue } from '../../lib/diff'
import { eventTimeLabel, eventsFromFeed, nextCalendarEvent } from '../../lib/calendar'
import { CalendarSync } from '../../components/CalendarSync'
import { TimetableUpload } from '../../components/TimetableUpload'
import type { TimetablePanelProps } from '../../components/TimetableUpload'
import { TodayCard } from '../../components/TodayCard'
import type { Profile } from '../../lib/profile'
import { displayNameOf, initialsOf } from '../../lib/profile'
import { CalendarPanel } from '../../components/CalendarPanel'
import { MoodleHub } from '../../components/MoodleHub'
import { openNotificationSettings } from '../../lib/notify'
import { cx } from '../../lib/cx'

/*
  The phone app screen. Deliberately not the website: paper surfaces, chunky
  cards, a bottom bar and a big printed number instead of the obsidian glass
  deck. Same live data, same Worker API, different shape for a thumb.
*/

type Tab = 'home' | 'work' | 'calendar' | 'updates' | 'you'

export interface MobileDeckProps {
  session: (SessionState & { vault: 'secret' | 'fallback' }) | null
  data: MoodleSnapshot | null
  status: 'loading' | 'idle' | 'syncing' | 'error'
  error: string | null
  target: number
  privacy: boolean
  unread: number
  lastSync: string | null
  offline: boolean
  onSignIn: () => void
  onSignOut: () => void
  onSync: () => void
  onPrivacy: () => void
  onBell: () => void
  onCourse: (course: CourseAttendance) => void
  onTarget: (value: number) => void
  onClearCache: () => void
  onAndroid: () => void
  onRetry: () => void
  onFocus: (assignment: Assignment) => void
  profile: Profile
  onEditProfile: () => void
  prefs: Prefs
  onPrefs: (prefs: Prefs) => void
  permission: NotificationPermission | 'unsupported'
  onAskPermission: () => void
  calendarFeed: CalendarFeedResponse | null
  calendarLoading: boolean
  calendarSaving: boolean
  calendarError: string | null
  onSaveCalendar: (url: string) => Promise<boolean>
  onRemoveCalendar: () => Promise<void>
  onRefreshCalendar: () => void
  timetablePanel: TimetablePanelProps
}

const paper = 'bg-[#F4F1E8]'
const card = 'rounded-[26px] border border-[#E1DBCD] bg-white'
const ink = 'text-[#14130F]'
const soft = 'text-[#6E6A5E]'

const tabBar: { key: Tab; label: string; icon: typeof Inbox }[] = [
  { key: 'home', label: 'Home', icon: Inbox },
  { key: 'work', label: 'Work', icon: CalendarClock },
  { key: 'calendar', label: 'Dates', icon: CalendarDays },
  { key: 'updates', label: 'Updates', icon: Megaphone },
  { key: 'you', label: 'You', icon: User },
]

function toneFor(percent: number | null, target: number) {
  if (percent === null) return { text: '#6E6A5E', chip: 'bg-[#EDE8DA] text-[#6E6A5E]', bar: '#B9B2A0', label: 'No data' }
  if (percent >= target * 100) return { text: '#155E43', chip: 'bg-[#DFF5E6] text-[#155E43]', bar: '#18A06F', label: 'Safe' }
  if (percent >= target * 100 - 8) return { text: '#8A4B08', chip: 'bg-[#FFEBC7] text-[#8A4B08]', bar: '#F2A93B', label: 'Watch' }
  return { text: '#9A2A16', chip: 'bg-[#FFE0D8] text-[#9A2A16]', bar: '#FF5E3A', label: 'At risk' }
}

export function MobileDeck(props: MobileDeckProps) {
  const [tab, setTab] = useState<Tab>('home')
  const { session, data, status, privacy, target } = props
  const signedIn = Boolean(session?.authenticated)

  const attendance = data?.attendance ?? []
  const totals = useMemo(() => aggregate(attendance, target), [attendance, target])
  const courses = useMemo(
    () => attendance.map((course) => ({ course, stats: statsFor(course, target) })).sort((a, b) => (a.stats.percent ?? 101) - (b.stats.percent ?? 101)),
    [attendance, target],
  )

  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })
  const greeting = displayNameOf(props.profile, session).split(' ')[0]

  // The phone app is light; the site is obsidian. Keep the system bar in step.
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    const previous = meta?.getAttribute('content') ?? null
    meta?.setAttribute('content', '#F4F1E8')
    return () => {
      if (previous) meta?.setAttribute('content', previous)
    }
  }, [])

  return (
    <div className={cx('min-h-[100svh] font-sans', paper, privacy && 'privacy-on')}>
      <div className="mx-auto flex min-h-[100svh] w-full max-w-[520px] flex-col pb-[calc(96px+env(safe-area-inset-bottom))]">
        <header className="flex items-center gap-2.5 px-5 pt-[calc(14px+env(safe-area-inset-top))]">
          <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[#14130F] text-[10px] font-bold tracking-wide text-[#D8FF4F]">
            SIT
          </span>
          <div className="min-w-0 flex-1">
            <p className={cx('truncate text-[15px] font-semibold leading-tight', ink)}>
              {greeting || 'Your deck'}
            </p>
            <p className={cx('truncate text-[11.5px] leading-tight', soft)}>{today}</p>
          </div>
          <button
            type="button"
            onClick={props.onSync}
            disabled={!signedIn || status === 'syncing'}
            aria-label="Sync now"
            className="grid size-10 place-items-center rounded-full border border-[#E1DBCD] bg-white text-[#14130F] disabled:opacity-40"
          >
            <RefreshCw className={cx('size-4', status === 'syncing' && 'animate-spin')} />
          </button>
          <button
            type="button"
            onClick={props.onBell}
            aria-label={`Alerts, ${props.unread} unread`}
            className="relative grid size-10 place-items-center rounded-full border border-[#E1DBCD] bg-white text-[#14130F]"
          >
            <Bell className="size-4" />
            {props.unread > 0 ? (
              <span className="absolute -right-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-[#FF5E3A] px-1 text-[10px] font-bold text-white">
                {props.unread > 9 ? '9+' : props.unread}
              </span>
            ) : null}
          </button>
        </header>

        <AnimatePresence mode="wait" initial={false}>
          <motion.main
            key={tab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 px-5 pt-4"
          >
            {tab === 'home' ? (
              <Home
                signedIn={signedIn}
                loading={status === 'loading'}
                data={data}
                totals={totals}
                courses={courses}
                target={target}
                lastSync={props.lastSync}
                offline={props.offline}
                error={props.error}
                onSignIn={props.onSignIn}
                onCourse={props.onCourse}
                onSync={props.onSync}
                onRetry={props.onRetry}
                onFocus={props.onFocus}
                goWork={() => setTab('work')}
                calendarEvents={props.calendarFeed?.events ?? []}
                goCalendar={() => setTab('calendar')}
                timetablePanel={props.timetablePanel}
                goYou={() => setTab('you')}
              />
            ) : null}

            {tab === 'work' ? <Work assignments={data?.assignments ?? []} onFocus={props.onFocus} /> : null}

            {tab === 'calendar' ? (
              <CalendarPanel
                snapshot={data}
                mobile
                feed={props.calendarFeed?.events ?? []}
                timetable={props.timetablePanel.store.classes}
                batch={props.timetablePanel.store.batch}
              />
            ) : null}

            {tab === 'updates' ? (
              <Updates announcements={data?.announcements ?? []} resources={data?.resources ?? []} />
            ) : null}

            {tab === 'you' ? (
              <You
                session={session}
                target={target}
                onTarget={props.onTarget}
                privacy={privacy}
                onPrivacy={props.onPrivacy}
                signedIn={signedIn}
                onSignIn={props.onSignIn}
                onSignOut={props.onSignOut}
                onSync={props.onSync}
                onClearCache={props.onClearCache}
                onAndroid={props.onAndroid}
                lastSync={props.lastSync}
                warnings={data?.warnings.length ?? 0}
                vault={session?.vault ?? 'fallback'}
                profile={props.profile}
                onEditProfile={props.onEditProfile}
                prefs={props.prefs}
                onPrefs={props.onPrefs}
                permission={props.permission}
                onAskPermission={props.onAskPermission}
                baseUrl={data?.baseUrl ?? 'https://lms.sitpune.edu.in'}
                calendarFeed={props.calendarFeed}
                calendarLoading={props.calendarLoading}
                calendarSaving={props.calendarSaving}
                calendarError={props.calendarError}
                onSaveCalendar={props.onSaveCalendar}
                onRemoveCalendar={props.onRemoveCalendar}
                onRefreshCalendar={props.onRefreshCalendar}
                timetablePanel={props.timetablePanel}
              />
            ) : null}
          </motion.main>
        </AnimatePresence>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E1DBCD] bg-[#F4F1E8]/95 backdrop-blur-xl"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="mx-auto flex w-full max-w-[520px] items-stretch gap-1 px-3 py-2">
          {tabBar.map(({ key, label, icon: Icon }) => {
            const active = tab === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'relative flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-[18px] text-[11px] transition-colors',
                  active ? 'bg-[#14130F] text-white' : 'text-[#6E6A5E]',
                )}
              >
                <Icon className="size-[19px]" strokeWidth={active ? 2.2 : 1.8} />
                {label}
                {key === 'work' && urgencyQueue(data?.assignments ?? []).length > 0 ? (
                  <span className="absolute right-3 top-2.5 size-1.5 rounded-full bg-[#FF5E3A]" />
                ) : null}
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

/* ------------------------------- home ------------------------------- */

function Home({
  signedIn,
  loading,
  data,
  totals,
  courses,
  target,
  lastSync,
  offline,
  error,
  onSignIn,
  onCourse,
  onSync,
  onRetry,
  onFocus,
  goWork,
  calendarEvents,
  goCalendar,
  timetablePanel,
  goYou,
}: {
  signedIn: boolean
  loading: boolean
  data: MoodleSnapshot | null
  totals: ReturnType<typeof aggregate>
  courses: { course: CourseAttendance; stats: AttendanceStats }[]
  target: number
  lastSync: string | null
  offline: boolean
  error: string | null
  onSignIn: () => void
  onCourse: (course: CourseAttendance) => void
  onSync: () => void
  onRetry: () => void
  onFocus: (assignment: Assignment) => void
  goWork: () => void
  calendarEvents: CalendarEventDto[]
  goCalendar: () => void
  timetablePanel: TimetablePanelProps
  goYou: () => void
}) {
  if (loading) {
    return (
      <div className="space-y-3">
        <div className="h-56 animate-pulse rounded-[26px] bg-[#EAE5D8]" />
        <div className="h-20 animate-pulse rounded-[26px] bg-[#EAE5D8]" />
        <div className="h-20 animate-pulse rounded-[26px] bg-[#EAE5D8]" />
      </div>
    )
  }

  if (!signedIn && !data) {
    return (
      <div className="pt-6">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E1DBCD] bg-white px-3 py-1.5 text-[11px] font-medium text-[#14130F]">
          <ShieldCheck className="size-3.5" /> No sample data, ever
        </span>
        <h1 className="mt-5 text-[40px] font-semibold leading-[0.95] tracking-[-0.03em] text-[#14130F]">
          Your attendance,
          <br />
          <span className="font-display text-[46px] italic font-normal tracking-[-0.01em]">without the guesswork.</span>
        </h1>
        <p className="mt-4 max-w-[34ch] text-[15px] leading-relaxed text-[#6E6A5E]">
          Sign in to the SIT Moodle portal once. The app reads your real classes, deadlines and notices, then tells you
          how many you can still miss.
        </p>

        <button
          type="button"
          onClick={onSignIn}
          className="mt-7 flex h-14 w-full items-center justify-center gap-2 rounded-[20px] bg-[#14130F] text-[15.5px] font-semibold text-white active:scale-[0.99]"
        >
          <LogIn className="size-5" /> Connect Moodle
        </button>

        <div className="mt-6 grid gap-2.5">
          {[
            { icon: CheckCircle2, title: 'Live session', body: 'The login hits lms.sitpune.edu.in, not a demo.' },
            { icon: SlidersHorizontal, title: 'Your own margin', body: 'Set 75% or any target, and see the bunks you have left.' },
            { icon: Eye, title: 'Private by default', body: 'The session is sealed on the server, not kept in a database.' },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex gap-3 rounded-[20px] border border-[#E1DBCD] bg-white p-4">
              <Icon className="mt-0.5 size-[18px] shrink-0 text-[#4B31E8]" />
              <div>
                <p className="text-[14px] font-semibold text-[#14130F]">{title}</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#6E6A5E]">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="pt-4">
        <div className={cx(card, 'p-5')}>
          <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#6E6A5E]">Waiting for the first scan</p>
          <p className="mt-2 text-[15px] leading-relaxed text-[#14130F]">
            You are signed in, but no snapshot has arrived yet. Run a scan to pull your courses.
          </p>
          <button
            type="button"
            onClick={onSync}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-[18px] bg-[#14130F] text-[14.5px] font-semibold text-white"
          >
            <RefreshCw className="size-4" /> Scan Moodle now
          </button>
        </div>
      </div>
    )
  }

  const percent = totals.percent
  const sessions = data.attendance
    .flatMap((course) => course.sessions.map((session) => ({ id: `${course.courseId}:${session.id}`, status: session.status, date: session.date })))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(-42)

  const upcoming = urgencyQueue(data.assignments).slice(0, 2)
  const nextEvent = nextCalendarEvent(eventsFromFeed(calendarEvents))

  return (
    <div className="space-y-3">
      {offline ? (
        <button
          type="button"
          onClick={onSignIn}
          className="flex w-full items-center gap-2 rounded-[18px] bg-[#FFEBC7] px-4 py-3 text-left text-[12.5px] leading-snug text-[#6B3C05]"
        >
          <TriangleAlert className="size-4 shrink-0" />
          Offline copy. Tap to sign in and refresh from Moodle.
        </button>
      ) : null}

      {error ? (
        <div className="flex items-center gap-2 rounded-[18px] bg-[#FFE0D8] px-4 py-3 text-[12.5px] text-[#9A2A16]">
          <TriangleAlert className="size-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={onRetry} className="font-semibold underline">
            Retry
          </button>
        </div>
      ) : null}

      <TodayCard
        classes={timetablePanel.store.classes}
        batch={timetablePanel.store.batch}
        moodleEvents={data.calendarEvents ?? []}
        mobile
        uploading={timetablePanel.uploading}
        result={timetablePanel.result}
        onFile={timetablePanel.onFile}
        goCalendar={goCalendar}
        goTimetable={goYou}
      />

      <section className="relative overflow-hidden rounded-[30px] bg-[#14130F] p-5 text-white">
        <div className="flex items-start justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/55">Attendance</p>
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-medium text-white/70">
            target {thresholdLabel(target)}
          </span>
        </div>

        <div className="mt-1 flex items-end gap-1">
          <span className="font-display text-[68px] leading-[0.9] tracking-[-0.03em] text-[#D8FF4F]">
            {percent === null ? '—' : percent.toFixed(0)}
          </span>
          <span className="mb-2 font-display text-[26px] leading-none text-[#D8FF4F]/80">%</span>
        </div>
        <p className="mt-1 text-[12.5px] text-white/60">
          {totals.attended} of {totals.total} marked classes
          {totals.officialPercent !== null ? ` · portal says ${formatPercent(totals.officialPercent)}` : ''}
        </p>

        <div className="mt-4 flex flex-wrap gap-[5px]" aria-hidden>
          {sessions.length === 0 ? <span className="text-[12px] text-white/50">No session rows yet.</span> : null}
          {sessions.map((session) => (
            <span
              key={session.id}
              className="size-[9px] rounded-[3px]"
              style={{
                background:
                  session.status === 'present'
                    ? '#D8FF4F'
                    : session.status === 'late'
                      ? '#7FD8FF'
                      : session.status === 'absent'
                        ? '#FF5E3A'
                        : session.status === 'excused'
                          ? '#9F8CFF'
                          : 'rgba(255,255,255,0.16)',
              }}
            />
          ))}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-[20px] bg-[#D8FF4F] px-4 py-3 text-[#14130F]">
            <p className="text-[34px] font-semibold leading-none">{totals.safeBunks}</p>
            <p className="mt-1 text-[11.5px] font-medium leading-tight">safe bunks left</p>
          </div>
          <div className="rounded-[20px] bg-white/10 px-4 py-3">
            <p className="text-[34px] font-semibold leading-none text-white">{totals.mustAttend}</p>
            <p className="mt-1 text-[11.5px] font-medium leading-tight text-white/65">classes to attend</p>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-between px-1 pt-2">
        <h2 className={cx('text-[16px] font-semibold', ink)}>Your courses</h2>
        <span className={cx('text-[12px]', soft)}>{data.courses.length} this term</span>
      </div>

      {courses.length === 0 ? (
        <div className={cx(card, 'p-5 text-[13.5px] leading-relaxed ' + soft)}>
          The attendance plugin returned no courses for this session. Open Moodle in a browser and check that the
          Attendance block is visible on your dashboard.
        </div>
      ) : (
        <div className="space-y-2.5">
          {courses.map(({ course, stats }) => {
            const t = toneFor(stats.percent, target)
            return (
              <button
                key={course.courseId}
                type="button"
                onClick={() => onCourse(course)}
                className={cx(card, 'w-full p-4 text-left active:scale-[0.995]')}
              >
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className={cx('truncate text-[14.5px] font-semibold leading-snug', ink)}>{course.courseName}</p>
                    <p className={cx('mt-0.5 text-[11.5px]', soft)}>
                      {stats.attended}/{stats.total} attended
                      {stats.pending > 0 ? ` · ${stats.pending} unmarked` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[20px] font-semibold leading-none private" style={{ color: t.text }}>
                      {formatPercent(stats.percent, 0)}
                    </p>
                    <span className={cx('mt-1 inline-block rounded-full px-2 py-0.5 text-[10.5px] font-semibold', t.chip)}>
                      {t.label}
                    </span>
                  </div>
                </div>
                <div className="mt-3 h-[7px] overflow-hidden rounded-full bg-[#EFEADC]">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.min(100, stats.percent ?? 0)}%`, background: t.bar }}
                  />
                </div>
                <div className={cx('mt-2 flex items-center justify-between text-[11.5px]', soft)}>
                  <span>
                    {stats.safeBunks > 0
                      ? `Can miss ${stats.safeBunks}`
                      : `Attend ${stats.mustAttend} to recover`}
                  </span>
                  <ArrowUpRight className="size-3.5" />
                </div>
              </button>
            )
          })}
        </div>
      )}

      {upcoming.length > 0 ? (
        <>
          <div className="flex items-center justify-between px-1 pt-4">
            <h2 className={cx('text-[16px] font-semibold', ink)}>Next due</h2>
            <button type="button" onClick={goWork} className="flex items-center gap-1 text-[12px] font-semibold text-[#4B31E8]">
              All work <ArrowRight className="size-3.5" />
            </button>
          </div>
          <div className="space-y-2.5">
            {upcoming.map(({ assignment, hoursLeft }) => (
              <DeadlineCard
                key={assignment.id}
                assignment={assignment}
                hoursLeft={hoursLeft}
                onFocus={() => onFocus(assignment)}
              />
            ))}
          </div>
        </>
      ) : null}

      {nextEvent ? (
        <button
          type="button"
          onClick={goCalendar}
          className={cx(card, 'flex w-full items-center gap-3 p-4 text-left active:scale-[0.995]')}
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[#E8EEFF] text-[#2D6BF0]">
            <CalendarDays className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6E6A5E]">
              Next on calendar · {new Date(nextEvent.at).toLocaleDateString([], { day: 'numeric', month: 'short' })},{' '}
              {eventTimeLabel(nextEvent)}
            </span>
            <span className={cx('mt-1 block truncate text-[14px] font-semibold', ink)}>{nextEvent.title}</span>
            <span className={cx('mt-0.5 block truncate text-[11.5px]', soft)}>
              {nextEvent.location || nextEvent.course}
            </span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-[#B9B2A0]" />
        </button>
      ) : null}

      <p className={cx('px-1 pt-3 text-center text-[11px]', soft)}>
        {lastSync ? `Synced ${new Date(lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Not synced yet'}
        {' · '}
        {data.warnings.length > 0 ? `${data.warnings.length} parser warning${data.warnings.length === 1 ? '' : 's'}` : 'all pages read'}
      </p>
    </div>
  )
}

function DeadlineCard({
  assignment,
  hoursLeft,
  onFocus,
}: {
  assignment: Assignment
  /** Hours until the deadline, or null when Moodle prints no due date. */
  hoursLeft: number | null
  onFocus: () => void
}) {
  const urgent = hoursLeft !== null && hoursLeft <= 24
  return (
    <button
      type="button"
      onClick={onFocus}
      className={cx('relative w-full overflow-hidden rounded-[22px] border p-4 text-left active:scale-[0.995]', urgent ? 'border-[#FF5E3A]/40 bg-[#FFF3EF]' : 'border-[#E1DBCD] bg-white')}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={cx('truncate text-[10.5px] font-semibold uppercase tracking-[0.14em]', urgent ? 'text-[#9A2A16]' : 'text-[#6E6A5E]')}>
            {hoursLeft === null
              ? `No date · ${assignment.courseName}`
              : hoursLeft < 0
                ? `Overdue · ${assignment.courseName}`
                : hoursLeft < 1
                  ? `Under an hour · ${assignment.courseName}`
                  : `${Math.round(hoursLeft)}h left · ${assignment.courseName}`}
          </p>
          <p className={cx('mt-1 line-clamp-2 text-[14px] font-semibold leading-snug', ink)}>{assignment.name}</p>
          <p className={cx('mt-1 text-[11.5px]', soft)}>
            {assignment.dueAt
              ? new Date(assignment.dueAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
              : 'Moodle shows no due date'}
          </p>
        </div>
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#14130F] text-white">
          <ArrowUpRight className="size-4" />
        </span>
      </div>
    </button>
  )
}

/* ------------------------------- work ------------------------------- */

function Work({ assignments, onFocus }: { assignments: Assignment[]; onFocus: (assignment: Assignment) => void }) {
  const groups = useMemo(() => {
    const now = Date.now()
    const sorted = [...assignments].sort((a, b) => (a.dueAt ? new Date(a.dueAt).getTime() : Infinity) - (b.dueAt ? new Date(b.dueAt).getTime() : Infinity))
    return [
      {
        key: 'overdue',
        title: 'Overdue',
        rows: sorted.filter((a) => a.dueAt && new Date(a.dueAt).getTime() < now && a.status !== 'submitted' && a.status !== 'graded'),
      },
      {
        key: 'soon',
        title: 'Next 7 days',
        rows: sorted.filter((a) => a.dueAt && new Date(a.dueAt).getTime() >= now && new Date(a.dueAt).getTime() < now + 7 * 864e5),
      },
      {
        key: 'later',
        title: 'Later',
        rows: sorted.filter((a) => !a.dueAt || new Date(a.dueAt).getTime() >= now + 7 * 864e5),
      },
    ].filter((group) => group.rows.length > 0)
  }, [assignments])

  if (assignments.length === 0) {
    return <EmptyBlock icon={CalendarClock} title="No tasks yet" body="Assignments and quizzes from Moodle show up here after the first scan." />
  }

  return (
    <div className="space-y-5">
      <h1 className={cx('text-[28px] font-semibold leading-tight tracking-[-0.02em]', ink)}>Work</h1>
      {groups.map((group) => (
        <section key={group.key} className="space-y-2.5">
          <div className="flex items-center gap-2">
            <h2 className={cx('text-[13px] font-semibold uppercase tracking-[0.12em]', soft)}>{group.title}</h2>
            <span className="rounded-full bg-[#14130F] px-1.5 py-0.5 text-[10px] font-semibold text-white">{group.rows.length}</span>
          </div>
          {group.rows.map((assignment) => (
            <DeadlineCard
              key={assignment.id}
              assignment={assignment}
              hoursLeft={
                assignment.dueAt
                  ? Math.round((new Date(assignment.dueAt).getTime() - Date.now()) / 3_600_000)
                  : null
              }
              onFocus={() => onFocus(assignment)}
            />
          ))}
        </section>
      ))}
    </div>
  )
}

/* ------------------------------ updates ----------------------------- */

function Updates({
  announcements,
  resources,
}: {
  announcements: MoodleSnapshot['announcements']
  resources: MoodleSnapshot['resources']
}) {
  const [tab, setTab] = useState<'notices' | 'files'>('notices')

  return (
    <div className="space-y-4">
      <h1 className={cx('text-[28px] font-semibold leading-tight tracking-[-0.02em]', ink)}>Updates</h1>

      <div className="flex rounded-full bg-[#EAE5D8] p-1">
        {(['notices', 'files'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cx(
              'h-9 flex-1 rounded-full text-[13px] font-semibold capitalize transition-colors',
              tab === key ? 'bg-white text-[#14130F] shadow-sm' : 'text-[#6E6A5E]',
            )}
          >
            {key} ({key === 'notices' ? announcements.length : resources.length})
          </button>
        ))}
      </div>

      {tab === 'notices' ? (
        announcements.length === 0 ? (
          <EmptyBlock icon={Megaphone} title="No notices" body="Course announcements appear here after a scan." />
        ) : (
          <div className="space-y-2.5">
            {announcements.map((item) => (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className={cx(card, 'block p-4 active:scale-[0.995]')}
              >
                <p className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4B31E8]">{item.courseName}</p>
                <p className={cx('mt-1.5 text-[14.5px] font-semibold leading-snug', ink)}>{item.title}</p>
                {item.excerpt ? <p className={cx('mt-1 line-clamp-3 text-[12.5px] leading-relaxed', soft)}>{item.excerpt}</p> : null}
                <p className={cx('mt-2 text-[11px]', soft)}>
                  {item.postedAt ? new Date(item.postedAt).toLocaleDateString([], { day: 'numeric', month: 'short' }) : 'No date'}
                  {item.author ? ` · ${item.author}` : ''}
                </p>
              </a>
            ))}
          </div>
        )
      ) : resources.length === 0 ? (
        <EmptyBlock icon={FileText} title="No files" body="Slides and PDFs posted in your courses appear here." />
      ) : (
        <div className="space-y-2">
          {resources.map((item) => (
            <a
              key={item.id}
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 rounded-[20px] border border-[#E1DBCD] bg-white p-3.5"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[#EFEADC] text-[#14130F]">
                <FileText className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={cx('block truncate text-[13.5px] font-semibold', ink)}>{item.name}</span>
                <span className={cx('block truncate text-[11.5px]', soft)}>
                  {item.kind} · {item.courseName}
                </span>
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-[#6E6A5E]" />
            </a>
          ))}
        </div>
      )}
    </div>
  )
}

/* -------------------------------- you ------------------------------- */

function You({
  session,
  target,
  onTarget,
  privacy,
  onPrivacy,
  signedIn,
  onSignIn,
  onSignOut,
  onSync,
  onClearCache,
  onAndroid,
  lastSync,
  warnings,
  vault,
  profile,
  onEditProfile,
  prefs,
  onPrefs,
  permission,
  onAskPermission,
  baseUrl,
  calendarFeed,
  calendarLoading,
  calendarSaving,
  calendarError,
  onSaveCalendar,
  onRemoveCalendar,
  onRefreshCalendar,
  timetablePanel,
}: {
  session: (SessionState & { vault: 'secret' | 'fallback' }) | null
  target: number
  onTarget: (value: number) => void
  privacy: boolean
  onPrivacy: () => void
  signedIn: boolean
  onSignIn: () => void
  onSignOut: () => void
  onSync: () => void
  onClearCache: () => void
  onAndroid: () => void
  lastSync: string | null
  warnings: number
  vault: 'secret' | 'fallback'
  profile: Profile
  onEditProfile: () => void
  prefs: Prefs
  onPrefs: (prefs: Prefs) => void
  permission: NotificationPermission | 'unsupported'
  onAskPermission: () => void
  baseUrl: string
  calendarFeed: CalendarFeedResponse | null
  calendarLoading: boolean
  calendarSaving: boolean
  calendarError: string | null
  onSaveCalendar: (url: string) => Promise<boolean>
  onRemoveCalendar: () => Promise<void>
  onRefreshCalendar: () => void
  timetablePanel: TimetablePanelProps
}) {
  const name = displayNameOf(profile, session)
  return (
    <div className="space-y-4">
      <h1 className={cx('text-[28px] font-semibold leading-tight tracking-[-0.02em]', ink)}>You</h1>

      <div className={cx(card, 'p-4')}>
        <div className="flex items-center gap-3.5">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#14130F] text-[15px] font-semibold text-[#D8FF4F]">
            {initialsOf(name) || '?'}
          </span>
          <div className="min-w-0 flex-1">
            <p className={cx('truncate text-[15px] font-semibold', ink)}>{name || 'Not signed in'}</p>
            <p className={cx('truncate text-[12px]', soft)}>
              {[profile.programme, profile.batch].filter(Boolean).join(' · ') ||
                (session?.username ? `${session.username}` : 'Connect your Moodle account')}
            </p>
          </div>
        </div>
        {session?.authenticated ? (
          <button
            type="button"
            onClick={onEditProfile}
            className="mt-3.5 flex h-10 w-full items-center justify-center gap-2 rounded-[14px] border border-[#E1DBCD] bg-[#FBFAF4] text-[13px] font-semibold text-[#14130F]"
          >
            <Pencil className="size-3.5" /> Edit profile
          </button>
        ) : null}
      </div>

      <section className={cx(card, 'p-4')}>
        <div className="flex items-center gap-3">
          <span
            className={cx(
              'grid size-9 shrink-0 place-items-center rounded-[12px]',
              prefs.live && permission === 'granted' ? 'bg-[#DFF5E6] text-[#155E43]' : 'bg-[#EFEADC] text-[#6E6A5E]',
            )}
          >
            <Radio className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className={cx('text-[13.5px] font-semibold', ink)}>Realtime alerts</p>
            <p className={cx('mt-0.5 text-[11px] leading-snug', soft)}>
              {permission === 'unsupported'
                ? 'This device cannot show alerts.'
                : permission === 'denied'
                  ? 'Phone notifications are off for this app.'
                  : permission === 'granted'
                    ? prefs.live
                      ? 'On · portal checked every minute'
                      : 'Off · new alerts stay in the inbox'
                    : 'Allow notifications to get alerts on your phone.'}
            </p>
          </div>
          <Switch checked={prefs.live} onChange={(value) => onPrefs({ ...prefs, live: value })} label="Realtime alerts" />
        </div>
        {permission === 'denied' ? (
          <div className="mt-3 rounded-[14px] bg-[#FFE0D8] px-3.5 py-2.5">
            <p className="flex items-start gap-2 text-[12px] font-semibold text-[#9A2A16]">
              <BellOff className="mt-0.5 size-3.5 shrink-0" /> Phone notifications are off for this app
            </p>
            <p className="mt-1 text-[11px] leading-snug text-[#9A2A16]/85">
              Alerts still show in the in-app list. To get them on your phone, turn on “Allow notifications” for SIT
              Intelligence in phone settings.
            </p>
            <button
              type="button"
              onClick={() => void openNotificationSettings()}
              className="mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-[14px] bg-[#14130F] text-[12.5px] font-semibold text-white"
            >
              <Settings2 className="size-3.5" /> Open notification settings
            </button>
          </div>
        ) : prefs.live && permission !== 'granted' && permission !== 'unsupported' ? (
          <button
            type="button"
            onClick={onAskPermission}
            className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-[14px] bg-[#14130F] text-[12.5px] font-semibold text-white"
          >
            <BellRing className="size-3.5" /> Allow notifications
          </button>
        ) : null}
        <div className="mt-3 border-t border-[#EFEADC] pt-1">
          <SmallToggle
            label="Deadlines & grades"
            checked={prefs.assignments}
            onChange={(value) => onPrefs({ ...prefs, assignments: value })}
          />
          <SmallToggle
            label="Notices"
            checked={prefs.announcements}
            onChange={(value) => onPrefs({ ...prefs, announcements: value })}
          />
          <SmallToggle
            label="New files"
            checked={prefs.resources}
            onChange={(value) => onPrefs({ ...prefs, resources: value })}
          />
          <SmallToggle
            label="Attendance marks"
            checked={prefs.attendance}
            onChange={(value) => onPrefs({ ...prefs, attendance: value })}
          />
        </div>
      </section>

      <section className={cx(card, 'p-4')}>
        <p className={cx('text-[13px] font-semibold', ink)}>Attendance target</p>
        <p className={cx('mt-0.5 text-[11.5px]', soft)}>Used for every safe-bunk and recovery number.</p>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {[0.7, 0.75, 0.8, 0.85].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => onTarget(value)}
              className={cx(
                'h-11 rounded-[14px] text-[13.5px] font-semibold transition-colors',
                Math.abs(target - value) < 0.001 ? 'bg-[#14130F] text-white' : 'bg-[#EFEADC] text-[#14130F]',
              )}
            >
              {Math.round(value * 100)}%
            </button>
          ))}
        </div>
      </section>

      <section className={cx(card, 'p-4')}>
        <div className="flex items-end justify-between gap-2">
          <div>
            <p className={cx('text-[13.5px] font-semibold', ink)}>Moodle hub</p>
            <p className={cx('mt-0.5 text-[11px]', soft)}>Every portal page, one tap away.</p>
          </div>
          <a
            href={baseUrl}
            target="_blank"
            rel="noreferrer"
            className="flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-[#4B31E8]"
          >
            Main site <ArrowUpRight className="size-3" />
          </a>
        </div>
        <div className="mt-3">
          <MoodleHub baseUrl={baseUrl} mobile />
        </div>
      </section>

      <CalendarSync
        feed={calendarFeed}
        loading={calendarLoading}
        saving={calendarSaving}
        error={calendarError}
        mobile
        onSave={onSaveCalendar}
        onRemove={onRemoveCalendar}
        onRefresh={onRefreshCalendar}
      />

      <TimetableUpload {...timetablePanel} mobile />

      <section className={cx(card, 'divide-y divide-[#EFEADC]')}>
        <Row icon={privacy ? EyeOff : Eye} label="Privacy blur" hint="Hide numbers in screenshots" onClick={onPrivacy} value={privacy ? 'On' : 'Off'} />
        <Row icon={RefreshCw} label="Sync now" hint={lastSync ? `Last ${new Date(lastSync).toLocaleString()}` : 'Not synced yet'} onClick={onSync} />
        <Row icon={Download} label="Android app" hint="Install or share the APK" onClick={onAndroid} />
        <Row icon={ShieldCheck} label="Vault key" hint={vault === 'secret' ? 'Server key in use' : 'Fallback key, set VAULT_KEY'} />
        <Row icon={SlidersHorizontal} label="Warnings" hint={warnings > 0 ? `${warnings} pages need a look` : 'All pages read'} />
        <Row
          icon={LogOut}
          label="Clear offline copy"
          hint="Removes the cached snapshot on this phone"
          onClick={onClearCache}
        />
      </section>

      {signedIn ? (
        <button
          type="button"
          onClick={onSignOut}
          className="flex h-13 w-full items-center justify-center gap-2 rounded-[18px] border border-[#E1DBCD] bg-white text-[14.5px] font-semibold text-[#9A2A16]"
        >
          <LogOut className="size-4" /> Sign out
        </button>
      ) : (
        <button
          type="button"
          onClick={onSignIn}
          className="flex h-13 w-full items-center justify-center gap-2 rounded-[18px] bg-[#14130F] text-[14.5px] font-semibold text-white"
        >
          <LogIn className="size-4" /> Connect Moodle
        </button>
      )}

      <p className={cx('pb-2 text-center text-[11px] leading-relaxed', soft)}>
        SIT Intelligence · your session stays on the server, sealed with AES-256-GCM.
      </p>
    </div>
  )
}

function Row({
  icon: Icon,
  label,
  hint,
  value,
  onClick,
}: {
  icon: typeof Eye
  label: string
  hint?: string
  value?: string
  onClick?: () => void
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[#EFEADC] text-[#14130F]">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx('block text-[13.5px] font-semibold', ink)}>{label}</span>
        {hint ? <span className={cx('block truncate text-[11.5px]', soft)}>{hint}</span> : null}
      </span>
      {value ? <span className={cx('text-[12px] font-semibold', soft)}>{value}</span> : null}
      {onClick ? <ArrowRight className="size-4 shrink-0 text-[#B9B2A0]" /> : null}
    </Tag>
  )
}

function SmallToggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span className={cx('text-[12.5px]', ink)}>{label}</span>
      <Switch checked={checked} onChange={onChange} label={label} small />
    </div>
  )
}

function Switch({
  checked,
  onChange,
  label,
  small = false,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
  small?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative shrink-0 rounded-full border transition-colors duration-300',
        small ? 'h-5 w-9' : 'h-6 w-11',
        checked ? 'border-transparent bg-[#14130F]' : 'border-[#D8D2C2] bg-[#E4DED0]',
      )}
    >
      <span
        className={cx(
          'absolute top-0.5 rounded-full transition-all duration-300',
          small ? 'size-3.5' : 'size-4.5',
          checked ? (small ? 'left-[18px]' : 'left-[24px]') : 'left-0.5',
          checked ? 'bg-[#D8FF4F]' : 'bg-white',
        )}
      />
    </button>
  )
}

function EmptyBlock({ icon: Icon, title, body }: { icon: typeof Inbox; title: string; body: string }) {
  return (
    <div className={cx(card, 'px-5 py-10 text-center')}>
      <span className="mx-auto grid size-11 place-items-center rounded-full bg-[#EFEADC] text-[#14130F]">
        <Icon className="size-5" />
      </span>
      <p className={cx('mt-3 text-[15px] font-semibold', ink)}>{title}</p>
      <p className={cx('mx-auto mt-1 max-w-[30ch] text-[12.5px] leading-relaxed', soft)}>{body}</p>
    </div>
  )
}
