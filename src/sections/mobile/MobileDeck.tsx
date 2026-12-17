/* Made By Aditya Singh */
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  Eye,
  FileText,
  Inbox,
  LogIn,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  TriangleAlert,
} from 'lucide-react'

import type { Assignment, CourseAttendance, MoodleSnapshot, SessionState } from '../../shared/types'
import { aggregate, formatPercent, hasAttendanceData, statsFor, thresholdLabel } from '../../shared/attendance'
import type { AttendanceStats } from '../../shared/attendance'
import type { CalendarEventDto, CalendarFeedResponse } from '../../lib/api'
import type { Prefs } from '../../lib/diff'
import { urgencyQueue } from '../../lib/diff'
import { eventTimeLabel, eventsFromFeed, nextCalendarEvent } from '../../lib/calendar'
import { TimetableUpload } from '../../components/TimetableUpload'
import type { TimetablePanelProps } from '../../components/TimetableUpload'
import { TodayCard } from '../../components/TodayCard'
import type { Profile } from '../../lib/profile'
import { displayNameOf } from '../../lib/profile'
import { CalendarPanel } from '../../components/CalendarPanel'
import type { ClassReminderStatus, ExactAlarmState } from '../../lib/notify'
import { cx } from '../../lib/cx'
import { LiveClock } from '../../components/LiveClock'
import { You as More } from './YouSettings'
import { WorkHub } from '../../components/WorkHub'
import type { ClockFormat } from '../../lib/clock'
import { MobileDock, NextClassChip, type AccessKey } from '../../components/AccessBar'
import { BunkPlanner } from '../../components/BunkPlanner'

/*
  The phone app screen. Deliberately not the website: paper surfaces, chunky
  cards, a bottom bar and a big printed number instead of the obsidian glass
  deck. Same live data, same Worker API, different shape for a thumb.
*/

type Tab = 'home' | 'planner' | 'timetable' | 'work' | 'calendar' | 'updates' | 'more'

function normalizeMobileTab(raw: string | null): Tab | null {
  if (raw === 'you') return 'more'
  if (raw === 'planner' || raw === 'timetable' || raw === 'work' || raw === 'calendar' || raw === 'updates' || raw === 'more') return raw
  return null
}

