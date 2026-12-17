/* Made By Aditya Singh */
/*
  Phone MORE tab (v2.6): three calm cards only —
  Edit profile, Settings and About. Settings opens as its own paper panel with
  Moodle hub, timetable, appearance, alert settings, notices and files, blur,
  sync and data controls. Made By Aditya Singh.
*/
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BellOff,
  BellRing,
  CalendarDays,
  Clock,
  Download,
  Eye,
  EyeOff,
  Info,
  LogIn,
  LogOut,
  Megaphone,
  Pencil,
  Radio,
  RefreshCw,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Upload,
  Users,
} from 'lucide-react'

import type { CourseAttendance, SessionState } from '../../shared/types'
import type { CalendarFeedResponse } from '../../lib/api'
import type { Prefs } from '../../lib/diff'
import type { Profile } from '../../lib/profile'
import { displayNameOf, initialsOf } from '../../lib/profile'
import type { ClassReminderStatus, ExactAlarmState } from '../../lib/notify'
import { isNativeApp, openNotificationSettings } from '../../lib/notify'
import { permissionMessage } from '../../lib/notificationPlan'
import { cx } from '../../lib/cx'
import type { ClockFormat } from '../../lib/clock'
import { APP_APK_PATH, APP_CREDIT, APP_NAME, APP_REPO_URL } from '../../lib/brand'
import { APP_VERSION, APP_VERSION_LABEL } from '../../lib/version'
import { batchOptions, defaultBatch } from '../../lib/timetable'
import type { TimetablePanelProps } from '../../components/TimetableUpload'
import { CalendarSync } from '../../components/CalendarSync'
import { MoodleHub } from '../../components/MoodleHub'
import { AboutCard } from '../../components/AboutCard'

const card = 'rounded-[26px] border border-[#0a0a0a] bg-white'
const ink = 'text-[#0a0a0a]'
const soft = 'text-[#56524a]'

export interface YouProps {
  session: (SessionState & { vault: 'secret' | 'fallback' }) | null
  attendance: CourseAttendance[]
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
  onOpenFiles?: () => void
  clockFormat: ClockFormat
  onClockFormat: (format: ClockFormat) => void
  onOpenTimetable: () => void
}

export function Switch({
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

function ValueRow({
  icon: Icon,
  label,
  hint,
  value,
  onClick,
  href,
  download,
  external,
}: {
  icon: typeof Eye
  label: string
  hint?: string
  value?: ReactNode
  onClick?: () => void
  href?: string
  download?: boolean
  external?: boolean
}) {
  const inner = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[#d0cabd] text-[#0a0a0a]">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx('block text-[13.5px] font-semibold', ink)}>{label}</span>
        {hint ? <span className={cx('block truncate text-[11.5px]', soft)}>{hint}</span> : null}
      </span>
      {value !== undefined && value !== null ? (
        <span className={cx('max-w-[44%] shrink-0 truncate text-right text-[12px] font-semibold', soft)}>{value}</span>
      ) : null}
      {href ? (
        external ? <ArrowUpRight className="size-4 shrink-0 text-[#6f6a60]" /> : <ArrowRight className="size-4 shrink-0 text-[#6f6a60]" />
      ) : onClick ? (
        <ArrowRight className="size-4 shrink-0 text-[#6f6a60]" />
      ) : null}
    </>
  )
  const cls = 'flex w-full items-center gap-3 px-4 py-3.5 text-left'
  if (href) {
    return (
      <a href={href} {...(download ? { download: '' } : {})} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})} className={cls}>
        {inner}
      </a>
    )
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {inner}
      </button>
    )
  }
  return <div className={cls}>{inner}</div>
}

function ActionButton({ children, onClick, tone = 'dark' }: { children: ReactNode; onClick?: () => void; tone?: 'dark' | 'light' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'mx-4 mb-3.5 flex h-10 w-[calc(100%-2rem)] items-center justify-center gap-2 rounded-[14px] text-[12.5px] font-semibold',
        tone === 'dark' ? 'bg-[#0a0a0a] text-white' : 'border border-[#0a0a0a] bg-white text-[#0a0a0a]',
      )}
    >
      {children}
    </button>
  )
}

