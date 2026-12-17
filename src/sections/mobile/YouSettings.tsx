/* Made By Aditya Singh */
/*
  Phone YOU tab: grouped settings in ink-zine cards.
  01 Timetable · 02 Alerts · 03 Appearance · 04 App and version · 05 About,
  then the rest of the tools (target, portal, calendar, data).
  Every row shows its current value on the right.
  Made By Aditya Singh
*/
import { useRef, type ReactNode } from 'react'
import {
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
import { APP_VERSION, APP_VERSION_CODE, APP_VERSION_LABEL, WHATS_NEW } from '../../lib/version'
import { SETTINGS_SECTIONS, type SettingsSection } from '../../lib/settings'
import { buildDateLabel, buildIdOf, useVersionPayload } from '../../lib/useVersionPayload'
import { batchOptions, defaultBatch } from '../../lib/timetable'
import type { TimetablePanelProps } from '../../components/TimetableUpload'
import { CalendarSync } from '../../components/CalendarSync'
import { MoodleHub } from '../../components/MoodleHub'
import { AboutCard } from '../../components/AboutCard'
import { OfflineFiles } from '../../components/OfflineFiles'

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
  clockFormat: ClockFormat
  onClockFormat: (format: ClockFormat) => void
  onOpenTimetable: () => void
}

function sectionMeta(id: SettingsSection['id']): SettingsSection {
  return SETTINGS_SECTIONS.find((section) => section.id === id) ?? SETTINGS_SECTIONS[0]
}

function SectionHead({ id }: { id: SettingsSection['id'] }) {
  const section = sectionMeta(id)
  return (
    <div className="flex items-baseline gap-2 px-1">
      <span className="font-mono text-[10px] font-bold tracking-[0.22em] text-[#e03131]">{section.index}</span>
      <h2 className="font-display text-[24px] leading-none text-[#0a0a0a]">{section.title.toUpperCase()}</h2>
    </div>
  )
}

