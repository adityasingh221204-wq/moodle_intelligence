/* Made By Aditya Singh */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Bell,
  CalendarClock,
  CalendarDays,
  Eye,
  EyeOff,
  LogIn,
  LogOut,
  Pencil,
  RefreshCw,
  ShieldQuestion,
  TriangleAlert,
} from 'lucide-react'

import type { CourseAttendance, MoodleSnapshot, SessionState, Assignment } from '../shared/types'
import { formatPercent, statsFor } from '../shared/attendance'
import { api, ApiError } from '../lib/api'
import { readCache, writeCache, clearCache } from '../lib/cache'
import type { CachedSnapshot } from '../lib/cache'
import {
  allows,
  createNotifications,
  diffSnapshots,
  forgetNotifications,
  loadNotifications,
  loadPrefs,
  markNotificationsRead,
  rememberNotifications,
  savePrefs,
  urgencyQueue,
} from '../lib/diff'
import type { NotificationItem, Prefs } from '../lib/diff'
import {
  askNotificationPermission,
  checkExactAlarm,
  checkNotificationPermission,
  initialPermission,
  isNativeApp,
  loadClassReminderStatus,
  openExactAlarmSettings,
  registerServiceWorker,
  showAlert,
  syncClassAlerts,
  syncScheduledAlerts,
} from '../lib/notify'
import type { ClassReminderStatus, ExactAlarmState } from '../lib/notify'
import { navigate } from '../lib/router'
import { AuthModal } from '../components/AuthModal'
import { AndroidModal } from '../components/AndroidModal'
import { CalendarPanel } from '../components/CalendarPanel'
import { TodayCard } from '../components/TodayCard'
import type { TimetablePanelProps } from '../components/TimetableUpload'
import { ProfileModal } from '../components/ProfileModal'
import { displayNameOf, initialsOf, loadProfile, saveProfile } from '../lib/profile'
import type { Profile } from '../lib/profile'
import type { CalendarEventDto, CalendarFeedResponse } from '../lib/api'
import { eventTimeLabel, eventsFromFeed, nextCalendarEvent } from '../lib/calendar'
import { readTimetableFile } from '../lib/sheet'
import type { TimetableUploadResult } from '../lib/sheet'
import { defaultBatch, loadTimetable, removeClass, saveTimetable, sortClasses, upsertClass } from '../lib/timetable'
import type { TimetableClass, TimetableStore } from '../lib/timetable'
import { Button, EmptyState, Modal, Pill, Skeleton, Spinner } from '../components/ui'
import { cx } from '../lib/cx'
import { AttendanceView } from '../sections/dashboard/AttendanceView'
import { FocusRoom } from '../sections/dashboard/WorkView'
import { WorkHub } from '../components/WorkHub'
import { UpdatesView } from '../sections/dashboard/UpdatesView'
import { detectNewCourses, loadCourseWatch, saveCourseWatch } from '../lib/courseWatch'
import { removeAllSavedFiles } from '../lib/moodleFiles'
import { ToolsView } from '../sections/dashboard/ToolsView'
import { NotificationDrawer } from '../sections/dashboard/NotificationDrawer'
import { MobileDeck } from '../sections/mobile/MobileDeck'
import { AccessBar, type AccessKey } from '../components/AccessBar'
import { Ticker } from '../components/zine'
import { loadClockFormat, saveClockFormat, type ClockFormat } from '../lib/clock'
import { APP_CREDIT } from '../lib/brand'
import { BunkPlanner } from '../components/BunkPlanner'
import { stripManualMarks } from '../lib/marks'

type Tab = 'overview' | 'planner' | 'work' | 'calendar' | 'updates' | 'tools'


function initialTab(): Tab {
  const raw = new URLSearchParams(window.location.search).get('tab')
  if (raw === 'planner' || raw === 'work' || raw === 'calendar' || raw === 'updates' || raw === 'tools') return raw
  return 'overview'
}

const POLL_MS = 5 * 60 * 1000
const LIVE_POLL_MS = 60 * 1000

/** Load the saved timetable and make sure a batch is picked when classes exist. */
function initialTimetable(): TimetableStore {
  const store = loadTimetable()
  if (store.classes.length > 0 && !store.batch) return { ...store, batch: defaultBatch(store.classes, '', '') }
  return store
}

