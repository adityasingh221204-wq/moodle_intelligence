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
import { isNativeApp, openNotificationSettings } from '../../lib/notify'
import type { ClassReminderStatus, ExactAlarmState } from '../../lib/notify'
import { permissionMessage } from '../../lib/notificationPlan'
import { cx } from '../../lib/cx'
import { LiveClock } from '../../components/LiveClock'
import { MobileDock, NextClassChip, type AccessKey } from '../../components/AccessBar'
import { AboutCard } from '../../components/AboutCard'
import { APP_VERSION, APP_VERSION_LABEL } from '../../lib/version'

/*
  The phone app screen. Deliberately not the website: paper surfaces, chunky
  cards, a bottom bar and a big printed number instead of the obsidian glass
  deck. Same live data, same Worker API, different shape for a thumb.
*/

type Tab = 'home' | 'timetable' | 'work' | 'calendar' | 'updates' | 'you'

function initialMobileTab(): Tab {
  const raw = new URLSearchParams(window.location.search).get('tab')
  if (raw === 'timetable' || raw === 'work' || raw === 'calendar' || raw === 'updates' || raw === 'you') return raw
  return 'home'
}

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
  exactAlarm: ExactAlarmState
  reminderStatus: ClassReminderStatus | null
  onExactAlarm: () => void
  calendarFeed: CalendarFeedResponse | null
  calendarLoading: boolean
  calendarSaving: boolean
  calendarError: string | null
  onSaveCalendar: (url: string) => Promise<boolean>
  onRemoveCalendar: () => Promise<void>
  onRefreshCalendar: () => void
  timetablePanel: TimetablePanelProps
}

const paper = 'bg-[#f2efe8]'
const card = 'rounded-[26px] border border-[#0a0a0a] bg-white'
const ink = 'text-[#0a0a0a]'
const soft = 'text-[#56524a]'


function toneFor(percent: number | null, target: number) {
  if (percent === null) return { text: '#56524a', chip: 'bg-[#e9e5dc] text-[#56524a]', bar: '#6f6a60', label: 'No data' }
  if (percent >= target * 100) return { text: '#0a0a0a', chip: 'bg-[#e9e5dc] text-[#0a0a0a]', bar: '#0a0a0a', label: 'Safe' }
  if (percent >= target * 100 - 8) return { text: '#0a0a0a', chip: 'bg-[#e9e5dc] text-[#0a0a0a]', bar: '#0a0a0a', label: 'Watch' }
  return { text: '#e03131', chip: 'bg-[#f3d9d6] text-[#e03131]', bar: '#e03131', label: 'At risk' }
}

