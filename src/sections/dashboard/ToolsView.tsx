/* Made By Aditya Singh */
import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Info,
  CalendarDays,
  Database,
  Download,
  LogOut,
  Pencil,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  Volume2,
} from 'lucide-react'

import type { CalendarFeedResponse } from '../../lib/api'
import type { MoodleSnapshot } from '../../shared/types'
import type { Prefs } from '../../lib/diff'
import { downloadIcs } from '../../lib/diff'
import type { Profile } from '../../lib/profile'
import { displayNameOf, initialsOf } from '../../lib/profile'
import { cx } from '../../lib/cx'
import { Button, Eyebrow, GlassCard, Pill, Toggle } from '../../components/ui'
import { MoodleHub } from '../../components/MoodleHub'
import { CalendarSync } from '../../components/CalendarSync'
import { TimetableUpload } from '../../components/TimetableUpload'
import { AboutCard } from '../../components/AboutCard'
import type { TimetablePanelProps } from '../../components/TimetableUpload'
import { filterClasses } from '../../lib/timetable'
import { isNativeApp, openNotificationSettings } from '../../lib/notify'
import type { ClassReminderStatus, ExactAlarmState } from '../../lib/notify'
import { permissionMessage } from '../../lib/notificationPlan'
import { LiveClock } from '../../components/LiveClock'
import type { ClockFormat } from '../../lib/clock'
import { APP_APK_PATH, APP_CREDIT, APP_REPO_URL } from '../../lib/brand'
import { APP_VERSION, WHATS_NEW } from '../../lib/version'
import { buildDateLabel, buildIdOf, useVersionPayload } from '../../lib/useVersionPayload'