export function Dashboard({ mobile = false }: { mobile?: boolean }) {
  const [session, setSession] = useState<(SessionState & { vault: 'secret' | 'fallback' }) | null>(null)
  const [snapshot, setSnapshot] = useState<MoodleSnapshot | null>(null)
  const [cache, setCache] = useState<CachedSnapshot | null>(null)
  const [status, setStatus] = useState<'loading' | 'idle' | 'syncing' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [syncNote, setSyncNote] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>(initialTab)
  const [privacy, setPrivacy] = useState(false)
  const [target, setTarget] = useState(0.8)
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [bellOpen, setBellOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [androidOpen, setAndroidOpen] = useState(false)
  const [focusTask, setFocusTask] = useState<Assignment | null>(null)
  const [courseModal, setCourseModal] = useState<CourseAttendance | null>(null)
  const [workTab, setWorkTab] = useState<'deadlines' | 'files' | 'syllabus'>('deadlines')
  const [filesCourse, setFilesCourse] = useState<string | null>(null)
  const [courseWatch, setCourseWatch] = useState<string[]>(loadCourseWatch)
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(initialPermission)
  const [exactAlarm, setExactAlarm] = useState<ExactAlarmState>('unknown')
  const [reminderStatus, setReminderStatus] = useState<ClassReminderStatus | null>(() => loadClassReminderStatus())
  const [warningsOpen, setWarningsOpen] = useState(false)
  const [profile, setProfile] = useState<Profile>(loadProfile)
  const [clockFormat, setClockFormat] = useState<ClockFormat>(loadClockFormat)
  const [profileOpen, setProfileOpen] = useState(false)
  const [calendarFeed, setCalendarFeed] = useState<CalendarFeedResponse | null>(null)
  const [calendarLoading, setCalendarLoading] = useState(false)
  const [calendarSaving, setCalendarSaving] = useState(false)
  const [calendarError, setCalendarError] = useState<string | null>(null)
  const [timetable, setTimetable] = useState<TimetableStore>(initialTimetable)
  const [timetableResult, setTimetableResult] = useState<TimetableUploadResult | null>(null)
  const [timetableUploading, setTimetableUploading] = useState(false)

  const timetableRef = useRef<TimetableStore>(timetable)
  const snapshotRef = useRef<MoodleSnapshot | null>(null)
  const cacheRef = useRef<CachedSnapshot | null>(null)
  const authRef = useRef(false)
  const notificationsRef = useRef<NotificationItem[]>([])
  const prefsRef = useRef<Prefs>(prefs)
  const syncingRef = useRef(false)
  const syncQueuedRef = useRef(false)
  const runSyncRef = useRef<((options?: { silent?: boolean }) => Promise<void>) | null>(null)

  useEffect(() => {
    timetableRef.current = timetable
  }, [timetable])
  useEffect(() => {
    notificationsRef.current = notifications
  }, [notifications])
  useEffect(() => {
    prefsRef.current = prefs
  }, [prefs])
  useEffect(() => {
    cacheRef.current = cache
  }, [cache])

  useEffect(() => {
    const stored = Number(localStorage.getItem('sip:target'))
    if (stored >= 0.5 && stored <= 0.95) setTarget(stored)
    // Read the real notification state. In the Android app the first launch
    // asks once; a clear no is respected for this session and the UI offers
    // the phone settings page instead.
    void (async () => {
      const initial = await checkNotificationPermission()
      setPermission(initial)
      if (isNativeApp()) {
        setExactAlarm(await checkExactAlarm())
        if (initial === 'default') {
          // Let the page settle first, so the Android dialog shows on top.
          const next = await askNotificationPermission()
          setPermission(next)
          setExactAlarm(await checkExactAlarm())
        }
      }
    })()
    // Coming back from phone settings must update the state shown in the app.
    const refreshPermission = () => {
      if (document.visibilityState !== 'visible' || !isNativeApp()) return
      void (async () => {
        setPermission(await checkNotificationPermission())
        setExactAlarm(await checkExactAlarm())
        setReminderStatus(loadClassReminderStatus())
      })()
    }
    document.addEventListener('visibilitychange', refreshPermission)
    window.addEventListener('focus', refreshPermission)
    setProfile(loadProfile())
    void registerServiceWorker()
    void loadNotifications().then((items) => {
      notificationsRef.current = items
      setNotifications(items)
    })
    void Promise.all([api.session().catch(() => null), readCache()]).then(([session, cached]) => {
      if (session) setSession(session)
      if (cached) {
        // Old v2.4 manual marks are ignored from now on: Moodle is the only source.
        const clean = stripManualMarks(cached.snapshot)
        const record = clean === cached.snapshot ? cached : { ...cached, snapshot: clean }
        setCache(record)
        cacheRef.current = record
        setSnapshot(clean)
        snapshotRef.current = clean
        if (record !== cached) void writeCache(clean)
        if (isNativeApp()) void syncScheduledAlerts(clean.assignments)
      }
      setStatus('idle')
      // Bring in the last good attendance saved on the server, for a new device
      // or after a restart when the local cache is older than the last sync.
      if (session?.authenticated) {
        void api
          .attendance()
          .then((saved) => {
            if (!saved.saved || saved.attendance.length === 0 || !saved.fetchedAt) return
            const current = cacheRef.current
            if (!current) return
            if (Date.parse(saved.fetchedAt) <= Date.parse(current.snapshot.fetchedAt)) return
            const next = stripManualMarks({ ...current.snapshot, attendance: saved.attendance })
            const record = { snapshot: next, savedAt: saved.fetchedAt }
            cacheRef.current = record
            snapshotRef.current = next
            setCache(record)
            setSnapshot(next)
            void writeCache(next)
          })
          .catch(() => undefined)
      }
    })
    return () => {
      document.removeEventListener('visibilitychange', refreshPermission)
      window.removeEventListener('focus', refreshPermission)
    }
  }, [])

  const pushNotifications = useCallback(async (incoming: NotificationItem[]) => {
    if (incoming.length === 0) return
    const existing = new Set(notificationsRef.current.map((item) => item.id))
    const fresh = incoming.filter((item) => !existing.has(item.id))
    if (fresh.length === 0) return
    const next = [...fresh, ...notificationsRef.current].slice(0, 120)
    notificationsRef.current = next
    setNotifications(next)
    rememberNotifications(next)
    void createNotifications(fresh)
    for (const item of fresh.slice(0, 4)) {
      if (allows(item.kind, prefsRef.current)) {
        await showAlert(item.title, item.body, item.url || '/app', item.id).catch(() => false)
      }
    }
  }, [])

  const runSync = useCallback(
    async (options: { silent?: boolean } = {}) => {
      // A manual tap during an automatic poll is queued, never silently lost.
      if (syncingRef.current) {
        if (!options.silent) syncQueuedRef.current = true
        return
      }
      if (!authRef.current) {
        // Tapping Sync while signed out opens the sign-in dialog instead of doing nothing.
        if (!options.silent) {
          setStatus('idle')
          setAuthOpen(true)
        }
        return
      }
      syncingRef.current = true
      syncQueuedRef.current = false
      if (!options.silent) setStatus('syncing')
      setError(null)
      try {
        const incoming = await api.sync()
        const previous = cacheRef.current?.snapshot ?? snapshotRef.current
        // Attendance is read-only from Moodle. Old manual marks are dropped.
        const next = stripManualMarks(incoming)
        // Course list comes from Moodle enrolment on every sync. Flag the
        // timetable when a new semester/course appears (for example Sem 6).
        const freshCourses = detectNewCourses(previous?.courses ?? [], next.courses)
        if (freshCourses.length > 0) {
          const mergedFlag = [...new Set([...loadCourseWatch(), ...freshCourses])]
          saveCourseWatch(mergedFlag)
          setCourseWatch(mergedFlag)
        }
        const changes = diffSnapshots(previous, next)
        snapshotRef.current = next
        setSnapshot(next)
        const record = { snapshot: next, savedAt: new Date().toISOString() }
        cacheRef.current = record
        setCache(record)
        await writeCache(next)
        setSyncNote(null)
        setStatus('idle')
        // Hand upcoming deadline reminders to the phone OS so they arrive even
        // when the app is closed.
        if (isNativeApp()) void syncScheduledAlerts(next.assignments)

        const alerts: NotificationItem[] = changes.map((change) => ({
          ...change,
          read: false,
          seenAt: new Date().toISOString(),
        }))
        // Escalation ladder: the id keeps each bucket to one alert per task.
        for (const urgent of urgencyQueue(next.assignments)) {
          alerts.push({
            id: `urgent:${urgent.assignment.id}:${urgent.bucket}`,
            kind: 'assignment',
            title: `${urgent.bucket}h left: ${urgent.assignment.name}`,
            body: `${urgent.assignment.courseName} · ${urgent.hoursLeft < 1 ? 'under an hour' : `about ${Math.round(urgent.hoursLeft)} hours`} remaining`,
            url: urgent.assignment.url,
            courseName: urgent.assignment.courseName,
            at: new Date().toISOString(),
            read: false,
            seenAt: new Date().toISOString(),
          })
        }
        await pushNotifications(alerts)
      } catch (caught) {
        const failure = caught instanceof ApiError ? caught : new ApiError(0, 'Could not reach the server. Check your connection and try again.', 'network')
        if (failure.status === 401) {
          setSession((current) => (current ? { ...current, authenticated: false } : current))
          setError(failure.code === 'unauthenticated' ? null : failure.message)
          setAuthOpen(true)
          setStatus('error')
        } else if ((failure.status >= 500 || failure.status === 0) && (cacheRef.current || snapshotRef.current)) {
          // Moodle or the gateway is down: keep the saved snapshot on screen
          // and do not cover it with a red error banner.
          const savedAt = cacheRef.current?.savedAt ?? snapshotRef.current?.fetchedAt ?? null
          setError(null)
          setSyncNote(
            savedAt
              ? `Moodle did not answer just now. Showing the last synced numbers from ${new Date(savedAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.`
              : 'Moodle did not answer just now. Showing the last synced numbers.',
          )
          setStatus('idle')
        } else {
          setError(failure.message)
          setStatus('error')
        }
      } finally {
        syncingRef.current = false
        if (syncQueuedRef.current) {
          syncQueuedRef.current = false
          window.setTimeout(() => void runSyncRef.current?.(), 30)
        }
      }
    },
    [pushNotifications],
  )

  useEffect(() => {
    runSyncRef.current = runSync
  }, [runSync])

  useEffect(() => {
    authRef.current = Boolean(session?.authenticated)
  }, [session?.authenticated])

  // Sync whenever the session becomes live (first load or a fresh sign-in).
  useEffect(() => {
    if (!session?.authenticated) return
    authRef.current = true
    setStatus((current) => (snapshotRef.current ? current : 'syncing'))
    void runSync()
  }, [session?.authenticated, runSync])

  // Background poll: every minute with realtime alerts on, otherwise every
  // five minutes. Only while the tab is visible, and on return.
  useEffect(() => {
    if (!session?.authenticated) return
    const every = prefs.live ? LIVE_POLL_MS : POLL_MS
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void runSync({ silent: true })
    }, every)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void runSync({ silent: true })
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
    }
  }, [session?.authenticated, runSync, prefs.live])

  function changeTarget(value: number) {
    setTarget(value)
    try {
      localStorage.setItem('sip:target', String(value))
    } catch {
      /* ignore */
    }
  }

  function changePrefs(value: Prefs) {
    const turningOn = value.live && !prefsRef.current.live
    setPrefs(value)
    savePrefs(value)
    // Turning realtime alerts on asks for permission. A tap on the switch is a
    // manual action, so it always asks while the phone can still show the dialog.
    if (turningOn) {
      void (async () => {
        const next = await askNotificationPermission({ manual: true })
        setPermission(next)
        if (isNativeApp()) setExactAlarm(await checkExactAlarm())
      })()
    }
  }

  function changeProfile(value: Profile) {
    setProfile(value)
    saveProfile(value)
  }

  function changeClockFormat(value: ClockFormat) {
    setClockFormat(value)
    saveClockFormat(value)
  }

  const loadCalendar = useCallback(async () => {
    setCalendarLoading(true)
    setCalendarError(null)
    try {
      const feed = await api.calendar()
      setCalendarFeed(feed)
      if (feed.error) setCalendarError(feed.error)
    } catch (caught) {
      setCalendarError((caught as ApiError).message)
    } finally {
      setCalendarLoading(false)
    }
  }, [])

  const saveCalendar = useCallback(async (url: string): Promise<boolean> => {
    setCalendarSaving(true)
    setCalendarError(null)
    try {
      const feed = await api.saveCalendar(url)
      if (feed.error) {
        setCalendarError(feed.error)
        return false
      }
      setCalendarFeed(feed)
      return true
    } catch (caught) {
      setCalendarError((caught as ApiError).message)
      return false
    } finally {
      setCalendarSaving(false)
    }
  }, [])

  const removeCalendar = useCallback(async () => {
    setCalendarError(null)
    try {
      await api.removeCalendar()
      setCalendarFeed({ connected: false, events: [] })
    } catch (caught) {
      setCalendarError((caught as ApiError).message)
    }
  }, [])

  useEffect(() => {
    void loadCalendar()
  }, [loadCalendar])

  const commitTimetable = useCallback((next: TimetableStore) => {
    timetableRef.current = next
    setTimetable(next)
    saveTimetable(next)
  }, [])

  const lastTimetableFile = useRef<File | null>(null)
  const applyTimetableFile = useCallback(
    async (file: File, sheetName?: string) => {
      lastTimetableFile.current = file
      setTimetableUploading(true)
      try {
        const result = await readTimetableFile(file, { sheetName })
        if (!result.ok) {
          setTimetableResult({
            fileName: result.fileName,
            ok: false,
            errors: result.errors,
            warnings: [],
            count: 0,
            ...(result.sheets ? { sheets: result.sheets, sheetName: result.sheetName } : {}),
          })
          return
        }
        const previous = timetableRef.current
        // Sheet rows replace the old sheet rows; classes added by hand stay.
        const manual = previous.classes.filter((item) => item.source === 'manual')
        const classes = sortClasses([...result.classes, ...manual])
        const batch = defaultBatch(classes, result.sheetBatch, previous.batch)
        commitTimetable({
          classes,
          batch,
          sheetName: result.sheetName ? `${result.fileName} · ${result.sheetName}` : result.fileName,
          uploadedAt: new Date().toISOString(),
          format: result.format,
        })
        saveCourseWatch([])
        setCourseWatch([])
        setTimetableResult({
          fileName: result.fileName,
          ok: true,
          errors: [],
          warnings: result.warnings,
          count: classes.length,
          ...(result.sheets ? { sheets: result.sheets, sheetName: result.sheetName } : {}),
        })
      } finally {
        setTimetableUploading(false)
      }
    },
    [commitTimetable],
  )

  const changeTimetableSheet = useCallback(
    (name: string) => {
      const file = lastTimetableFile.current
      if (file) void applyTimetableFile(file, name)
    },
    [applyTimetableFile],
  )

  const changeTimetableBatch = useCallback(
    (batch: string) => commitTimetable({ ...timetableRef.current, batch }),
    [commitTimetable],
  )

  const saveTimetableClass = useCallback(
    (item: TimetableClass) => {
      const store = timetableRef.current
      const classes = upsertClass(store, item).classes
      commitTimetable({
        ...store,
        classes,
        batch: store.batch || defaultBatch(classes, '', ''),
      })
    },
    [commitTimetable],
  )

  const deleteTimetableClass = useCallback(
    (id: string) => commitTimetable(removeClass(timetableRef.current, id)),
    [commitTimetable],
  )

  const timetablePanel: TimetablePanelProps = {
    store: timetable,
    result: timetableResult,
    uploading: timetableUploading,
    onFile: applyTimetableFile,
    onSheet: changeTimetableSheet,
    onBatch: changeTimetableBatch,
    onSaveClass: saveTimetableClass,
    onDeleteClass: deleteTimetableClass,
  }

  async function askPermission() {
    const next = await askNotificationPermission({ manual: true })
    setPermission(next)
    if (isNativeApp()) setExactAlarm(await checkExactAlarm())
    if (next === 'granted' && isNativeApp()) {
      await syncClassAlerts(timetableRef.current.classes, timetableRef.current.batch)
      setReminderStatus(loadClassReminderStatus())
      setExactAlarm(await checkExactAlarm())
    }
  }

  // Class reminders: 15 minutes before each class of the chosen batch. The
  // phone OS keeps them, so they fire even when the app is closed. Re-sync
  // whenever the timetable, batch, permission or exact alarm access changes.
  useEffect(() => {
    if (!isNativeApp() || permission !== 'granted') return
    let cancelled = false
    void (async () => {
      await syncClassAlerts(timetable.classes, timetable.batch)
      if (cancelled) return
      setReminderStatus(loadClassReminderStatus())
      setExactAlarm(await checkExactAlarm())
    })()
    return () => {
      cancelled = true
    }
  }, [permission, timetable.classes, timetable.batch, exactAlarm])

  async function signOut() {
    await api.logout().catch(() => null)
    await clearCache().catch(() => null)
    await removeAllSavedFiles().catch(() => null)
    snapshotRef.current = null
    cacheRef.current = null
    setSnapshot(null)
    setCache(null)
    setSession((current) => (current ? { ...current, authenticated: false, username: null, fullName: null } : current))
    setStatus('idle')
    setNotifications([])
    notificationsRef.current = []
    forgetNotifications()
    // The calendar link lives in the same sealed vault, so it leaves with the session.
    setCalendarFeed({ connected: false, events: [] })
    setCalendarError(null)
  }

  const data = snapshot ?? cache?.snapshot ?? null
  const unread = notifications.filter((item) => !item.read).length
  const newKeys = useMemo(() => new Set(notifications.map((item) => item.id)), [notifications])
  const attendance = data?.attendance ?? []
  const firstRisk = attendance
    .map((course) => ({ course, stats: statsFor(course, target) }))
    .filter((entry) => entry.stats.total > 0 && (entry.stats.percent ?? 100) < target * 100)
    .sort((a, b) => (a.stats.percent ?? 0) - (b.stats.percent ?? 0))[0]

  const initials = initialsOf(displayNameOf(profile, session)) || '·'

  const lastSync = cache?.savedAt ?? data?.fetchedAt ?? null
  const offline = !session?.authenticated && Boolean(cache)

  const openAccess = (key: AccessKey) => {
    const scrollTo = (id: string) => {
      window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 90)
    }
    if (key === 'today') {
      setTab('overview')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else if (key === 'work') {
      setWorkTab('deadlines')
      setFilesCourse(null)
      setTab('work')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else if (key === 'calendar') {
      setTab('calendar')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else if (key === 'timetable') {
      setTab('tools')
      scrollTo('timetable')
    } else {
      setTab('tools')
      scrollTo('about')
    }
  }

  useEffect(() => {
    const openAlerts = () => setBellOpen(true)
    window.addEventListener('sit:open-alerts', openAlerts)
    return () => window.removeEventListener('sit:open-alerts', openAlerts)
  }, [])

  const overlays = (
    <>
      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSignedIn={() => {
          authRef.current = true
          setSession((current) => ({
            authenticated: true,
            username: current?.username ?? null,
            fullName: current?.fullName ?? null,
            lastSyncAt: null,
            vault: current?.vault ?? 'fallback',
          }))
          void api.session().then((next) => setSession(next)).catch(() => null)
          setStatus('syncing')
          window.setTimeout(() => void runSync(), 60)
        }}
      />
      <AndroidModal open={androidOpen} onClose={() => setAndroidOpen(false)} />

      <NotificationDrawer
        open={bellOpen}
        onClose={() => setBellOpen(false)}
        items={notifications}
        onRead={(item) => {
          const next = notifications.map((entry) => (entry.id === item.id ? { ...entry, read: true } : entry))
          setNotifications(next)
          notificationsRef.current = next
          rememberNotifications(next)
          void markNotificationsRead([item.id])
          if (item.url) window.open(item.url, '_blank', 'noopener')
        }}
        onReadAll={() => {
          const next = notifications.map((entry) => ({ ...entry, read: true }))
          setNotifications(next)
          notificationsRef.current = next
          rememberNotifications(next)
          void markNotificationsRead('all')
        }}
        onOpenSettings={() => {
          setBellOpen(false)
          if (!mobile) setTab('tools')
        }}
        mobile={mobile}
        prefs={prefs}
        onPrefsChange={changePrefs}
        permission={permission}
        onAskPermission={() => void askPermission()}
      />

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        mobile={mobile}
        profile={profile}
        session={session}
        onSave={changeProfile}
      />

      <FocusRoom assignment={focusTask} onClose={() => setFocusTask(null)} onVerify={() => void runSync()} />

      <Modal
        open={Boolean(courseModal)}
        onClose={() => setCourseModal(null)}
        title={courseModal?.courseName ?? 'Course'}
        subtitle={courseModal ? `${courseModal.sessions.length} sessions listed by the attendance plugin` : undefined}
        width="max-w-2xl"
      >
        {courseModal ? (
          <>
            <SessionTable course={courseModal} target={target} />
            <button
              type="button"
              onClick={() => {
                setFilesCourse(courseModal.courseId)
                setWorkTab('files')
                setCourseModal(null)
                setTab('work')
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              className="mt-4 inline-flex h-9 items-center gap-2 rounded-full border border-white/15 px-4 text-[12px] text-ink hover:border-white/30"
            >
              Open course files & tasks in Work
            </button>
          </>
        ) : null}
      </Modal>
    </>
  )

  if (mobile) {
    return (
      <>
        <MobileDeck
          session={session}
          data={data}
          status={status}
          error={error}
          target={target}
          privacy={privacy}
          unread={unread}
          lastSync={lastSync}
          syncNote={syncNote}
          offline={offline}
          onSignIn={() => setAuthOpen(true)}
          onSignOut={() => void signOut()}
          onSync={() => void runSync()}
          onPrivacy={() => setPrivacy((value) => !value)}
          onBell={() => setBellOpen(true)}
          onCourse={setCourseModal}
          onTarget={changeTarget}
          onClearCache={() => {
            void clearCache()
            setCache(null)
            cacheRef.current = null
          }}
          onAndroid={() => setAndroidOpen(true)}
          onRetry={() => void runSync()}
          onFocus={setFocusTask}
          profile={profile}
          onEditProfile={() => setProfileOpen(true)}
          prefs={prefs}
          onPrefs={changePrefs}
          permission={permission}
          onAskPermission={() => void askPermission()}
          exactAlarm={exactAlarm}
          reminderStatus={reminderStatus}
          onExactAlarm={() => void openExactAlarmSettings()}
          clockFormat={clockFormat}
          onClockFormat={changeClockFormat}
          calendarFeed={calendarFeed}
          calendarLoading={calendarLoading}
          calendarSaving={calendarSaving}
          calendarError={calendarError}
          onSaveCalendar={saveCalendar}
          onRemoveCalendar={removeCalendar}
          onRefreshCalendar={() => void loadCalendar()}
          timetablePanel={timetablePanel}
          courseWatch={courseWatch}
          onDismissCourseWatch={() => {
            saveCourseWatch([])
            setCourseWatch([])
          }}
        />
        {overlays}
      </>
    )
  }

  return (
    <div className={cx('relative min-h-screen bg-void', privacy && 'privacy-on')}>
      <div className="pointer-events-none fixed inset-x-0 top-0 h-64 " />

      <AccessBar
        clockFormat={clockFormat}
        active={tab === 'overview' ? 'today' : tab === 'planner' ? null : tab === 'work' ? 'work' : tab === 'calendar' ? 'calendar' : tab === 'tools' ? 'more' : null}
        onSelect={openAccess}
        classes={timetable.classes}
        batch={timetable.batch}
        onNextClick={() => {
          setTab('overview')
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
        extraCommands={[
          { label: 'Bunk planner', hint: 'Plan safe bunks', run: () => setTab('planner') },
          { label: 'Course files (Work)', hint: 'Real Moodle files, offline', run: () => { setFilesCourse(null); setWorkTab('files'); setTab('work') } },
          { label: 'Syllabus (Work)', hint: 'Moodle enrolled courses', run: () => { setFilesCourse(null); setWorkTab('syllabus'); setTab('work') } },
          { label: 'Notices', hint: 'Go to updates', run: () => setTab('updates') },
          { label: 'Attendance', hint: 'Go to today', run: () => setTab('overview') },
          { label: 'Upload timetable', hint: 'Open timetable', run: () => openAccess('timetable') },
          { label: 'About & changelog', hint: 'Version info', run: () => openAccess('more') },
        ]}
        right={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void runSync()}
                  disabled={!session?.authenticated || status === 'syncing'}
                  className="hidden size-9 place-items-center rounded-full border border-white/10 text-muted transition-colors hover:text-ink disabled:opacity-40 sm:grid"
                  aria-label="Sync now"
                  data-cursor="Sync now"
                >
                  {status === 'syncing' ? <Spinner className="size-3.5" /> : <RefreshCw className="size-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setPrivacy((value) => !value)}
                  className={cx(
                    'hidden size-9 place-items-center rounded-full border transition-colors sm:grid',
                    privacy ? 'border-[#e03131]/50 bg-[#e03131]/15 text-[#f2efe8]' : 'border-white/10 text-muted hover:text-ink',
                  )}
                  aria-label={privacy ? 'Show private data' : 'Hide private data'}
                  aria-pressed={privacy}
                  data-cursor={privacy ? 'Show numbers' : 'Privacy blur'}
                >
                  {privacy ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setBellOpen(true)}
                  className="relative grid size-9 place-items-center rounded-full border border-white/10 text-muted transition-colors hover:text-ink"
                  aria-label={`Notifications, ${unread} unread`}
                  data-cursor="Alerts"
                >
                  <Bell className="size-3.5" />
                  {unread > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-[#e03131] px-1 font-mono text-[8.5px] font-semibold text-black">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  ) : null}
                </button>
                {session?.authenticated ? (
                  <button
                    type="button"
                    onClick={() => setProfileOpen(true)}
                    className="group ml-1 flex items-center gap-2 rounded-full py-0.5 pl-1 pr-1 transition-colors hover:bg-white/[0.05]"
                    aria-label="Edit profile"
                    data-cursor="Profile"
                  >
                    <span className="hidden max-w-[130px] truncate text-[11.5px] text-muted md:block">
                      {displayNameOf(profile, session)}
                    </span>
                    <span className="relative grid size-8 place-items-center rounded-full border border-white/12 bg-white/[0.06] font-mono text-[10px] text-ink">
                      {initials || '·'}
                      <span className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full border border-void bg-white/[0.12] text-muted group-hover:text-ink">
                        <Pencil className="size-2" />
                      </span>
                    </span>
                  </button>
                ) : (
                  <Button size="sm" onClick={() => setAuthOpen(true)}>
                    <LogIn className="size-3.5" /> Sign in
                  </Button>
                )}
              </div>
        }
      />
      <Ticker
        items={['ATTENDANCE', 'DEADLINES', 'TIMETABLE', 'NOTICES', 'FILES', 'CALENDAR', 'MADE FOR SIT PUNE']}
        speed={26}
        className="!border-x-0 !py-1.5 !text-[9.5px]"
      />

      <main className="relative mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6">
        {offline ? (
          <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-[#f2efe8]/25 bg-[#f2efe8]/[0.07] px-4 py-3">
            <TriangleAlert className="size-4 shrink-0 text-[#f2efe8]" />
            <p className="flex-1 text-[12px] leading-relaxed text-[#f2efe8]">
              Read-only copy from this device, saved {lastSync ? new Date(lastSync).toLocaleString() : 'earlier'}. Sign in
              to refresh it from lms.sitpune.edu.in.
            </p>
            <Button size="sm" variant="outline" onClick={() => setAuthOpen(true)}>
              Sign in
            </Button>
          </div>
        ) : null}

        {session?.authenticated && session.vault === 'fallback' ? (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
            <ShieldQuestion className="size-4 shrink-0 text-[#f2efe8]" />
            <p className="text-[11.5px] leading-relaxed text-muted">
              The server is using its fallback vault key. Set <code className="font-mono text-[10.5px] text-body">VAULT_KEY</code> in
              the Worker to seal your session with a key only you control.
            </p>
          </div>
        ) : null}

        {error ? (
          <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-[#e03131]/30 bg-[#e03131]/[0.08] px-4 py-3">
            <TriangleAlert className="size-4 shrink-0 text-[#f2efe8]" />
            <p className="flex-1 text-[12px] leading-relaxed text-[#f2efe8]">{error}</p>
            <Button size="sm" variant="outline" onClick={() => void runSync()}>
              Retry
            </Button>
          </div>
        ) : null}

        {data?.warnings.length ? (
          <div className="mb-5 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
            <button
              type="button"
              onClick={() => setWarningsOpen((value) => !value)}
              className="flex w-full items-center gap-2 text-left text-[12px] text-body"
            >
              <TriangleAlert className="size-3.5 text-[#f2efe8]" />
              {data.warnings.length} parsing warning{data.warnings.length === 1 ? '' : 's'} — some Moodle pages could not be read
              <span className="ml-auto font-mono text-[10px] text-faint">{warningsOpen ? 'hide' : 'show'}</span>
            </button>
            {warningsOpen ? (
              <ul className="mt-2.5 space-y-1 border-t border-white/8 pt-2.5">
                {data.warnings.map((warning, index) => (
                  <li key={index} className="text-[11px] leading-relaxed text-muted">
                    · {warning}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {status === 'loading' ? (
          <div className="space-y-4">
            <Skeleton className="h-48 w-full" />
            <div className="grid gap-4 xl:grid-cols-2">
              <Skeleton className="h-64" />
              <Skeleton className="h-64" />
            </div>
          </div>
        ) : !data ? (
          <div className="py-10">
            <EmptyState
              icon={<LogIn className="size-5" />}
              title="Your deck is empty until you connect"
              body="No sample courses, no invented percentages. Sign in to lms.sitpune.edu.in and this page fills with your real semester: attendance, deadlines, notices and files."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button onClick={() => setAuthOpen(true)}>
                    <LogIn className="size-4" /> Connect Moodle
                  </Button>
                  <Button variant="outline" onClick={() => setAndroidOpen(true)}>
                    Android app
                  </Button>
                </div>
              }
            />
            {attendance.length === 0 ? (
              <div className="mx-auto mt-8 grid max-w-3xl gap-3 sm:grid-cols-3">
                {[
                  { title: 'Real session', body: 'The login hits the college portal, not a demo.' },
                  { title: 'Honest maths', body: 'Portal figure and marked sessions, side by side.' },
                  { title: 'Private vault', body: 'The cookie is encrypted on your device.' },
                ].map((item) => (
                  <div key={item.title} className="rounded-xl border border-white/8 bg-white/[0.02] p-4">
                    <p className="text-[12.5px] text-ink">{item.title}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted">{item.body}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <>
            <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
              <span className="flex items-center gap-1.5">
                <span className={cx('size-1.5 rounded-full', session?.authenticated ? 'bg-[#f2efe8]' : 'bg-[#f2efe8]')} />
                {session?.authenticated ? 'live session' : 'offline copy'}
              </span>
              <span>{data.courses.length} courses</span>
              <span>{data.assignments.length} tasks</span>
              <span>{data.announcements.length} notices</span>
              <span>{data.resources.length} files</span>
              <span className="ml-auto normal-case tracking-normal">
                {lastSync ? `synced ${new Date(lastSync).toLocaleTimeString()}` : 'not synced'}
              </span>
            </div>

            {firstRisk && tab !== 'tools' ? (
              <button
                type="button"
                onClick={() => {
                  setTab('overview')
                  setCourseModal(firstRisk.course)
                }}
                className="mb-5 flex w-full items-center gap-3 rounded-xl border border-[#e03131]/30 bg-[#e03131]/[0.08] px-4 py-3 text-left transition-colors hover:bg-[#e03131]/[0.12]"
              >
                <TriangleAlert className="size-4 shrink-0 text-[#f2efe8]" />
                <span className="flex-1 text-[12px] leading-relaxed text-[#f2efe8]">
                  <strong className="font-medium text-ink">{firstRisk.course.courseName}</strong> is at{' '}
                  <span className="private">{formatPercent(firstRisk.stats.percent)}</span> — attend the next{' '}
                  <span className="private">{firstRisk.stats.mustAttend}</span> classes to reach {Math.round(target * 100)}%.
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#f2efe8]">open</span>
              </button>
            ) : null}

            {tab === 'overview' ? (
              <>
                <TodayCard
                  classes={timetable.classes}
                  batch={timetable.batch}
                  moodleEvents={data.calendarEvents ?? []}
                  uploading={timetableUploading}
                  result={timetableResult}
                  clockFormat={clockFormat}
                  onFile={applyTimetableFile}
                  goCalendar={() => setTab('calendar')}
                  goTimetable={() => setTab('tools')}
                />
                <button
                  type="button"
                  onClick={() => {
                    setTab('planner')
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className="glass mb-5 flex w-full items-center gap-4 rounded-[22px] border border-white/8 p-5 text-left transition-colors hover:border-[#e03131]/60"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-full border border-white/12 bg-white/[0.06] text-[#f2efe8]">
                    <CalendarDays className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-faint">Bunk Planner</span>
                    <span className="mt-1 block text-[14px] font-medium text-ink">
                      You can bunk <span className="private text-[#f2efe8]">{aggregateAttendanceSafe(attendance, target)}</span> more classes at {Math.round(target * 100)}%
                    </span>
                    <span className="mt-0.5 block text-[11px] text-muted">Moodle attendance, recovery to 75% and 80%, days missed and the cheapest day to skip.</span>
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">open →</span>
                </button>
                <NextUp
                  assignments={data.assignments}
                  calendarEvents={calendarFeed?.events ?? []}
                  onOpenWork={() => setTab('work')}
                  onOpenCalendar={() => setTab('calendar')}
                />
                <AttendanceView
                  attendance={attendance}
                  target={target}
                  onTargetChange={changeTarget}
                  isNew={(key) => newKeys.has(key)}
                  onOpenCourse={setCourseModal}
                />
              </>
            ) : null}

            {tab === 'planner' ? (
              <BunkPlanner
                attendance={attendance}
                target={target}
                onTargetChange={changeTarget}
                classes={timetable.classes}
                batch={timetable.batch}
                lastSync={lastSync}
                syncNote={syncNote}
                onOpenTimetable={() => {
                  setTab('tools')
                  window.setTimeout(() => document.getElementById('timetable')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 90)
                }}
                onSync={() => void runSync()}
                onBack={() => {
                  setTab('overview')
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                studentName={displayNameOf(profile, session)}
              />
            ) : null}

            {tab === 'work' ? (
              <WorkHub
                data={data}
                lastSync={lastSync}
                syncNote={syncNote}
                syncing={status === 'syncing'}
                onSync={() => void runSync()}
                onFocus={setFocusTask}
                timetableSubjects={[...new Set(timetable.classes.map((item) => item.subject))]}
                initialTab={workTab}
                initialCourseFilter={filesCourse}
              />
            ) : null}

            {tab === 'calendar' ? (
              <div id="calendar" className="scroll-mt-24">
                <CalendarPanel
                  snapshot={data}
                  feed={calendarFeed?.events ?? []}
                  timetable={timetable.classes}
                  batch={timetable.batch}
                />
              </div>
            ) : null}

            {tab === 'updates' ? (
              <UpdatesView announcements={data.announcements} resources={data.resources} newKeys={newKeys} />
            ) : null}

            {tab === 'tools' ? (
              <ToolsView
                profile={profile}
                onEditProfile={() => setProfileOpen(true)}
                session={session}
                calendarFeed={calendarFeed}
                calendarLoading={calendarLoading}
                calendarSaving={calendarSaving}
                calendarError={calendarError}
                onSaveCalendar={saveCalendar}
                onRemoveCalendar={removeCalendar}
                onRefreshCalendar={() => void loadCalendar()}
                onOpenFiles={() => { setFilesCourse(null); setWorkTab('files'); setTab('work'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
                snapshot={data}
                target={target}
                onTargetChange={changeTarget}
                prefs={prefs}
                onPrefsChange={changePrefs}
                permission={permission}
                onAskPermission={() => void askPermission()}
                exactAlarm={exactAlarm}
                reminderStatus={reminderStatus}
                onExactAlarm={() => void openExactAlarmSettings()}
                onSignOut={() => void signOut()}
                onSync={() => void runSync()}
                onClearCache={() => {
                  void clearCache()
                  setCache(null)
                  cacheRef.current = null
                }}
                clockFormat={clockFormat}
                onChangeClockFormat={changeClockFormat}
                syncing={status === 'syncing'}
                vaultMode={session?.vault ?? 'fallback'}
                lastSync={lastSync}
                timetablePanel={timetablePanel}
              />
            ) : null}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="flex items-center gap-2 text-[11.5px] text-muted hover:text-ink"
              >
                <ArrowLeft className="size-3.5" /> Back to the landing page
              </button>
              <div className="flex items-center gap-3">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-faint">
                  auto-sync every 5 minutes
                </span>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-faint opacity-50">{APP_CREDIT}</span>
                {session?.authenticated ? (
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="flex items-center gap-1.5 text-[11.5px] text-muted hover:text-[#f2efe8]"
                  >
                    <LogOut className="size-3.5" /> Sign out
                  </button>
                ) : null}
              </div>
            </div>
          </>
        )}
      </main>

      {overlays}
    </div>
  )
}

function aggregateAttendanceSafe(attendance: CourseAttendance[], target: number): number {
  let attended = 0
  let total = 0
  for (const course of attendance) {
    const stats = statsFor(course, target)
    attended += stats.attended
    total += stats.total
  }
  if (total <= 0) return 0
  return Math.max(0, Math.floor(((attended - target * total) / target) + 1e-9))
}

function NextUp({
  assignments,
  calendarEvents,
  onOpenWork,
  onOpenCalendar,
}: {
  assignments: Assignment[]
  calendarEvents: CalendarEventDto[]
  onOpenWork: () => void
  onOpenCalendar: () => void
}) {
  const now = Date.now()
  const nextDue =
    [...assignments]
      .filter(
        (item) =>
          item.dueAt && item.status !== 'submitted' && item.status !== 'graded' && Date.parse(item.dueAt) >= now,
      )
      .sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!))[0] ?? null
  const nextEvent = nextCalendarEvent(eventsFromFeed(calendarEvents), now)
  if (!nextDue && !nextEvent) return null

  const cardCls =
    'glass flex w-full items-start gap-3 rounded-[20px] border border-white/8 p-4 text-left transition-colors hover:border-white/20'

  return (
    <div className="mb-5 grid gap-3 sm:grid-cols-2">
      {nextDue && nextDue.dueAt ? (
        <button type="button" onClick={onOpenWork} className={cardCls}>
          <span className="mt-0.5 size-2 shrink-0 rounded-full" style={{ background: '#e03131' }} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-faint">Next deadline</span>
            <span className="mt-1 block truncate text-[13.5px] font-medium text-ink">{nextDue.name}</span>
            <span className="mt-0.5 block truncate text-[11px] text-muted">
              {nextDue.courseName} ·{' '}
              {new Date(nextDue.dueAt).toLocaleString(undefined, {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </span>
          <CalendarClock className="size-4 shrink-0 text-muted" />
        </button>
      ) : null}
      {nextEvent ? (
        <button type="button" onClick={onOpenCalendar} className={cardCls}>
          <span className="mt-0.5 size-2 shrink-0 rounded-full" style={{ background: '#0a0a0a' }} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-faint">
              Next on calendar
            </span>
            <span className="mt-1 block truncate text-[13.5px] font-medium text-ink">{nextEvent.title}</span>
            <span className="mt-0.5 block truncate text-[11px] text-muted">
              {new Date(nextEvent.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })},{' '}
              {eventTimeLabel(nextEvent)}
              {nextEvent.location ? ` · ${nextEvent.location}` : ''}
            </span>
          </span>
          <CalendarDays className="size-4 shrink-0 text-muted" />
        </button>
      ) : null}
    </div>
  )
}

function SessionTable({ course, target }: { course: CourseAttendance; target: number }) {
  const stats = statsFor(course, target)
  const tone: Record<string, string> = {
    present: 'text-[#f2efe8]',
    late: 'text-[#f2efe8]',
    absent: 'text-[#f2efe8]',
    excused: 'text-[#f2efe8]',
    unmarked: 'text-muted',
  }
  if (course.sessions.length === 0) {
    return (
      <p className="text-[12.5px] leading-relaxed text-muted">
        The plugin shows a percentage ({formatPercent(stats.officialPercent)}) but no individual session rows, so the
        self-calculated figure cannot be verified for this course.
      </p>
    )
  }
  return (
    <div className="max-h-[60vh] overflow-y-auto rounded-xl border border-white/8">
      <table className="w-full text-left">
        <thead className="sticky top-0 bg-[#141414]">
          <tr className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">
            <th className="px-3 py-2.5 font-normal">Date</th>
            <th className="px-3 py-2.5 font-normal">Session</th>
            <th className="px-3 py-2.5 text-right font-normal">Mark</th>
          </tr>
        </thead>
        <tbody>
          {[...course.sessions].reverse().map((session) => (
            <tr key={session.id} className="border-t border-white/[0.06]">
              <td className="px-3 py-2 text-[11.5px] text-body">
                {new Date(session.date).toLocaleDateString(undefined, { day: '2-digit', month: 'short' })}
              </td>
              <td className="px-3 py-2 text-[11.5px] text-muted">{session.description || '—'}</td>
              <td className={cx('px-3 py-2 text-right font-mono text-[10.5px] uppercase', tone[session.status])}>{session.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-center justify-between border-t border-white/8 px-3 py-2.5">
        <Pill>{stats.attended}/{stats.total} attended</Pill>
        <a href={course.sourceUrl ?? '#'} target="_blank" rel="noreferrer" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted hover:text-ink">
          open in Moodle
        </a>
      </div>
    </div>
  )
}