function Section({ id, children, className = '' }: { id: SettingsSection['id']; children: ReactNode; className?: string }) {
  return (
    <div className="space-y-2">
      <SectionHead id={id} />
      <section className={cx(card, 'overflow-hidden', className)}>{children}</section>
    </div>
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
        external ? (
          <ArrowUpRight className="size-4 shrink-0 text-[#6f6a60]" />
        ) : (
          <ArrowRight className="size-4 shrink-0 text-[#6f6a60]" />
        )
      ) : onClick ? (
        <ArrowRight className="size-4 shrink-0 text-[#6f6a60]" />
      ) : null}
    </>
  )
  const cls = 'flex w-full items-center gap-3 px-4 py-3.5 text-left'
  if (href) {
    return (
      <a
        href={href}
        {...(download ? { download: '' } : {})}
        {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
        className={cls}
      >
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

function ActionButton({
  children,
  onClick,
  tone = 'dark',
}: {
  children: ReactNode
  onClick?: () => void
  tone?: 'dark' | 'light'
}) {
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
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <span className={cx('flex-1 pr-3 text-[12.5px]', ink)}>{label}</span>
      <span className={cx('text-[11.5px] font-semibold', soft)}>{checked ? 'On' : 'Off'}</span>
      <Switch checked={checked} onChange={onChange} label={label} small />
    </div>
  )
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

export function You(props: YouProps) {
  const {
    session,
    attendance,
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
    clockFormat,
    onClockFormat,
    onOpenTimetable,
  } = props

  const name = displayNameOf(profile, session)
  const fileRef = useRef<HTMLInputElement>(null)
  const store = timetablePanel.store
  const chosenBatch = store.batch || defaultBatch(store.classes, '', '')
  const batches = batchOptions(store.classes, store.batch)
  const sheets = timetablePanel.result?.sheets ?? []
  const sheetValue = sheets.length > 1 ? 'Pick sheet' : store.sheetName ? String(store.sheetName).split('·').pop()?.trim() || 'Saved' : 'None'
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
  const reminderValue = reminderStatus && reminderStatus.count > 0
    ? `${reminderStatus.count} set${reminderStatus.batch ? ` · ${reminderStatus.batch}` : ''}`
    : 'None booked'
  const exactValue = native && permission === 'granted'
    ? exactAlarm === 'denied'
      ? 'Not allowed'
      : exactAlarm === 'granted'
        ? 'Allowed'
        : 'Unknown'
    : native
      ? 'After notifications'
      : 'Not needed on web'
  const payload = useVersionPayload()
  const buildDate = buildDateLabel(payload)
  const buildId = buildIdOf(payload)

  return (
    <div className="space-y-5">
      <h1 className={cx('text-[28px] font-semibold leading-tight tracking-[-0.02em]', ink)}>You</h1>

      {/* profile */}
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

      {/* 01 timetable */}
      <Section id="timetable">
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
        <div className="divide-y divide-[#e4dfd4]">
          <ValueRow
            icon={Upload}
            label="Upload new Excel"
            hint={timetablePanel.uploading ? 'Reading the sheet…' : store.sheetName || 'SIT master workbook (.xlsx, .csv)'}
            value={`${store.classes.length} class${store.classes.length === 1 ? '' : 'es'}`}
            onClick={() => fileRef.current?.click()}
          />
          <div>
            <ValueRow
              icon={Users}
              label="Batch"
              hint={batches.length === 0 ? 'No batch split in this sheet' : 'Only this batch shows on Today and Timetable'}
              value={chosenBatch || 'All'}
            />
            {batches.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 px-4 pb-3.5">
                {batches.map((batch) => {
                  const active = batch === chosenBatch
                  return (
                    <button
                      key={batch}
                      type="button"
                      onClick={() => timetablePanel.onBatch(batch)}
                      aria-pressed={active}
                      className={cx(
                        'h-8 min-w-9 rounded-full border px-3 text-[12px] font-semibold transition-colors',
                        active ? 'border-[#e03131] bg-[#e03131] text-[#f2efe8]' : 'border-[#0a0a0a] bg-[#f2efe8] text-[#0a0a0a]',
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
              icon={CalendarDays}
              label="Semester sheet"
              hint={store.sheetName || 'No sheet uploaded yet'}
              value={sheetValue}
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
            ) : (
              <p className={cx('px-4 pb-3.5 text-[10.5px] leading-snug', soft)}>
                Upload a workbook with many sheets to pick your semester here.
              </p>
            )}
          </div>
        </div>
        <div className="border-t border-[#e4dfd4] px-4 py-3">
          <button
            type="button"
            onClick={onOpenTimetable}
            className={cx('inline-flex items-center gap-1 text-[11.5px] font-semibold', ink)}
          >
            Open full timetable and edit classes <ArrowRight className="size-3.5" />
          </button>
        </div>
        <div className="border-t border-[#e4dfd4] p-4">
          <OfflineFiles
            mobile
            classes={store.classes}
            batch={chosenBatch}
            sheetName={store.sheetName}
            attendance={attendance}
            target={target}
            studentName={name}
            syncedAt={lastSync}
          />
        </div>
      </Section>

      {/* 02 alerts */}
      <Section id="alerts">
        <div className="divide-y divide-[#e4dfd4]">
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
          <ValueRow
            icon={permission === 'denied' ? BellOff : BellRing}
            label="Allow notifications"
            hint="Phone alert dialog and notification state"
            value={permissionValue}
          />
          {permission === 'default' || permission === 'unsupported' ? (
            <ActionButton onClick={onAskPermission} tone="dark">
              <BellRing className="size-3.5" /> Allow notifications
            </ActionButton>
          ) : permission === 'denied' ? (
            <ActionButton onClick={() => void openNotificationSettings()} tone="dark">
              <Settings2 className="size-3.5" /> Open notification settings
            </ActionButton>
          ) : null}
          <ValueRow
            icon={Settings2}
            label="Allow exact reminders"
            hint="Needed so 08:45 lands on time for a 09:00 class"
            value={exactValue}
          />
          {native && permission === 'granted' && exactAlarm === 'denied' ? (
            <ActionButton onClick={onExactAlarm} tone="light">
              <Settings2 className="size-3.5" /> Allow exact reminders
            </ActionButton>
          ) : null}
          <ValueRow
            icon={Clock}
            label="Class reminders"
            hint="15 min before each class of your batch, every week"
            value={reminderValue}
          />
        </div>
        <div className="border-t border-[#e4dfd4]">
          <SmallToggle label="Deadlines & grades" checked={prefs.assignments} onChange={(value) => onPrefs({ ...prefs, assignments: value })} />
          <SmallToggle label="Notices" checked={prefs.announcements} onChange={(value) => onPrefs({ ...prefs, announcements: value })} />
          <SmallToggle label="New files" checked={prefs.resources} onChange={(value) => onPrefs({ ...prefs, resources: value })} />
          <SmallToggle label="Attendance marks" checked={prefs.attendance} onChange={(value) => onPrefs({ ...prefs, attendance: value })} />
        </div>
      </Section>

      {/* 03 appearance */}
      <Section id="appearance">
        <ValueRow
          icon={Clock}
          label="Clock format"
          hint="Applies to the header clock, Today card and class times"
          value={clockFormat === '12' ? '12 hour · am/pm' : '24 hour'}
        />
        <div className="flex gap-2 px-4 pb-4" role="group" aria-label="Clock format">
          {(['24', '12'] as ClockFormat[]).map((choice) => {
            const active = clockFormat === choice
            return (
              <button
                key={choice}
                type="button"
                onClick={() => onClockFormat(choice)}
                aria-pressed={active}
                className={cx(
                  'h-11 flex-1 rounded-[14px] text-[13px] font-semibold transition-colors',
                  active ? 'bg-[#0a0a0a] text-white' : 'bg-[#d0cabd] text-[#0a0a0a]',
                )}
              >
                {choice === '24' ? '24 hour' : '12 hour'}
              </button>
            )
          })}
        </div>
        <p className={cx('border-t border-[#e4dfd4] px-4 py-3 text-[10.5px] leading-relaxed', soft)}>
          Default keeps the 24 hour look. 12 hour shows am/pm. Saved on this device. Reminders still fire at the same time.
        </p>
      </Section>

      {/* 04 app and version */}
      <Section id="version">
        <div className="divide-y divide-[#e4dfd4]">
          <ValueRow icon={Info} label="Version" hint="SIT Zine · formerly SIT Intelligence" value={`${APP_VERSION} · code ${APP_VERSION_CODE}`} />
          <ValueRow icon={Clock} label="Build date" hint={`build ${buildId}`} value={buildDate} />
          <div className="px-4 py-3.5">
            <p className={cx('text-[13.5px] font-semibold', ink)}>What&apos;s new in {APP_VERSION_LABEL}</p>
            <ul className="mt-2 space-y-2">
              {WHATS_NEW.map((line, index) => (
                <li key={index} className={cx('flex gap-2 text-[11.5px] leading-relaxed', soft)}>
                  <span className="font-mono font-bold text-[#e03131]">{String(index + 1).padStart(2, '0')}</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <ValueRow icon={Download} label="Download APK" hint="Android 7.0 or newer, installs over the old app" value={APP_VERSION_LABEL} href={APP_APK_PATH} download />
        </div>
      </Section>

      {/* 05 about */}
      <Section id="about">
        <div className="divide-y divide-[#e4dfd4]">
          <ValueRow icon={ShieldCheck} label={APP_CREDIT} hint="Creator and maintainer" value="MIT" />
          <ValueRow icon={ArrowUpRight} label="Project link" hint="Source, issues and releases on GitHub" value="GitHub" href={APP_REPO_URL} external />
        </div>
        <p className={cx('border-t border-[#e4dfd4] px-4 py-3 text-[10.5px] uppercase tracking-[0.12em] opacity-55', soft)}>
          {APP_NAME} · independent student project · not affiliated with SIT Pune
        </p>
      </Section>

      <AboutCard onPaper />

      {/* more tools */}
      <div className="space-y-2 pt-2">
        <div className="flex items-baseline gap-2 px-1">
          <span className="font-mono text-[10px] font-bold tracking-[0.22em] text-[#e03131]">06</span>
          <h2 className="font-display text-[24px] leading-none text-[#0a0a0a]">MORE SETTINGS</h2>
        </div>
      </div>

      <section className={cx(card, 'p-4')}>
        <p className={cx('text-[13px] font-semibold', ink)}>Attendance target</p>
        <p className={cx('mt-0.5 text-[11.5px]', soft)}>Used for every safe-bunk and recovery number.</p>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {[0.65, 0.75, 0.8, 0.85].map((value) => (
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
          <a href={baseUrl} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-[#0a0a0a]">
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

      <section className={cx(card, 'divide-y divide-[#d0cabd]')}>
        <ValueRow icon={Megaphone} label="Notices & files" hint="Updates from your courses" onClick={onUpdates} />
        <ValueRow icon={privacy ? EyeOff : Eye} label="Privacy blur" hint="Hide numbers in screenshots" onClick={onPrivacy} value={privacy ? 'On' : 'Off'} />
        <ValueRow icon={RefreshCw} label="Sync now" hint={lastSync ? `Last ${new Date(lastSync).toLocaleString()}` : 'Not synced yet'} onClick={onSync} />
        <ValueRow icon={Smartphone} label="Android app" hint="Install or share the APK" onClick={onAndroid} />
        <ValueRow icon={ShieldCheck} label="Vault key" hint={vault === 'secret' ? 'Server key in use' : 'Fallback key, set VAULT_KEY'} value={vault} />
        <ValueRow icon={SlidersHorizontal} label="Warnings" hint={warnings > 0 ? `${warnings} pages need a look` : 'All pages read'} value={String(warnings)} />
        <ValueRow icon={RefreshCw} label="Clear offline copy" hint="Removes the cached snapshot on this phone" onClick={onClearCache} />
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

      <p className={cx('pb-2 text-center text-[11px] leading-relaxed', soft)}>
        {APP_NAME} {APP_VERSION_LABEL} · version {APP_VERSION} · your session stays on the server, sealed with AES-256-GCM.
      </p>
      <p className={cx('pb-2 text-center font-mono text-[9.5px] uppercase tracking-[0.16em] opacity-50', soft)}>{APP_CREDIT}</p>
    </div>
  )
}