export function ToolsView({
  snapshot,
  target,
  onTargetChange,
  prefs,
  onPrefsChange,
  permission,
  onAskPermission,
  exactAlarm,
  reminderStatus,
  onExactAlarm,
  onSignOut,
  onSync,
  onClearCache,
  syncing,
  vaultMode,
  lastSync,
  profile,
  onEditProfile,
  session,
  calendarFeed,
  calendarLoading,
  calendarSaving,
  calendarError,
  onSaveCalendar,
  onRemoveCalendar,
  onRefreshCalendar,
  onOpenFiles,
  timetablePanel,
  clockFormat = '24',
  onChangeClockFormat,
}: {
  snapshot: MoodleSnapshot | null
  target: number
  onTargetChange: (value: number) => void
  prefs: Prefs
  onPrefsChange: (prefs: Prefs) => void
  permission: NotificationPermission | 'unsupported'
  onAskPermission: () => void
  exactAlarm: ExactAlarmState
  reminderStatus: ClassReminderStatus | null
  onExactAlarm: () => void
  onSignOut: () => void
  onSync: () => void
  onClearCache: () => void
  syncing: boolean
  vaultMode: 'secret' | 'fallback'
  lastSync: string | null
  profile: Profile
  onEditProfile: () => void
  session: { fullName: string | null; username: string | null } | null
  calendarFeed: CalendarFeedResponse | null
  calendarLoading: boolean
  calendarSaving: boolean
  calendarError: string | null
  onSaveCalendar: (url: string) => Promise<boolean>
  onRemoveCalendar: () => Promise<void>
  onRefreshCalendar: () => void
  onOpenFiles?: () => void
  timetablePanel: TimetablePanelProps
  clockFormat?: ClockFormat
  onChangeClockFormat: (format: ClockFormat) => void
}) {
  const name = displayNameOf(profile, session)
  const classCount = filterClasses(timetablePanel.store.classes, timetablePanel.store.batch).length
  const baseUrl = snapshot?.baseUrl ?? 'https://lms.sitpune.edu.in'
  const [panel, setPanel] = useState<'root' | 'settings' | 'about'>('root')
  const versionPayload = useVersionPayload()
  const buildDate = buildDateLabel(versionPayload)
  const buildId = buildIdOf(versionPayload)
  const graded = useMemo(() => (snapshot?.assignments ?? []).filter((item) => item.status === 'graded'), [snapshot])
  const byCourse = useMemo(() => {
    const map = new Map<string, typeof graded>()
    for (const item of graded) {
      const list = map.get(item.courseName) ?? []
      list.push(item)
      map.set(item.courseName, list)
    }
    return [...map.entries()]
  }, [graded])

  if (panel === 'root') {
    return (
      <div className="mx-auto max-w-2xl space-y-4" id="more">
        <div className="flex items-end justify-between gap-3">
          <div>
            <Eyebrow>05 / More</Eyebrow>
            <h1 className="mt-1 text-[26px] font-medium tracking-tight text-ink">More</h1>
            <p className="mt-1 text-[12px] text-muted">Profile, settings and about — no long scroll.</p>
          </div>
          <span className="red-block sticker !rotate-[1deg] !px-2.5 !py-1 !text-[10px] !font-bold">{APP_CREDIT}</span>
        </div>
        <button
          type="button"
          onClick={onEditProfile}
          className="glass flex w-full items-center gap-4 rounded-[22px] border border-white/8 p-5 text-left transition-colors hover:border-white/25"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full border border-white/12 bg-white/[0.06] font-mono text-[13px] text-ink">
            {initialsOf(name) || '·'}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-medium text-ink">{name || 'Edit profile'}</span>
            <span className="mt-0.5 block truncate text-[11.5px] text-muted">
              {[profile.programme, profile.batch, session?.username].filter(Boolean).join(' · ') || 'Add your programme and batch'}
            </span>
            <span className="mt-2 inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#f2efe8]">
              <Pencil className="size-3" /> Edit profile
            </span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-muted" />
        </button>
        <button
          type="button"
          onClick={() => setPanel('settings')}
          className="glass flex w-full items-center gap-4 rounded-[22px] border border-white/8 p-5 text-left transition-colors hover:border-white/25"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full border border-white/12 bg-white/[0.06] text-[#f2efe8]">
            <Settings className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium text-ink">Settings</span>
            <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted">
              Moodle hub, timetable, appearance, alert settings, notices and files, blur, sync and data.
            </span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-muted" />
        </button>
        <button
          type="button"
          onClick={() => setPanel('about')}
          className="glass flex w-full items-center gap-4 rounded-[22px] border border-white/8 p-5 text-left transition-colors hover:border-white/25"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full border border-white/12 bg-white/[0.06] text-[#f2efe8]">
            <Info className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium text-ink">About</span>
            <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted">
              Version {APP_VERSION}, build facts, what's new, changelog, Android APK and credits.
            </span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-muted" />
        </button>
        <p className="pt-1 text-center font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">{APP_CREDIT}</p>
      </div>
    )
  }

  if (panel === 'about') {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <button
          type="button"
          onClick={() => setPanel('root')}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 px-3.5 text-[12px] text-body hover:text-ink"
        >
          <ArrowLeft className="size-3.5" /> More
        </button>
        <AboutCard />
        <p className="text-center font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">{APP_CREDIT}</p>
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setPanel('root')}
        className="mb-4 inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 px-3.5 text-[12px] text-body hover:text-ink"
      >
        <ArrowLeft className="size-3.5" /> More
      </button>
    <div className="grid gap-4 xl:grid-cols-2">
      <GlassCard className="p-6 xl:col-span-2" hover={false}>
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-full border border-white/12 bg-white/[0.06] font-mono text-[15px] text-ink">
            {initialsOf(name) || '·'}
          </span>
          <div className="min-w-0 flex-1">
            <Eyebrow>Your profile</Eyebrow>
            <h3 className="mt-1.5 truncate text-[18px] text-ink">{name || 'Not signed in'}</h3>
            <p className="mt-0.5 text-[11.5px] text-muted">
              {[profile.programme, profile.batch].filter(Boolean).join(' · ') || 'Add your programme and batch'}
              {session?.username ? ` · ${session.username}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={onEditProfile}>
              <Pencil className="size-3.5" /> Edit profile
            </Button>
            <a
              href={`${baseUrl.replace(/\/$/, '')}/user/profile.php`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 px-3.5 text-[12.5px] text-body hover:text-ink"
            >
              College record <ArrowUpRight className="size-3" />
            </a>
          </div>
        </div>
      </GlassCard>

      <GlassCard className="p-6 xl:col-span-2" hover={false}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Eyebrow>Moodle hub</Eyebrow>
            <h3 className="mt-2 text-[16px] text-ink">Open the portal without hunting for a link</h3>
            <p className="mt-1.5 max-w-xl text-[12px] leading-relaxed text-muted">
              Every page here opens the real lms.sitpune.edu.in in a new tab, signed in with your session.
            </p>
          </div>
          <a
            href={baseUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 px-3.5 text-[12.5px] text-body hover:text-ink"
          >
            Main Moodle site <ArrowUpRight className="size-3" />
          </a>
        </div>
        <div className="mt-4">
          <MoodleHub baseUrl={baseUrl} compact />
        </div>
      </GlassCard>

      <div className="xl:col-span-2">
        <CalendarSync
          feed={calendarFeed}
          loading={calendarLoading}
          saving={calendarSaving}
          error={calendarError}
          onSave={onSaveCalendar}
          onRemove={onRemoveCalendar}
          onRefresh={onRefreshCalendar}
        />
      </div>

      <div id="timetable" className="scroll-mt-24 xl:col-span-2">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#f2efe8]/25 pb-3">
          <div>
            <Eyebrow>02 / Timetable</Eyebrow>
            <h3 className="mt-1.5 text-[18px] text-ink">Any semester, your batch</h3>
          </div>
          <LiveClock format={clockFormat} />
        </div>
        <TimetableUpload {...timetablePanel} clockFormat={clockFormat} />
        <div className="mt-5 border-t border-white/8 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Eyebrow>Course files</Eyebrow>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                Real Moodle notes, slides and question papers are in Work &gt; Files. Save them for offline use there.
              </p>
            </div>
            {onOpenFiles ? (
              <Button size="sm" variant="outline" onClick={onOpenFiles}>
                Open Work &gt; Files
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      <GlassCard className="p-6" hover={false}>
        <Eyebrow>Appearance</Eyebrow>
        <h3 className="mt-2 text-[16px] text-ink">Clock format</h3>
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
          Default is the 24 hour look. 12 hour adds am/pm to the header clock, Today card and class times. Reminders
          still fire at the same time.
        </p>
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/8 pt-4">
          <span className="text-[13px] text-ink">Time shown as</span>
          <div className="flex gap-1.5">
            {(['24', '12'] as ClockFormat[]).map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => onChangeClockFormat(choice)}
                aria-pressed={clockFormat === choice}
                className={cx(
                  'h-9 border-2 px-3.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] transition-colors',
                  clockFormat === choice
                    ? 'border-[#e03131] bg-[#e03131] text-[#f2efe8]'
                    : 'border-[#f2efe8]/25 text-[#d6d2c8] hover:border-[#f2efe8]/60 hover:text-ink',
                )}
              >
                {choice === '24' ? '24 hour' : '12 hour'}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-faint">
          Now: {clockFormat === '24' ? '24 hour · 09:00' : '12 hour · 09:00 am'}
        </p>
      </GlassCard>

      <GlassCard className="p-6" hover={false}>
        <Eyebrow>App and version</Eyebrow>
        <h3 className="mt-2 text-[16px] text-ink">SIT Zine {APP_VERSION}</h3>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-white/8 pt-4">
          <div>
            <dt className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-faint">Version</dt>
            <dd className="mt-1 font-mono text-[12.5px] font-bold text-ink">{APP_VERSION}</dd>
          </div>
          <div>
            <dt className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-faint">Built on</dt>
            <dd className="mt-1 font-mono text-[12.5px] font-bold text-ink">{buildDate}</dd>
          </div>
        </dl>
        <p className="mt-4 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#e03131]">What&apos;s new</p>
        <ul className="mt-2 space-y-1.5">
          {WHATS_NEW.map((line, index) => (
            <li key={index} className="flex gap-2 text-[12px] leading-relaxed text-body">
              <span className="font-mono text-[10px] font-bold text-[#e03131]">{String(index + 1).padStart(2, '0')}</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-white/8 pt-4">
          <a
            href={APP_APK_PATH}
            download
            className="inline-flex h-9 items-center gap-2 border-2 border-[#e03131] bg-[#e03131] px-3.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#f2efe8]"
          >
            <Download className="size-3.5" /> Download APK
          </a>
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">build {buildId}</span>
        </div>
      </GlassCard>

      <GlassCard className="p-6" hover={false}>
        <Eyebrow>Threshold</Eyebrow>
        <h3 className="mt-2 text-[16px] text-ink">Your minimum attendance</h3>
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
          Every safe-bunk and recovery figure is recalculated the moment you change this.
        </p>
        <div className="mt-4 flex gap-2">
          {[0.65, 0.75, 0.8, 0.85].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => onTargetChange(value)}
              className={cx(
                'h-10 flex-1 rounded-xl border font-mono text-[12px] transition-colors',
                Math.abs(target - value) < 0.001
                  ? 'border-transparent bg-[#e03131] text-black'
                  : 'border-white/12 text-muted hover:border-white/25 hover:text-ink',
              )}
            >
              {Math.round(value * 100)}%
            </button>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/8 pt-4">
          <div>
            <p className="text-[13px] text-ink">{isNativeApp() ? 'Phone notifications' : 'Web notifications'}</p>
            <p className="mt-0.5 text-[11.5px] text-muted">
              {permission === 'granted' && isNativeApp()
                ? reminderStatus && reminderStatus.count > 0
                  ? `${reminderStatus.count} class reminder${reminderStatus.count === 1 ? '' : 's'} set${reminderStatus.batch ? ` for batch ${reminderStatus.batch}` : ''} · 15 min before each class.`
                  : 'Phone notifications are on. No class reminders booked yet.'
                : permissionMessage(permission, isNativeApp())}
            </p>
            {isNativeApp() && permission === 'granted' && exactAlarm === 'denied' ? (
              <button
                type="button"
                onClick={onExactAlarm}
                className="mt-1.5 text-[11px] font-semibold text-[#e03131] underline"
              >
                Allow exact reminders
              </button>
            ) : null}
          </div>
          {permission === 'denied' && isNativeApp() ? (
            <Button size="sm" variant="primary" onClick={() => void openNotificationSettings()}>
              <Settings className="size-3.5" /> Open settings
            </Button>
          ) : (
            <Button
              size="sm"
              variant={permission === 'granted' ? 'outline' : 'primary'}
              onClick={onAskPermission}
              disabled={permission !== 'default'}
            >
              <BellRing className="size-3.5" />
              {permission === 'granted' ? 'On' : permission === 'denied' ? 'Blocked' : 'Enable'}
            </Button>
          )}
        </div>
      </GlassCard>

      <GlassCard className="p-6" hover={false}>
        <Eyebrow>Notification preferences</Eyebrow>
        <h3 className="mt-2 text-[16px] text-ink">What is allowed to reach you</h3>
        <div className="mt-2 divide-y divide-white/[0.06]">
          <Toggle
            checked={prefs.live}
            onChange={(value) => onPrefsChange({ ...prefs, live: value })}
            label="Realtime alerts"
            description="Check the portal every minute and raise an alert on this device."
          />
          <Toggle
            checked={prefs.announcements}
            onChange={(value) => onPrefsChange({ ...prefs, announcements: value })}
            label="Announcements & circulars"
            description="New notices from any enrolled course."
          />
          <Toggle
            checked={prefs.assignments}
            onChange={(value) => onPrefsChange({ ...prefs, assignments: value })}
            label="Deadlines & grades"
            description="New tasks, moved deadlines, released scores."
          />
          <Toggle
            checked={prefs.resources}
            onChange={(value) => onPrefsChange({ ...prefs, resources: value })}
            label="New study material"
            description="Slides, notes and lab manuals."
          />
          <Toggle
            checked={prefs.attendance}
            onChange={(value) => onPrefsChange({ ...prefs, attendance: value })}
            label="Attendance marks"
            description="A session marked present, late or absent."
          />
          <Toggle
            checked={prefs.quietHours.enabled}
            onChange={(value) =>
              onPrefsChange({ ...prefs, quietHours: { ...prefs.quietHours, enabled: value } })
            }
            label="Quiet hours"
            description={`Silence alerts from ${prefs.quietHours.start}:00 to ${prefs.quietHours.end}:00.`}
          />
        </div>
        <div className="mt-3 flex items-center gap-3">
          <label className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-faint">
            From
            <select
              value={prefs.quietHours.start}
              onChange={(event) =>
                onPrefsChange({ ...prefs, quietHours: { ...prefs.quietHours, start: Number(event.target.value) } })
              }
              className="rounded-lg border border-white/12 bg-black/40 px-2 py-1 text-[11px] text-ink"
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={hour}>
                  {String(hour).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-faint">
            To
            <select
              value={prefs.quietHours.end}
              onChange={(event) =>
                onPrefsChange({ ...prefs, quietHours: { ...prefs.quietHours, end: Number(event.target.value) } })
              }
              className="rounded-lg border border-white/12 bg-black/40 px-2 py-1 text-[11px] text-ink"
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={hour}>
                  {String(hour).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </label>
          <Volume2 className="ml-auto size-4 text-muted" />
        </div>
      </GlassCard>

      <GlassCard className="p-6" hover={false}>
        <Eyebrow>Marks vault</Eyebrow>
        <h3 className="mt-2 text-[16px] text-ink">Graded work, as Moodle reports it</h3>
        {byCourse.length === 0 ? (
          <p className="mt-3 text-[12px] leading-relaxed text-muted">
            No graded items have been released yet. Scores appear here with the exact value Moodle prints; no weights are
            invented.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {byCourse.map(([courseName, items]) => (
              <div key={courseName} className="rounded-xl border border-white/8 bg-black/25 p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-faint">{courseName}</p>
                <div className="mt-2 space-y-1.5">
                  {items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3">
                      <a href={item.url} target="_blank" rel="noreferrer" className="truncate text-[12px] text-body hover:text-ink">
                        {item.name}
                      </a>
                      <span className="private shrink-0 font-mono text-[11px] text-[#f2efe8]">{item.grade ?? '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-[10.5px] leading-relaxed text-faint">
          CIE totals need the official weight per assessment. Moodle usually hides those weights, so this vault reports
          raw scores only.
        </p>
      </GlassCard>

      <GlassCard className="p-6" hover={false}>
        <Eyebrow>Calendar & data</Eyebrow>
        <h3 className="mt-2 text-[16px] text-ink">Take your semester with you</h3>
        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            onClick={() =>
              snapshot &&
              downloadIcs(snapshot, { timetable: timetablePanel.store.classes, batch: timetablePanel.store.batch })
            }
            disabled={!snapshot}
            className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-black/25 px-3.5 py-3 text-left transition-colors hover:border-white/25 disabled:opacity-40"
          >
            <Download className="size-4 text-[#f2efe8]" />
            <span className="flex-1">
              <span className="block text-[12.5px] text-ink">Export deadlines and classes as .ics</span>
              <span className="block text-[10.5px] text-muted">
                {snapshot?.assignments.filter((item) => item.dueAt).length ?? 0} deadlines with a 6-hour alarm
                {classCount > 0 ? ` · ${classCount} weekly class${classCount === 1 ? '' : 'es'}` : ''}
              </span>
            </span>
            <CalendarDays className="size-4 text-muted" />
          </button>

          <button
            type="button"
            onClick={onSync}
            disabled={syncing}
            className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-black/25 px-3.5 py-3 text-left transition-colors hover:border-white/25 disabled:opacity-40"
          >
            <RefreshCw className={cx('size-4 text-[#f2efe8]', syncing && 'animate-spin')} />
            <span className="flex-1">
              <span className="block text-[12.5px] text-ink">Sync now</span>
              <span className="block text-[10.5px] text-muted">
                {lastSync ? `Last successful sync ${new Date(lastSync).toLocaleString()}` : 'Not synced yet'}
              </span>
            </span>
          </button>

          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/25 px-3.5 py-3">
            <Database className="size-4 text-[#f2efe8]" />
            <span className="flex-1">
              <span className="block text-[12.5px] text-ink">Offline vault</span>
              <span className="block text-[10.5px] text-muted">The last snapshot is cached on this device only.</span>
            </span>
            <button
              type="button"
              onClick={onClearCache}
              className="grid size-8 place-items-center rounded-full border border-white/12 text-muted hover:text-ink"
              aria-label="Clear cached snapshot"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/8 pt-4">
          <Pill tone={vaultMode === 'secret' ? 'good' : 'warn'}>
            <ShieldCheck className="size-3" /> vault: {vaultMode}
          </Pill>
          <span className="text-[10.5px] leading-relaxed text-muted">
            {vaultMode === 'secret'
              ? 'Your own VAULT_KEY seals the session cookie.'
              : 'Set VAULT_KEY in the Worker to seal the cookie with your own key.'}
          </span>
        </div>

        <Button variant="outline" size="sm" className="mt-4" onClick={onSignOut}>
          <LogOut className="size-3.5" /> Erase session from this device
        </Button>
      </GlassCard>

      <div id="about" className="scroll-mt-24 xl:col-span-2">
        <GlassCard className="mb-4 p-5" hover={false}>
          <Eyebrow>About</Eyebrow>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-body">
            <span className="font-semibold text-ink">{APP_CREDIT}</span>
            <a href={APP_REPO_URL} target="_blank" rel="noreferrer" className="ink-underline inline-flex items-center gap-1 text-[#f2efe8]">
              Project on GitHub <ArrowUpRight className="size-3" />
            </a>
          </div>
          <p className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-faint opacity-60">
            Independent student project · MIT licence · not affiliated with SIT Pune
          </p>
        </GlassCard>
        <AboutCard />
      </div>
    </div>
    </>
  )
}