export function MobileDeck(props: MobileDeckProps) {
  const [tab, setTab] = useState<Tab>(initialMobileTab)
  const { session, data, status, privacy, target } = props
  const signedIn = Boolean(session?.authenticated)

  const attendance = data?.attendance ?? []
  const totals = useMemo(() => aggregate(attendance, target), [attendance, target])
  const courses = useMemo(
    () => attendance.map((course) => ({ course, stats: statsFor(course, target) })).sort((a, b) => (a.stats.percent ?? 101) - (b.stats.percent ?? 101)),
    [attendance, target],
  )

  const greeting = displayNameOf(props.profile, session).split(' ')[0]

  const openAccess = (key: AccessKey) => {
    if (key === 'today') {
      setTab('home')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else if (key === 'timetable') {
      setTab('timetable')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else if (key === 'work') {
      setTab('work')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else if (key === 'calendar') {
      setTab('calendar')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      setTab('you')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const dockActive: AccessKey | null =
    tab === 'home'
      ? 'today'
      : tab === 'timetable'
        ? 'timetable'
        : tab === 'work'
          ? 'work'
          : tab === 'calendar'
            ? 'calendar'
            : tab === 'you'
              ? 'you'
              : null

  // The phone app is bone paper; the site header is near-black. Keep the system bar in step.
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    const previous = meta?.getAttribute('content') ?? null
    meta?.setAttribute('content', '#f2efe8')
    return () => {
      if (previous) meta?.setAttribute('content', previous)
    }
  }, [])

  return (
    <div className={cx('min-h-[100svh] font-sans', paper, privacy && 'privacy-on')}>
      <div className="mx-auto flex min-h-[100svh] w-full max-w-[520px] flex-col pb-[calc(96px+env(safe-area-inset-bottom))]">
        <header className="flex items-center gap-2.5 px-5 pt-[calc(14px+env(safe-area-inset-top))]">
          <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[#0a0a0a] text-[10px] font-bold tracking-wide text-[#e03131]">
            SIT
          </span>
          <div className="min-w-0 flex-1">
            <p className={cx('truncate text-[15px] font-semibold leading-tight', ink)}>
              {greeting || 'Your deck'}
            </p>
            <LiveClock dark className="mt-0.5 !gap-1.5" />
          </div>
          <button
            type="button"
            onClick={props.onSync}
            disabled={!signedIn || status === 'syncing'}
            aria-label="Sync now"
            className="grid size-10 place-items-center rounded-full border border-[#0a0a0a] bg-white text-[#0a0a0a] disabled:opacity-40"
          >
            <RefreshCw className={cx('size-4', status === 'syncing' && 'animate-spin')} />
          </button>
          <button
            type="button"
            onClick={props.onBell}
            aria-label={`Alerts, ${props.unread} unread`}
            className="relative grid size-10 place-items-center rounded-full border border-[#0a0a0a] bg-white text-[#0a0a0a]"
          >
            <Bell className="size-4" />
            {props.unread > 0 ? (
              <span className="absolute -right-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-[#e03131] px-1 text-[10px] font-bold text-white">
                {props.unread > 9 ? '9+' : props.unread}
              </span>
            ) : null}
          </button>
        </header>

        <div className="px-5 pt-3">
          <NextClassChip
            classes={props.timetablePanel.store.classes}
            batch={props.timetablePanel.store.batch}
            onClick={() => {
              setTab('timetable')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
        </div>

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

            {tab === 'timetable' ? (
              <div id="timetable" className="space-y-4">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e03131]">02 / TIMETABLE</p>
                  <h1 className="mt-1 font-display text-[42px] leading-none text-[#0a0a0a]">Timetable</h1>
                  <p className="mt-2 text-[12px] leading-relaxed text-[#56524a]">
                    Real SIT master Excel upload, batch labs and the sheet picker. The same timetable that drives Today.
                  </p>
                </div>
                <TodayCard
                  classes={props.timetablePanel.store.classes}
                  batch={props.timetablePanel.store.batch}
                  moodleEvents={data?.calendarEvents ?? []}
                  uploading={props.timetablePanel.uploading}
                  result={props.timetablePanel.result}
                  onFile={props.timetablePanel.onFile}
                  goCalendar={() => setTab('calendar')}
                  goTimetable={() => document.getElementById('timetable-upload')?.scrollIntoView({ behavior: 'smooth' })}
                />
                <div id="timetable-upload" className="scroll-mt-24">
                  <TimetableUpload {...props.timetablePanel} mobile />
                </div>
              </div>
            ) : null}

            {tab === 'work' ? <Work assignments={data?.assignments ?? []} onFocus={props.onFocus} /> : null}

            {tab === 'calendar' ? (
              <div id="mobile-calendar" className="scroll-mt-24">
                <CalendarPanel
                  snapshot={data}
                  mobile
                  feed={props.calendarFeed?.events ?? []}
                  timetable={props.timetablePanel.store.classes}
                  batch={props.timetablePanel.store.batch}
                />
              </div>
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
                exactAlarm={props.exactAlarm}
                reminderStatus={props.reminderStatus}
                onExactAlarm={props.onExactAlarm}
                baseUrl={data?.baseUrl ?? 'https://lms.sitpune.edu.in'}
                calendarFeed={props.calendarFeed}
                calendarLoading={props.calendarLoading}
                calendarSaving={props.calendarSaving}
                calendarError={props.calendarError}
                onSaveCalendar={props.onSaveCalendar}
                onRemoveCalendar={props.onRemoveCalendar}
                onRefreshCalendar={props.onRefreshCalendar}
                timetablePanel={props.timetablePanel}
                onUpdates={() => setTab('updates')}
              />
            ) : null}
          </motion.main>
        </AnimatePresence>
      </div>

      <MobileDock active={dockActive} onSelect={openAccess} badgeKeys={{ work: urgencyQueue(data?.assignments ?? []).length > 0 }} />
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
        <div className="h-56 animate-pulse rounded-[26px] bg-[#e6e1d5]" />
        <div className="h-20 animate-pulse rounded-[26px] bg-[#e6e1d5]" />
        <div className="h-20 animate-pulse rounded-[26px] bg-[#e6e1d5]" />
      </div>
    )
  }

  if (!signedIn && !data) {
    return (
      <div className="pt-6">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0a0a0a] bg-white px-3 py-1.5 text-[11px] font-medium text-[#0a0a0a]">
          <ShieldCheck className="size-3.5" /> No sample data, ever
        </span>
        <h1 className="mt-5 text-[40px] font-semibold leading-[0.95] tracking-[-0.03em] text-[#0a0a0a]">
          Your attendance,
          <br />
          <span className="font-display text-[46px] italic font-normal tracking-[-0.01em]">without the guesswork.</span>
        </h1>
        <p className="mt-4 max-w-[34ch] text-[15px] leading-relaxed text-[#56524a]">
          Sign in to the SIT Moodle portal once. The app reads your real classes, deadlines and notices, then tells you
          how many you can still miss.
        </p>

        <button
          type="button"
          onClick={onSignIn}
          className="mt-7 flex h-14 w-full items-center justify-center gap-2 rounded-[20px] bg-[#0a0a0a] text-[15.5px] font-semibold text-white active:scale-[0.99]"
        >
          <LogIn className="size-5" /> Connect Moodle
        </button>

        <div className="mt-6 grid gap-2.5">
          {[
            { icon: CheckCircle2, title: 'Live session', body: 'The login hits lms.sitpune.edu.in, not a demo.' },
            { icon: SlidersHorizontal, title: 'Your own margin', body: 'Set 75% or any target, and see the bunks you have left.' },
            { icon: Eye, title: 'Private by default', body: 'The session is sealed on the server, not kept in a database.' },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex gap-3 rounded-[20px] border border-[#0a0a0a] bg-white p-4">
              <Icon className="mt-0.5 size-[18px] shrink-0 text-[#0a0a0a]" />
              <div>
                <p className="text-[14px] font-semibold text-[#0a0a0a]">{title}</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#56524a]">{body}</p>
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
          <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#56524a]">Waiting for the first scan</p>
          <p className="mt-2 text-[15px] leading-relaxed text-[#0a0a0a]">
            You are signed in, but no snapshot has arrived yet. Run a scan to pull your courses.
          </p>
          {error ? <p className="mt-2 text-[12px] leading-relaxed text-[#56524a]">{error}</p> : null}
          <button
            type="button"
            onClick={onSync}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-[18px] bg-[#0a0a0a] text-[14.5px] font-semibold text-white"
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
          className="flex w-full items-center gap-2 rounded-[18px] bg-[#e9e5dc] px-4 py-3 text-left text-[12.5px] leading-snug text-[#0a0a0a]"
        >
          <TriangleAlert className="size-4 shrink-0" />
          Offline copy. Tap to sign in and refresh from Moodle.
        </button>
      ) : null}

      {error ? (
        <div className="flex items-center gap-2 rounded-[18px] bg-[#f3d9d6] px-4 py-3 text-[12.5px] text-[#e03131]">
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

      <section className="relative overflow-hidden rounded-[30px] bg-[#0a0a0a] p-5 text-white">
        <div className="flex items-start justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/55">Attendance</p>
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-medium text-white/70">
            target {thresholdLabel(target)}
          </span>
        </div>

        <div className="mt-1 flex items-end gap-1">
          <span className="font-display text-[68px] leading-[0.9] tracking-[-0.03em] text-[#e03131]">
            {percent === null ? '—' : percent.toFixed(0)}
          </span>
          <span className="mb-2 font-display text-[26px] leading-none text-[#e03131]/80">%</span>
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
                    ? '#e03131'
                    : session.status === 'late'
                      ? '#f2efe8'
                      : session.status === 'absent'
                        ? '#e03131'
                        : session.status === 'excused'
                          ? '#e03131'
                          : 'rgba(255,255,255,0.16)',
              }}
            />
          ))}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-[20px] bg-[#e03131] px-4 py-3 text-[#0a0a0a]">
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
                <div className="mt-3 h-[7px] overflow-hidden rounded-full bg-[#d0cabd]">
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
            <button type="button" onClick={goWork} className="flex items-center gap-1 text-[12px] font-semibold text-[#0a0a0a]">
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
          <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[#f2efe8] text-[#0a0a0a]">
            <CalendarDays className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#56524a]">
              Next on calendar · {new Date(nextEvent.at).toLocaleDateString([], { day: 'numeric', month: 'short' })},{' '}
              {eventTimeLabel(nextEvent)}
            </span>
            <span className={cx('mt-1 block truncate text-[14px] font-semibold', ink)}>{nextEvent.title}</span>
            <span className={cx('mt-0.5 block truncate text-[11.5px]', soft)}>
              {nextEvent.location || nextEvent.course}
            </span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-[#6f6a60]" />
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
      className={cx('relative w-full overflow-hidden rounded-[22px] border p-4 text-left active:scale-[0.995]', urgent ? 'border-[#e03131]/40 bg-[#f2efe8]' : 'border-[#0a0a0a] bg-white')}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={cx('truncate text-[10.5px] font-semibold uppercase tracking-[0.14em]', urgent ? 'text-[#e03131]' : 'text-[#56524a]')}>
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
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#0a0a0a] text-white">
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
            <span className="rounded-full bg-[#0a0a0a] px-1.5 py-0.5 text-[10px] font-semibold text-white">{group.rows.length}</span>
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

      <div className="flex rounded-full bg-[#e6e1d5] p-1">
        {(['notices', 'files'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cx(
              'h-9 flex-1 rounded-full text-[13px] font-semibold capitalize transition-colors',
              tab === key ? 'bg-white text-[#0a0a0a] shadow-sm' : 'text-[#56524a]',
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
                <p className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0a0a0a]">{item.courseName}</p>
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
              className="flex items-center gap-3 rounded-[20px] border border-[#0a0a0a] bg-white p-3.5"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[#d0cabd] text-[#0a0a0a]">
                <FileText className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={cx('block truncate text-[13.5px] font-semibold', ink)}>{item.name}</span>
                <span className={cx('block truncate text-[11.5px]', soft)}>
                  {item.kind} · {item.courseName}
                </span>
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-[#56524a]" />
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
  exactAlarm,
  reminderStatus,
  onExactAlarm,
  baseUrl,
  calendarFeed,
  calendarLoading,
  calendarSaving,
  calendarError,
  onSaveCalendar,
  onRemoveCalendar,
  onRefreshCalendar,
  timetablePanel,
  onUpdates,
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
  exactAlarm: ExactAlarmState
  reminderStatus: ClassReminderStatus | null
  onExactAlarm: () => void
  baseUrl: string
  calendarFeed: CalendarFeedResponse | null
  calendarLoading: boolean
  calendarSaving: boolean
  calendarError: string | null
  onSaveCalendar: (url: string) => Promise<boolean>
  onRemoveCalendar: () => Promise<void>
  onRefreshCalendar: () => void
  timetablePanel: TimetablePanelProps
  onUpdates: () => void
}) {
  const name = displayNameOf(profile, session)
  return (
    <div className="space-y-4">
      <h1 className={cx('text-[28px] font-semibold leading-tight tracking-[-0.02em]', ink)}>You</h1>

      <div className={cx(card, 'p-4')}>
        <div className="flex items-center gap-3.5">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#0a0a0a] text-[15px] font-semibold text-[#e03131]">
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
            className="mt-3.5 flex h-10 w-full items-center justify-center gap-2 rounded-[14px] border border-[#0a0a0a] bg-[#f2efe8] text-[13px] font-semibold text-[#0a0a0a]"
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
              prefs.live && permission === 'granted' ? 'bg-[#e9e5dc] text-[#0a0a0a]' : 'bg-[#d0cabd] text-[#56524a]',
            )}
          >
            <Radio className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className={cx('text-[13.5px] font-semibold', ink)}>Realtime alerts</p>
            <p className={cx('mt-0.5 text-[11px] leading-snug', soft)}>
              {permission === 'unsupported'
                ? permissionMessage(permission, isNativeApp())
                : permission === 'denied'
                  ? isNativeApp()
                    ? 'Phone notifications are off for this app.'
                    : 'Blocked in browser settings. Allow notifications for this site.'
                  : permission === 'granted'
                    ? prefs.live
                      ? 'On · class reminders 15 min before · portal checked every minute'
                      : 'On · class reminders 15 min before · new alerts stay in the inbox'
                    : 'Allow notifications to get class and deadline alerts on your phone.'}
            </p>
          </div>
          <Switch checked={prefs.live} onChange={(value) => onPrefs({ ...prefs, live: value })} label="Realtime alerts" />
        </div>
        {permission === 'denied' ? (
          <div className="mt-3 rounded-[14px] bg-[#f3d9d6] px-3.5 py-2.5">
            <p className="flex items-start gap-2 text-[12px] font-semibold text-[#e03131]">
              <BellOff className="mt-0.5 size-3.5 shrink-0" /> Phone notifications are off for this app
            </p>
            <p className="mt-1 text-[11px] leading-snug text-[#e03131]/85">
              Alerts still show in the in-app list. To get them on your phone, turn on “Allow notifications” for SIT
              Intelligence in phone settings.
            </p>
            <button
              type="button"
              onClick={() => void openNotificationSettings()}
              className="mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-[14px] bg-[#0a0a0a] text-[12.5px] font-semibold text-white"
            >
              <Settings2 className="size-3.5" /> Open notification settings
            </button>
          </div>
        ) : permission !== 'granted' && permission !== 'unsupported' ? (
          <button
            type="button"
            onClick={onAskPermission}
            className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-[14px] bg-[#0a0a0a] text-[12.5px] font-semibold text-white"
          >
            <BellRing className="size-3.5" /> Allow notifications
          </button>
        ) : null}
        {isNativeApp() && permission === 'granted' ? (
          <div className="mt-3 rounded-[14px] bg-[#e9e5dc] px-3.5 py-2.5">
            <p className="text-[11px] font-semibold leading-snug text-[#0a0a0a]">
              {reminderStatus && reminderStatus.count > 0
                ? `${reminderStatus.count} class reminder${reminderStatus.count === 1 ? '' : 's'} set${reminderStatus.batch ? ` for batch ${reminderStatus.batch}` : ''} · 15 min before each class`
                : 'No class reminders booked yet. Upload your timetable or pick your batch.'}
            </p>
            {exactAlarm === 'denied' ? (
              <>
                <p className="mt-1 text-[10.5px] leading-snug text-[#56524a]">
                  Allow exact alarms so a reminder lands on time (08:45 for a 09:00 class).
                </p>
                <button
                  type="button"
                  onClick={onExactAlarm}
                  className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-[12px] border border-[#0a0a0a] bg-white text-[11.5px] font-semibold text-[#0a0a0a]"
                >
                  <Settings2 className="size-3.5" /> Allow exact reminders
                </button>
              </>
            ) : null}
          </div>
        ) : null}
        <div className="mt-3 border-t border-[#d0cabd] pt-1">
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
                Math.abs(target - value) < 0.001 ? 'bg-[#0a0a0a] text-white' : 'bg-[#d0cabd] text-[#0a0a0a]',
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
            className="flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-[#0a0a0a]"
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

      <div id="timetable" className="scroll-mt-24">
        <TimetableUpload {...timetablePanel} mobile />
      </div>

      <section className={cx(card, 'divide-y divide-[#d0cabd]')}>
        <Row icon={Megaphone} label="Notices & files" hint="Updates from your courses" onClick={onUpdates} />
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
          className="flex h-13 w-full items-center justify-center gap-2 rounded-[18px] border border-[#0a0a0a] bg-white text-[14.5px] font-semibold text-[#e03131]"
        >
          <LogOut className="size-4" /> Sign out
        </button>
      ) : (
        <button
          type="button"
          onClick={onSignIn}
          className="flex h-13 w-full items-center justify-center gap-2 rounded-[18px] bg-[#0a0a0a] text-[14.5px] font-semibold text-white"
        >
          <LogIn className="size-4" /> Connect Moodle
        </button>
      )}

      <div id="about" className="scroll-mt-24">
        <AboutCard onPaper />
      </div>

      <p className={cx('pb-2 text-center text-[11px] leading-relaxed', soft)}>
        SIT Intelligence {APP_VERSION_LABEL} · version {APP_VERSION} · your session stays on the server, sealed with AES-256-GCM.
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
      <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[#d0cabd] text-[#0a0a0a]">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx('block text-[13.5px] font-semibold', ink)}>{label}</span>
        {hint ? <span className={cx('block truncate text-[11.5px]', soft)}>{hint}</span> : null}
      </span>
      {value ? <span className={cx('text-[12px] font-semibold', soft)}>{value}</span> : null}
      {onClick ? <ArrowRight className="size-4 shrink-0 text-[#6f6a60]" /> : null}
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
        checked ? 'border-transparent bg-[#0a0a0a]' : 'border-[#d6d1c5] bg-[#e6e1d5]',
      )}
    >
      <span
        className={cx(
          'absolute top-0.5 rounded-full transition-all duration-300',
          small ? 'size-3.5' : 'size-4.5',
          checked ? (small ? 'left-[18px]' : 'left-[24px]') : 'left-0.5',
          checked ? 'bg-[#e03131]' : 'bg-white',
        )}
      />
    </button>
  )
}

function EmptyBlock({ icon: Icon, title, body }: { icon: typeof Inbox; title: string; body: string }) {
  return (
    <div className={cx(card, 'px-5 py-10 text-center')}>
      <span className="mx-auto grid size-11 place-items-center rounded-full bg-[#d0cabd] text-[#0a0a0a]">
        <Icon className="size-5" />
      </span>
      <p className={cx('mt-3 text-[15px] font-semibold', ink)}>{title}</p>
      <p className={cx('mx-auto mt-1 max-w-[30ch] text-[12.5px] leading-relaxed', soft)}>{body}</p>
    </div>
  )
}