function PanelHead({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-[#0a0a0a] bg-[#f2efe8]/95 px-5 py-3 backdrop-blur">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#0a0a0a] bg-white px-3 text-[12px] font-semibold text-[#0a0a0a]"
      >
        <ArrowLeft className="size-3.5" /> More
      </button>
      <h1 className="font-display text-[22px] leading-none text-[#0a0a0a]">{title}</h1>
      <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.14em] text-[#56524a]">{APP_CREDIT}</span>
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="px-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e03131]">{title}</h2>
      <div className={cx(card, 'divide-y divide-[#e4dfd4] overflow-hidden')}>{children}</div>
    </section>
  )
}

function SettingsPanel(props: YouProps & { onBack: () => void }) {
  const {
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
    onOpenFiles,
    clockFormat,
    onClockFormat,
    onOpenTimetable,
    onBack,
  } = props
  const fileRef = useRef<HTMLInputElement>(null)
  const store = timetablePanel.store
  const chosenBatch = store.batch || defaultBatch(store.classes, '', '')
  const batches = batchOptions(store.classes, store.batch)
  const sheets = timetablePanel.result?.sheets ?? []
  const native = isNativeApp()
  const permissionValue = native
    ? permission === 'granted'
      ? 'Allowed'
      : permission === 'denied'
        ? 'Blocked'
        : permission === 'unsupported'
          ? 'Not supported'
          : 'Not asked'
    : permission === 'granted'
      ? 'Allowed'
      : permission === 'denied'
        ? 'Blocked'
        : 'Not asked'
  const reminderValue = reminderStatus && reminderStatus.count > 0 ? `${reminderStatus.count} set${reminderStatus.batch ? ` · ${reminderStatus.batch}` : ''}` : 'None booked'
  const exactValue = native && permission === 'granted'
    ? exactAlarm === 'denied'
      ? 'Not allowed'
      : exactAlarm === 'granted'
        ? 'Allowed'
        : 'Unknown'
    : native
      ? 'After notifications'
      : 'Not needed on web'

  return (
    <div className="space-y-5 pb-16">
      <PanelHead title="Settings" onBack={onBack} />

      <div className="space-y-5 px-5">
        <Group title="Moodle hub">
          <div className="flex items-center gap-3 px-4 pt-3.5">
            <div className="min-w-0 flex-1">
              <p className={cx('text-[13.5px] font-semibold', ink)}>Every portal page</p>
              <p className={cx('mt-0.5 text-[11px]', soft)}>Dashboard, My courses, Calendar, Grades, Messages and more.</p>
            </div>
            <a href={baseUrl} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-[#0a0a0a]">
              Main site <ArrowUpRight className="size-3" />
            </a>
          </div>
          <div className="px-4 pb-3.5 pt-3">
            <MoodleHub baseUrl={baseUrl} mobile />
          </div>
          <div className="border-t border-[#e4dfd4]">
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
          </div>
        </Group>

        <Group title="Timetable">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.tsv,.xlsx,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void timetablePanel.onFile(file)
              if (fileRef.current) fileRef.current.value = ''
            }}
            aria-label="Upload new timetable Excel"
          />
          <ValueRow
            icon={Upload}
            label="Upload new Excel"
            hint={timetablePanel.uploading ? 'Reading the sheet…' : store.sheetName || 'SIT master workbook (.xlsx, .csv)'}
            value={`${store.classes.length} class${store.classes.length === 1 ? '' : 'es'}`}
            onClick={() => fileRef.current?.click()}
          />
          <div>
            <ValueRow icon={Users} label="Batch" hint={batches.length === 0 ? 'No batch split in this sheet' : 'Only this batch shows on Today and Timetable'} value={chosenBatch || 'All'} />
            {batches.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 px-4 pb-3.5">
                {batches.map((batch) => {
                  const active = batch === chosenBatch
                  return (
                    <button
                      key={batch}
                      type="button"
                      onClick={() => timetablePanel.onBatch?.(batch)}
                      className={cx(
                        'h-8 rounded-full border px-3 text-[11px] font-semibold',
                        active ? 'border-transparent bg-[#0a0a0a] text-white' : 'border-[#0a0a0a]/25 bg-[#f2efe8] text-[#0a0a0a]',
                      )}
                    >
                      {batch}
                    </button>
                  )
                })}
              </div>
            ) : null}
          </div>
          <div>
            <ValueRow
              icon={Clock}
              label="Semester sheet"
              hint={timetablePanel.result?.sheetName || store.sheetName || 'Upload a workbook to pick a sheet'}
              value={sheets.length > 1 ? 'Pick below' : store.sheetName ? 'Saved' : 'None'}
            />
            {sheets.length > 1 ? (
              <div className="px-4 pb-3.5">
                <select
                  value={timetablePanel.result?.sheetName ?? sheets[0]}
                  disabled={timetablePanel.uploading}
                  onChange={(event) => timetablePanel.onSheet?.(event.target.value)}
                  className="h-10 w-full rounded-xl border border-[#0a0a0a] bg-[#f2efe8] px-3 text-[12px] text-[#0a0a0a]"
                >
                  {sheets.map((sheet) => (
                    <option key={sheet} value={sheet}>
                      {sheet}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onOpenTimetable}
            className="flex w-full items-center gap-1 px-4 py-3 text-[11.5px] font-semibold text-[#0a0a0a]"
          >
            Open full timetable and edit classes <ArrowRight className="size-3.5" />
          </button>
        </Group>

        <Group title="Appearance">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[#d0cabd] text-[#0a0a0a]">
              <Clock className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className={cx('block text-[13.5px] font-semibold', ink)}>Clock format</span>
              <span className={cx('block text-[11.5px]', soft)}>Used on Today and the header clock</span>
            </span>
            <div className="flex gap-1.5">
              {(['12', '24'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => onClockFormat(value)}
                  className={cx(
                    'h-8 rounded-full border px-3 font-mono text-[11px] font-bold',
                    clockFormat === value ? 'border-transparent bg-[#0a0a0a] text-white' : 'border-[#0a0a0a]/25 bg-[#f2efe8] text-[#0a0a0a]',
                  )}
                >
                  {value}h
                </button>
              ))}
            </div>
          </div>
          <ValueRow icon={privacy ? EyeOff : Eye} label="Privacy blur" hint="Hide numbers in screenshots and shared screens" onClick={onPrivacy} value={privacy ? 'On' : 'Off'} />
          <div className="px-4 py-3.5">
            <p className={cx('text-[13.5px] font-semibold', ink)}>Attendance target</p>
            <p className={cx('mt-0.5 text-[11.5px]', soft)}>Used for every safe-bunk and recovery number.</p>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {[0.65, 0.75, 0.8, 0.85].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => onTarget(value)}
                  className={cx(
                    'h-9 rounded-full border font-mono text-[12px] font-bold',
                    Math.abs(target - value) < 0.001 ? 'border-transparent bg-[#0a0a0a] text-white' : 'border-[#0a0a0a]/25 bg-[#f2efe8] text-[#0a0a0a]',
                  )}
                >
                  {Math.round(value * 100)}%
                </button>
              ))}
            </div>
          </div>
        </Group>

        <Group title="Alert settings">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[#d0cabd] text-[#0a0a0a]">
              <Radio className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className={cx('block text-[13.5px] font-semibold', ink)}>Notifications</span>
              <span className={cx('block text-[11.5px]', soft)}>{permissionMessage(permission, native)}</span>
            </span>
            <span className={cx('text-[12px] font-semibold', soft)}>{permissionValue}</span>
            <Switch checked={prefs.live} onChange={(value) => onPrefs({ ...prefs, live: value })} label="Realtime alerts" />
          </div>
          <ValueRow icon={permission === 'denied' ? BellOff : BellRing} label="Allow notifications" hint="Phone alert dialog and notification state" value={permissionValue} />
          {permission === 'default' || permission === 'unsupported' ? (
            <ActionButton onClick={onAskPermission} tone="dark">
              <BellRing className="size-3.5" /> Allow notifications
            </ActionButton>
          ) : permission === 'denied' ? (
            <ActionButton onClick={() => void openNotificationSettings()} tone="dark">
              <Settings2 className="size-3.5" /> Open notification settings
            </ActionButton>
          ) : null}
          <ValueRow icon={Settings2} label="Allow exact reminders" hint="Needed so 08:45 lands on time for a 09:00 class" value={exactValue} />
          {native && permission === 'granted' && exactAlarm === 'denied' ? (
            <ActionButton onClick={onExactAlarm} tone="light">
              <Settings2 className="size-3.5" /> Open exact alarm settings
            </ActionButton>
          ) : null}
          <ValueRow icon={CalendarDays} label="Class reminders" hint="15 minutes before each class for the selected batch" value={reminderValue} />
          <ValueRow
            icon={Megaphone}
            label="Deadline and notice alerts"
            hint="Assignment, quiz and announcement alerts raised on sync"
            value="On"
          />
        </Group>

        <Group title="Notices and files">
          <ValueRow icon={Megaphone} label="Notices & announcements" hint="Moodle forum updates from your courses" onClick={onUpdates} />
          <ValueRow icon={Download} label="Course files" hint="Open Work > Files to read, save and share real Moodle files offline" onClick={onOpenFiles} />
        </Group>

        <Group title="App and data">
          <ValueRow icon={RefreshCw} label="Sync now" hint={lastSync ? `Last ${new Date(lastSync).toLocaleString()}` : 'Not synced yet'} onClick={onSync} />
          <ValueRow icon={Smartphone} label="Android app" hint="Install or share the APK" onClick={onAndroid} />
          <ValueRow icon={ShieldCheck} label="Vault key" hint={vault === 'secret' ? 'Server key in use' : 'Fallback key, set VAULT_KEY'} value={vault} />
          <ValueRow icon={SlidersHorizontal} label="Warnings" hint={warnings > 0 ? `${warnings} pages need a look` : 'All pages read'} value={String(warnings)} />
          <ValueRow icon={RefreshCw} label="Clear offline copy" hint="Removes the cached snapshot on this phone" onClick={onClearCache} />
          <ValueRow icon={Download} label="Download APK" hint="Android 7.0 or newer, installs over the old app" value={APP_VERSION_LABEL} href={APP_APK_PATH} download />
        </Group>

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

        <p className={cx('pb-2 text-center text-[11px] leading-relaxed', soft)}>
          {APP_NAME} {APP_VERSION_LABEL} · version {APP_VERSION} · your session stays on the server, sealed with AES-256-GCM.
        </p>
        <p className={cx('pb-2 text-center font-mono text-[9.5px] uppercase tracking-[0.16em] opacity-50', soft)}>{APP_CREDIT}</p>
      </div>
    </div>
  )
}

function AboutPanel({ onBack, onAndroid }: { onBack: () => void; onAndroid: () => void }) {
  return (
    <div className="space-y-5 pb-16">
      <PanelHead title="About" onBack={onBack} />
      <div className="space-y-4 px-5">
        <AboutCard onPaper />
        <div className={cx(card, 'divide-y divide-[#e4dfd4] overflow-hidden')}>
          <ValueRow icon={ShieldCheck} label={APP_CREDIT} hint="Creator and maintainer" value="MIT" />
          <ValueRow icon={ArrowUpRight} label="Project link" hint="Source, issues and releases on GitHub" value="GitHub" href={APP_REPO_URL} external />
          <ValueRow icon={Download} label="Download APK" hint="Android 7.0 or newer, installs over the old app" value={APP_VERSION_LABEL} href={APP_APK_PATH} download />
          <ValueRow icon={Smartphone} label="Install help" hint="How to install the Android app" onClick={onAndroid} />
        </div>
        <p className={cx('text-center font-mono text-[9.5px] uppercase tracking-[0.16em] opacity-60', soft)}>
          {APP_NAME} · {APP_VERSION} · {APP_CREDIT} · not affiliated with SIT Pune
        </p>
      </div>
    </div>
  )
}

/** Phone MORE tab. Kept the export name You for older imports; render as More. */
export function You(props: YouProps) {
  const [panel, setPanel] = useState<'root' | 'settings' | 'about'>('root')
  const { session, profile, onEditProfile, signedIn, sessionName } = { ...props, sessionName: displayNameOf(props.profile, props.session) }

  useEffect(() => {
    if (panel === 'root') return
    window.scrollTo({ top: 0 })
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPanel('root')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel])

  if (panel === 'settings') {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-[#f2efe8] font-sans text-[#0a0a0a]">
        <SettingsPanel {...props} onBack={() => setPanel('root')} />
      </div>
    )
  }
  if (panel === 'about') {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-[#f2efe8] font-sans text-[#0a0a0a]">
        <AboutPanel onBack={() => setPanel('root')} onAndroid={props.onAndroid} />
      </div>
    )
  }

  return (
    <div className="space-y-5 pb-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className={cx('text-[28px] font-semibold leading-tight tracking-[-0.02em]', ink)}>More</h1>
          <p className={cx('mt-1 text-[12px]', soft)}>Profile, settings and about — no long scroll.</p>
        </div>
        <span className="rounded-full border border-[#0a0a0a] bg-white px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[#0a0a0a]">
          {APP_VERSION_LABEL}
        </span>
      </div>

      {/* Card 1: Edit profile */}
      <button
        type="button"
        onClick={onEditProfile}
        className={cx(card, 'flex w-full items-center gap-4 p-4 text-left active:scale-[0.995]')}
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#0a0a0a] text-[15px] font-semibold text-[#e03131]">
          {initialsOf(sessionName) || '?'}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cx('block truncate text-[15px] font-semibold', ink)}>{sessionName || 'Edit profile'}</span>
          <span className={cx('block truncate text-[12px]', soft)}>
            {[profile.programme, profile.batch].filter(Boolean).join(' · ') || (session?.username ? `${session.username}` : 'Connect your Moodle account')}
          </span>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#0a0a0a] px-3 py-1 text-[11px] font-semibold text-white">
            <Pencil className="size-3" /> Edit profile
          </span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-[#6f6a60]" />
      </button>

      {/* Card 2: Settings */}
      <button
        type="button"
        onClick={() => setPanel('settings')}
        className={cx(card, 'flex w-full items-center gap-4 p-4 text-left active:scale-[0.995]')}
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-[16px] bg-[#d0cabd] text-[#0a0a0a]">
          <Settings2 className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cx('block text-[15px] font-semibold', ink)}>Settings</span>
          <span className={cx('mt-0.5 block text-[12px] leading-snug', soft)}>
            Moodle hub, timetable, appearance, alert settings, notices and files, blur, sync and data.
          </span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-[#6f6a60]" />
      </button>

      {/* Card 3: About */}
      <button
        type="button"
        onClick={() => setPanel('about')}
        className={cx(card, 'flex w-full items-center gap-4 p-4 text-left active:scale-[0.995]')}
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-[16px] bg-[#0a0a0a] text-[#f2efe8]">
          <Info className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cx('block text-[15px] font-semibold', ink)}>About</span>
          <span className={cx('mt-0.5 block text-[12px] leading-snug', soft)}>
            {APP_NAME} {APP_VERSION_LABEL} · version {APP_VERSION} · what's new, changelog, APK and credits.
          </span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-[#6f6a60]" />
      </button>

      {!signedIn ? (
        <button
          type="button"
          onClick={props.onSignIn}
          className="flex h-13 w-full items-center justify-center gap-2 rounded-[18px] bg-[#0a0a0a] text-[14.5px] font-semibold text-white"
        >
          <LogIn className="size-4" /> Connect Moodle
        </button>
      ) : null}

      <p className={cx('pb-2 text-center font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#0a0a0a]')}>{APP_CREDIT}</p>
      <p className={cx('pb-2 text-center font-mono text-[9px] uppercase tracking-[0.14em] opacity-55', soft)}>
        {APP_NAME} · independent student project · not affiliated with SIT Pune
      </p>
    </div>
  )
}