function initialMobileTab(): Tab {
  return normalizeMobileTab(new URLSearchParams(window.location.search).get('tab')) ?? 'home'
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
  syncNote?: string | null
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
  clockFormat: ClockFormat
  onClockFormat: (format: ClockFormat) => void
  courseWatch?: string[]
  onDismissCourseWatch?: () => void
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
  const [workTab, setWorkTab] = useState<'deadlines' | 'files' | 'syllabus'>('deadlines')
  const [workCourse, setWorkCourse] = useState<string | null>(null)
  const openWork = (next: 'deadlines' | 'files' | 'syllabus', courseId: string | null = null) => {
    setWorkTab(next)
    setWorkCourse(courseId)
    setTab('work')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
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
      openWork('deadlines')
    } else if (key === 'calendar') {
      setTab('calendar')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      setTab('more')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const dockActive: AccessKey | null =
    tab === 'home'
      ? 'today'
      : tab === 'planner'
        ? null
        : tab === 'timetable'
        ? 'timetable'
        : tab === 'work'
          ? 'work'
          : tab === 'calendar'
            ? 'calendar'
            : tab === 'more'
              ? 'more'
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
          <img src="/icon.svg" alt="" className="size-9 shrink-0 rounded-[10px] border border-[#0a0a0a]" />
          <div className="min-w-0 flex-1">
            <p className={cx('truncate text-[15px] font-semibold leading-tight', ink)}>
              {greeting || 'Your deck'}
            </p>
            <LiveClock dark format={props.clockFormat} className="mt-0.5 !gap-1.5" />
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
            format={props.clockFormat}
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
                syncNote={props.syncNote}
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
                goYou={() => setTab('more')}
                goFiles={(courseId) => openWork('files', courseId ?? null)}
                courseWatch={props.courseWatch ?? []}
                onDismissCourseWatch={props.onDismissCourseWatch}
                goPlanner={() => {
                  setTab('planner')
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
              />
            ) : null}

            {tab === 'planner' ? (
              <BunkPlanner
                mobile
                attendance={attendance}
                target={target}
                onTargetChange={props.onTarget}
                classes={props.timetablePanel.store.classes}
                batch={props.timetablePanel.store.batch}
                lastSync={props.lastSync}
                syncNote={props.syncNote}
                onOpenTimetable={() => {
                  setTab('timetable')
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                onSync={props.onSync}
                onBack={() => {
                  setTab('home')
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                loading={status === 'loading'}
                studentName={displayNameOf(props.profile, session)}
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
                  clockFormat={props.clockFormat}
                  onFile={props.timetablePanel.onFile}
                  goCalendar={() => setTab('calendar')}
                  goTimetable={() => document.getElementById('timetable-upload')?.scrollIntoView({ behavior: 'smooth' })}
                />
                <div id="timetable-upload" className="scroll-mt-24">
                  <TimetableUpload {...props.timetablePanel} mobile clockFormat={props.clockFormat} />
                </div>
              </div>
            ) : null}

            {tab === 'work' ? (
              <WorkHub
                mobile
                data={data}
                lastSync={props.lastSync}
                syncNote={props.syncNote}
                syncing={status === 'syncing'}
                onSync={props.onSync}
                onFocus={props.onFocus}
                timetableSubjects={[...new Set(props.timetablePanel.store.classes.map((item) => item.subject))]}
                initialTab={workTab}
                initialCourseFilter={workCourse}
              />
            ) : null}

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

            {tab === 'updates' ? <Updates announcements={data?.announcements ?? []} resources={data?.resources ?? []} /> : null}

            {tab === 'more' ? (
              <More
                session={session}
                attendance={attendance}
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
                onOpenFiles={() => openWork('files')}
                clockFormat={props.clockFormat}
                onClockFormat={props.onClockFormat}
                onOpenTimetable={() => {
                  setTab('timetable')
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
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
  syncNote,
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
  goPlanner,
  goFiles,
  courseWatch = [],
  onDismissCourseWatch,
}: {
  signedIn: boolean
  loading: boolean
  data: MoodleSnapshot | null
  totals: ReturnType<typeof aggregate>
  courses: { course: CourseAttendance; stats: AttendanceStats }[]
  target: number
  lastSync: string | null
  syncNote?: string | null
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
  goPlanner: () => void
  goFiles: (courseId?: string) => void
  courseWatch?: string[]
  onDismissCourseWatch?: () => void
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

      {courseWatch.length > 0 ? (
        <div className="rounded-[18px] border border-[#0a0a0a] bg-white px-4 py-3 text-[12px] leading-snug text-[#0a0a0a]">
          <p className="font-semibold">New Moodle courses found</p>
          <p className="mt-0.5 text-[#56524a]">
            {courseWatch.join(', ')}. Upload your new semester timetable in More &gt; Settings &gt; Timetable, or open Timetable to edit classes.
          </p>
          {onDismissCourseWatch ? (
            <button type="button" onClick={onDismissCourseWatch} className="mt-1.5 text-[11px] font-semibold underline">
              Dismiss
            </button>
          ) : null}
        </div>
      ) : null}

      {syncNote ? (
        <div className="flex items-start gap-2 rounded-[18px] bg-[#e9e5dc] px-4 py-3 text-[12px] leading-snug text-[#56524a]">
          <RefreshCw className="mt-0.5 size-3.5 shrink-0" />
          <span>{syncNote}</span>
        </div>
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

      <button
        type="button"
        onClick={goPlanner}
        className="flex w-full items-center gap-3 rounded-[22px] border-2 border-[#0a0a0a] bg-[#0a0a0a] p-4 text-left text-[#f2efe8] shadow-[4px_4px_0_#e03131] active:scale-[0.995]"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#e03131] text-[#0a0a0a]">
          <CalendarDays className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-mono text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#e03131]">Bunk Planner</span>
          <span className="mt-1 block text-[14px] font-semibold leading-snug">
            You can bunk <span className="private text-[#e03131]">{totals.safeBunks}</span> more · see the cheapest day to skip
          </span>
          <span className="mt-0.5 block text-[11px] text-white/60">Moodle attendance, recovery to 75% and 80%, days missed and week view</span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-[#e03131]" />
      </button>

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
          {totals.total > 0 ? `${totals.attended} of ${totals.total} held classes, scraped from Moodle` : 'No Moodle attendance yet'}
          {totals.officialPercent !== null ? ` · Moodle says ${formatPercent(totals.officialPercent)}` : ''}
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
            const hasData = hasAttendanceData(course)
            const t = toneFor(hasData ? stats.percent : null, target)
            return (
              <div key={course.courseId} className={cx(card, 'w-full p-4 text-left')}>
                <button type="button" onClick={() => onCourse(course)} className="block w-full text-left active:scale-[0.995]">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className={cx('truncate text-[14.5px] font-semibold leading-snug', ink)}>{course.courseName}</p>
                    <p className={cx('mt-0.5 text-[11.5px]', soft)}>
                      {hasData ? `${stats.attended}/${stats.total} attended` : 'Not on Moodle yet · left out of overall'}
                      {hasData && stats.pending > 0 ? ` · ${stats.pending} unmarked` : ''}
                      {hasData && stats.excused > 0 ? ` · ${stats.excused} excused` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[20px] font-semibold leading-none private" style={{ color: t.text }}>
                      {hasData ? formatPercent(stats.percent, 0) : '—'}
                    </p>
                    <span className={cx('mt-1 inline-block rounded-full px-2 py-0.5 text-[10.5px] font-semibold', t.chip)}>
                      {hasData ? t.label : 'No Moodle data'}
                    </span>
                  </div>
                </div>
                <div className="mt-3 h-[7px] overflow-hidden rounded-full bg-[#d0cabd]">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.min(100, hasData ? (stats.percent ?? 0) : 0)}%`, background: t.bar }}
                  />
                </div>
                <div className={cx('mt-2 flex items-center justify-between text-[11.5px]', soft)}>
                  <span>
                    {!hasData
                      ? 'No readable Moodle attendance for this course'
                      : stats.safeBunks > 0
                        ? `Can miss ${stats.safeBunks}`
                        : `Attend ${stats.mustAttend} to recover`}
                  </span>
                  <ArrowUpRight className="size-3.5" />
                </div>
                </button>
                <button
                  type="button"
                  onClick={() => goFiles(course.courseId)}
                  className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-full border border-[#0a0a0a] bg-white px-3 text-[11px] font-semibold text-[#0a0a0a]"
                >
                  <FileText className="size-3.5" /> Course files &amp; tasks
                </button>
              </div>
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
