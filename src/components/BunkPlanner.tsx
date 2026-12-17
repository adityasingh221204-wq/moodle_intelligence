/* Made By Aditya Singh */
/*
  Bunk Planner screen. Attendance is read-only and scraped from Moodle: no
  manual marks. Shows per-subject and overall attendance, safe bunks, recovery
  to 75% and 80%, the days missed on Moodle, timetable matches and the
  week-ahead cheapest day to skip. Works on phone (bone paper) and desktop.
*/
import { useMemo } from 'react'
import { ArrowLeft, CalendarCheck, CalendarOff, Upload } from 'lucide-react'

import type { CourseAttendance } from '../shared/types'
import { aggregate, formatPercent, hasAttendanceData, thresholdLabel } from '../shared/attendance'
import {
  TARGET_CHOICES,
  batchStrength,
  matchCourse,
  missedDays,
  plannerCourses,
  subjectMatches,
  thresholdRequirements,
  weekPlan,
} from '../lib/bunk'
import { DAY_NAMES, DAY_SHORT, type TimetableClass } from '../lib/timetable'
import { cx } from '../lib/cx'

export interface BunkPlannerProps {
  attendance: CourseAttendance[]
  target: number
  onTargetChange: (value: number) => void
  classes: TimetableClass[]
  batch: string
  onOpenTimetable?: () => void
  onSync?: () => void
  onBack?: () => void
  loading?: boolean
  mobile?: boolean
  studentName?: string | null
  lastSync?: string | null
  syncNote?: string | null
}

function themeFor(mobile: boolean) {
  return {
    wrap: mobile ? 'space-y-4' : 'space-y-5',
    card: mobile ? 'rounded-[24px] border border-[#0a0a0a] bg-white p-4' : 'glass rounded-[22px] border border-white/8 p-5',
    softCard: mobile ? 'rounded-[20px] border border-[#d0cabd] bg-[#f7f4ee] p-4' : 'rounded-[18px] border border-white/8 bg-black/25 p-4',
    ink: mobile ? 'text-[#0a0a0a]' : 'text-ink',
    soft: mobile ? 'text-[#56524a]' : 'text-muted',
    faint: mobile ? 'text-[#6f6a60]' : 'text-faint',
    line: mobile ? 'border-[#d0cabd]' : 'border-white/8',
    chip: mobile ? 'border-[#0a0a0a] bg-[#f2efe8] text-[#0a0a0a]' : 'border-white/12 bg-white/[0.04] text-body',
    activeChip: 'border-transparent bg-[#e03131] text-[#f2efe8]',
    primary: 'bg-[#e03131] text-[#f2efe8]',
    safe: mobile ? 'border-[#e03131] bg-[#f2efe8]' : 'border-[#e03131]/60 bg-[#e03131]/[0.08]',
  }
}

function syncLabel(iso: string | null | undefined): string {
  if (!iso) return 'Not synced yet'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Not synced yet'
  return date.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function labName(value: string): boolean {
  return /\b(lab|labs|laboratory|practical|practicum|workshop)\b/i.test(value)
}

function statusTone(status: string, mobile: boolean): string {
  if (status === 'absent') return 'border-transparent bg-[#e03131] text-[#f2efe8]'
  if (status === 'late') return mobile ? 'border-transparent bg-[#0a0a0a] text-[#f2efe8]' : 'border-transparent bg-[#f2efe8] text-[#0a0a0a]'
  return mobile ? 'border-[#56524a] bg-[#e9e5dc] text-[#56524a]' : 'border-white/15 bg-white/[0.06] text-muted'
}

export function BunkPlanner(props: BunkPlannerProps) {
  const { attendance, target, onTargetChange, classes, batch, onOpenTimetable, onSync, onBack, mobile = false, lastSync, syncNote } = props
  const t = themeFor(mobile)
  const now = useMemo(() => new Date(), [])
  const todayKey = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0')
  const totals = useMemo(() => aggregate(attendance, target), [attendance, target])
  const overallThresholds = useMemo(() => thresholdRequirements(totals.attended, totals.total), [totals.attended, totals.total])
  const courses = useMemo(() => plannerCourses(attendance, target), [attendance, target])
  const week = useMemo(() => weekPlan(classes, batch, attendance, target, now, 7), [classes, batch, attendance, target, now])
  const matches = useMemo(() => subjectMatches(classes, batch, attendance), [classes, batch, attendance])
  const missed = useMemo(() => missedDays(attendance), [attendance])
  const cheapest = week.find((day) => day.cheapest) ?? null
  const hasAnyData = attendance.some(hasAttendanceData)
  const noDataCourses = courses.filter((entry) => !entry.hasData)

  return (
    <div className={t.wrap} id="bunk-planner">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e03131]">Planner / BUNK</p>
          <h1 className={cx('mt-1 font-display text-[38px] leading-none sm:text-[42px]', t.ink)}>Bunk Planner</h1>
          <p className={cx('mt-2 max-w-[56ch] text-[12px] leading-relaxed', t.soft)}>
            Read-only attendance scraped from Moodle. See your real marked sessions, what you can safely skip, what it takes to reach 75% and 80%, and the days you missed.
          </p>
          <p className={cx('mt-1.5 font-mono text-[10px] uppercase tracking-[0.12em]', t.faint)}>
            Last synced from Moodle: {syncLabel(lastSync)}
          </p>
          {syncNote ? <p className={cx('mt-1 text-[11px] leading-snug', t.soft)}>{syncNote}</p> : null}
        </div>
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className={cx('inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[11.5px] font-semibold', t.chip)}
          >
            <ArrowLeft className="size-3.5" /> Back to Today
          </button>
        ) : null}
      </div>

      {/* Target chips */}
      <section className={cx(t.card, 'flex flex-wrap items-center gap-3')}>
        <div className="min-w-[110px] flex-1">
          <p className={cx('text-[12.5px] font-semibold', t.ink)}>Target attendance</p>
          <p className={cx('text-[11px]', t.soft)}>Saved on this device. Every number below uses the Moodle attendance and this target.</p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Attendance target">
          {TARGET_CHOICES.map((value) => {
            const active = Math.abs(target - value) < 0.001
            return (
              <button
                key={value}
                type="button"
                onClick={() => onTargetChange(value)}
                aria-pressed={active}
                className={cx(
                  'h-9 min-w-[58px] rounded-full border px-3 font-mono text-[12px] font-bold transition-colors',
                  active ? t.activeChip : t.chip,
                )}
              >
                {Math.round(value * 100)}%
              </button>
            )
          })}
        </div>
      </section>

      {!hasAnyData ? (
        <section className={cx(t.card, 'border-[#e03131]')}>
          <p className={cx('text-[14px] font-semibold', t.ink)}>No Moodle attendance yet</p>
          <p className={cx('mt-1 text-[12px] leading-relaxed', t.soft)}>
            Sync Moodle to pull the Attendance activity from each course. The planner reads the sessions Moodle has marked, so there is nothing to tap by hand.
          </p>
          {onSync ? (
            <button type="button" onClick={onSync} className={cx('mt-3 inline-flex h-10 items-center gap-2 rounded-full px-4 text-[12px] font-semibold', t.primary)}>
              Sync Moodle now
            </button>
          ) : null}
        </section>
      ) : null}

      {/* Safe to skip summary */}
      <section className={cx(t.card, 'relative overflow-hidden')}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#e03131]">Safe to skip</p>
            <div className="mt-1 flex items-end gap-4">
              <div>
                <p className={cx('text-[48px] font-semibold leading-none', t.ink, 'private')}>{totals.safeBunks}</p>
                <p className={cx('mt-1 text-[11.5px]', t.soft)}>classes you can still bunk across all courses</p>
              </div>
              <div className={cx('border-l pl-4', t.line)}>
                <p className={cx('text-[24px] font-semibold leading-none', t.ink, 'private')}>{formatPercent(totals.percent)}</p>
                <p className={cx('mt-1 text-[11px]', t.soft)}>
                  overall at target {thresholdLabel(target)}
                </p>
              </div>
            </div>
          </div>
          <div className={cx(t.softCard, 'min-w-[170px] flex-1 sm:max-w-[260px]')}>
            <p className={cx('font-mono text-[9.5px] uppercase tracking-[0.14em]', t.faint)}>Cheapest safe day</p>
            {cheapest ? (
              <>
                <p className={cx('mt-1 text-[15px] font-semibold', t.ink)}>
                  {cheapest.weekday} · {cheapest.dateLabel}
                </p>
                <p className={cx('mt-0.5 text-[11px] leading-snug', t.soft)}>
                  {cheapest.classes.length} class{cheapest.classes.length === 1 ? '' : 'es'}
                  {cheapest.effects[0]?.after !== null && cheapest.effects[0]?.after !== undefined
                    ? ` · stays at ${Math.min(...cheapest.effects.map((effect) => effect.after ?? 100)).toFixed(1)}% or above`
                    : ''}
                </p>
              </>
            ) : (
              <p className={cx('mt-1 text-[11.5px] leading-snug', t.soft)}>
                {classes.length === 0
                  ? 'Upload your timetable to see the week planner.'
                  : 'No full day is safe to skip with your Moodle attendance. Attend the next classes to build a buffer.'}
              </p>
            )}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <MiniStat t={t} label="Attended / held" value={`${totals.attended}/${totals.total}`} />
          <MiniStat t={t} label="To reach target" value={String(totals.mustAttend)} suffix="classes in a row" />
          <MiniStat t={t} label="Courses with Moodle data" value={`${totals.withData}/${totals.courses}`} />
        </div>
        {totals.total > 0 ? (
          <div className={cx('mt-3 flex flex-wrap gap-2 border-t pt-3', t.line)}>
            {overallThresholds.map((req) => (
              <div key={req.threshold} className={cx(t.chip, 'flex-1 rounded-2xl border px-3 py-2')}>
                <p className={cx('font-mono text-[9.5px] uppercase tracking-[0.12em]', t.faint)}>{Math.round(req.threshold * 100)}% threshold</p>
                <p className={cx('mt-0.5 text-[12px] font-semibold leading-snug', t.ink)}>
                  {req.below ? `Attend ${req.mustAttend} more in a row` : req.safeBunks > 0 ? `${req.safeBunks} more class${req.safeBunks === 1 ? '' : 'es'} can be bunked` : 'No bunk left'}
                </p>
              </div>
            ))}
            {totals.officialPercent !== null ? (
              <div className={cx(t.chip, 'flex-1 rounded-2xl border px-3 py-2')}>
                <p className={cx('font-mono text-[9.5px] uppercase tracking-[0.12em]', t.faint)}>Moodle printed</p>
                <p className={cx('mt-0.5 text-[12px] font-semibold leading-snug', t.ink)}>{formatPercent(totals.officialPercent)} overall</p>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Per subject and lab */}
      {courses.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2 px-1">
            <h2 className={cx('font-display text-[24px] leading-none', t.ink)}>SUBJECTS &amp; LABS</h2>
            <span className={cx('font-mono text-[9.5px] uppercase tracking-[0.14em]', t.faint)}>
              {totals.withData} reporting · {courses.length} courses
            </span>
          </div>
          <div className={cx('grid gap-3', mobile ? '' : 'lg:grid-cols-2')}>
            {courses.map(({ course, stats, recovery, thresholds, hasData }) => {
              const below = hasData && stats.percent !== null && stats.percent < target * 100
              const moodleDiffers = hasData && stats.officialPercent !== null && stats.percent !== null && Math.abs(stats.officialPercent - stats.percent) > 0.05
              return (
                <article key={course.courseId} className={cx(t.card, 'flex flex-col gap-3')}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className={cx('text-[15px] font-semibold leading-snug', t.ink)}>{course.courseName}</h3>
                        {labName(course.courseName) ? (
                          <span className="rounded-full bg-[#e03131] px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-[#f2efe8]">Lab</span>
                        ) : null}
                      </div>
                      {hasData ? (
                        <p className={cx('mt-1 text-[11px]', t.soft)}>
                          {stats.attended} attended · {stats.total} held
                          {stats.pending > 0 ? ` · ${stats.pending} unmarked` : ''}
                          {stats.excused > 0 ? ` · ${stats.excused} excused` : ''}
                          {moodleDiffers ? ` · Moodle says ${formatPercent(stats.officialPercent)}` : ''}
                        </p>
                      ) : (
                        <p className={cx('mt-1 text-[11px]', t.soft)}>Not on Moodle yet · left out of the overall number</p>
                      )}
                    </div>
                    {hasData ? (
                      <p className={cx('shrink-0 text-[24px] font-semibold leading-none private', below ? 'text-[#e03131]' : t.ink)}>
                        {formatPercent(stats.percent, 1)}
                      </p>
                    ) : (
                      <span className={cx('shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.06em]', t.chip)}>
                        No Moodle data
                      </span>
                    )}
                  </div>

                  {!hasData ? (
                    <p className={cx(t.softCard, 'text-[12px] leading-relaxed', t.soft)}>
                      Moodle has no readable Attendance activity for this course yet. It is not shown as 0% and is not counted in your overall attendance.
                    </p>
                  ) : (
                    <>
                      {below ? (
                        <div className={cx(t.softCard, 'border-[#e03131]/50')}>
                          <p className={cx('font-mono text-[9.5px] uppercase tracking-[0.14em]', t.faint)}>Below target</p>
                          <p className={cx('mt-1 text-[15px] font-semibold leading-tight', t.ink)}>
                            Attend <span className="text-[#e03131]">{stats.mustAttend}</span> in a row to reach {thresholdLabel(target)}
                          </p>
                          {recovery.length > 0 ? (
                            <div className="mt-2.5 flex max-h-[104px] flex-wrap gap-1.5 overflow-y-auto">
                              {recovery.map((step) => (
                                <span
                                  key={step.step}
                                  className={cx(
                                    'rounded-full border px-2 py-1 font-mono text-[10px]',
                                    step.reached ? 'border-transparent bg-[#0a0a0a] text-[#f2efe8]' : step.step === recovery.length ? 'border-[#e03131] bg-[#f3d9d6] text-[#0a0a0a]' : t.chip,
                                  )}
                                >
                                  +{step.step} → {step.percent.toFixed(1)}%
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <div className={cx(t.softCard, 'flex items-end justify-between gap-3')}>
                          <div>
                            <p className={cx('font-mono text-[9.5px] uppercase tracking-[0.14em]', t.faint)}>You can bunk</p>
                            <p className={cx('mt-0.5 text-[38px] font-semibold leading-none text-[#e03131] private')}>{stats.safeBunks}</p>
                          </div>
                          <p className={cx('max-w-[16ch] pb-1 text-right text-[11px] leading-snug', t.soft)}>
                            more class{stats.safeBunks === 1 ? '' : 'es'} and still stay at or above {thresholdLabel(target)}
                          </p>
                        </div>
                      )}
                      <div className={cx('flex flex-wrap gap-1.5 border-t pt-2.5', t.line)}>
                        {thresholds.map((req) => (
                          <span key={req.threshold} className={cx('rounded-full border px-2 py-1 font-mono text-[10px]', req.below ? 'border-[#e03131] bg-[#f3d9d6] text-[#0a0a0a]' : t.chip)}>
                            {Math.round(req.threshold * 100)}%: {req.percent === null ? '—' : req.below ? `attend ${req.mustAttend} in a row` : req.safeBunks > 0 ? `${req.safeBunks} safe` : 'on the line'}
                          </span>
                        ))}
                        <span className={cx('rounded-full border px-2 py-1 font-mono text-[10px]', t.chip)}>
                          {course.sourceUrl ? 'Read-only from Moodle' : 'No attendance link'}
                        </span>
                      </div>
                    </>
                  )}
                </article>
              )
            })}
          </div>
          {noDataCourses.length > 0 ? (
            <p className={cx('px-1 text-[11px] leading-relaxed', t.soft)}>
              {noDataCourses.map((entry) => entry.course.courseName).join(', ')} {noDataCourses.length === 1 ? 'is' : 'are'} marked “not on Moodle yet” and left out of overall attendance.
            </p>
          ) : null}
        </section>
      ) : !hasAnyData ? null : (
        <section className={cx(t.card, 'text-center')}>
          <p className={cx('text-[14px] font-semibold', t.ink)}>No courses yet</p>
          <p className={cx('mt-1 text-[12px]', t.soft)}>Run a sync to pull your Moodle attendance courses.</p>
        </section>
      )}

      {/* Timetable matches */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
          <div>
            <h2 className={cx('font-display text-[24px] leading-none', t.ink)}>TIMETABLE MATCHES</h2>
            <p className={cx('mt-1 text-[11px]', t.soft)}>Which Moodle course each timetable subject maps to</p>
          </div>
          {classes.length > 0 && onOpenTimetable ? (
            <button type="button" onClick={onOpenTimetable} className={cx('inline-flex items-center gap-1 text-[11.5px] font-semibold', t.ink)}>
              Edit timetable <Upload className="size-3" />
            </button>
          ) : null}
        </div>
        {classes.length === 0 ? (
          <div className={cx(t.card, 'text-center')}>
            <span className="mx-auto grid size-11 place-items-center rounded-full bg-[#d0cabd] text-[#0a0a0a]">
              <CalendarOff className="size-5" />
            </span>
            <p className={cx('mt-3 text-[15px] font-semibold', t.ink)}>No timetable uploaded yet</p>
            <p className={cx('mx-auto mt-1 max-w-[36ch] text-[12px] leading-relaxed', t.soft)}>
              Upload the SIT master sheet and pick your batch. The planner then shows each subject match and the cost of skipping a day.
            </p>
            {onOpenTimetable ? (
              <button type="button" onClick={onOpenTimetable} className={cx('mt-3 inline-flex h-10 items-center gap-2 rounded-full px-4 text-[12px] font-semibold', t.primary)}>
                <Upload className="size-3.5" /> Upload timetable
              </button>
            ) : null}
          </div>
        ) : matches.length === 0 ? (
          <div className={cx(t.card, 'text-center')}>
            <p className={cx('text-[14px] font-semibold', t.ink)}>No subjects for batch {batch || 'All'}</p>
            <p className={cx('mt-1 text-[12px]', t.soft)}>Check the batch in Timetable, or upload the sheet for this semester.</p>
          </div>
        ) : (
          <div className={cx(t.card, 'divide-y', mobile ? 'divide-[#e4dfd4]' : 'divide-white/8')}>
            {matches.map((entry) => (
              <div key={entry.subject} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
                <span className={cx('min-w-0 flex-1 truncate text-[12.5px] font-semibold', t.ink)}>{entry.subject}</span>
                <span className={cx('font-mono text-[10px]', t.faint)}>
                  {entry.classes} class{entry.classes === 1 ? '' : 'es'}/week
                </span>
                {entry.match ? (
                  <span className={cx('rounded-full border px-2 py-0.5 text-[11px] font-medium', t.chip)}>
                    → {entry.match.course.courseName}
                    <span className={cx('ml-1 font-mono text-[9px] uppercase tracking-[0.08em]', t.faint)}>{entry.match.reason}</span>
                  </span>
                ) : (
                  <span className={cx('rounded-full border px-2 py-0.5 text-[11px] font-medium', t.chip)}>Not on Moodle yet</span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Days missed */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
          <div>
            <h2 className={cx('font-display text-[24px] leading-none', t.ink)}>DAYS YOU MISSED</h2>
            <p className={cx('mt-1 text-[11px]', t.soft)}>Absent, late and excused sessions on Moodle, newest first</p>
          </div>
          <span className={cx('font-mono text-[9.5px] uppercase tracking-[0.14em]', t.faint)}>
            {missed.reduce((sum, day) => sum + day.entries.length, 0)} sessions
          </span>
        </div>
        {missed.length === 0 ? (
          <div className={cx(t.card, 'text-center')}>
            <p className={cx('text-[14px] font-semibold', t.ink)}>No missed classes on Moodle</p>
            <p className={cx('mt-1 text-[12px]', t.soft)}>
              {hasAnyData ? 'Moodle has no absent, late or excused sessions in the synced attendance.' : 'Sync Moodle to see the days you missed.'}
            </p>
          </div>
        ) : (
          <div className={cx('space-y-2.5', mobile ? '' : 'lg:grid lg:grid-cols-2 lg:gap-2.5 lg:space-y-0')}>
            {missed.map((day) => (
              <article key={day.key} className={cx(t.softCard, 'p-3.5')}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className={cx('text-[13px] font-semibold', t.ink)}>{day.label}</p>
                  <span className={cx('font-mono text-[9.5px] uppercase tracking-[0.1em]', t.faint)}>
                    {day.entries.length} session{day.entries.length === 1 ? '' : 's'}
                  </span>
                </div>
                <ul className="mt-2 space-y-1.5">
                  {day.entries.map((entry) => (
                    <li key={entry.id} className="flex items-center gap-2.5">
                      <span className={cx('w-[42px] shrink-0 font-mono text-[10.5px]', t.soft)}>{entry.time ?? '—'}</span>
                      <span className={cx('min-w-0 flex-1 truncate text-[12px] font-semibold', t.ink)}>{entry.courseName}</span>
                      <span className={cx('shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.06em]', statusTone(entry.status, mobile))}>
                        {entry.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Week view */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
          <div>
            <h2 className={cx('font-display text-[24px] leading-none', t.ink)}>THE WEEK AHEAD</h2>
            <p className={cx('mt-1 text-[11px]', t.soft)}>
              Batch {batch || 'All'} · the % after skipping that whole day, from your Moodle attendance
            </p>
          </div>
        </div>

        {classes.length === 0 ? (
          <div className={cx(t.card, 'text-center')}>
            <p className={cx('text-[14px] font-semibold', t.ink)}>Upload a timetable to see the week</p>
            <p className={cx('mx-auto mt-1 max-w-[34ch] text-[12px] leading-relaxed', t.soft)}>
              The week view uses your batch, rooms and faculty names with the Moodle attendance numbers.
            </p>
          </div>
        ) : week.every((day) => day.classes.length === 0) ? (
          <div className={cx(t.card, 'text-center')}>
            <p className={cx('text-[14px] font-semibold', t.ink)}>No upcoming classes for batch {batch || 'All'}</p>
            <p className={cx('mt-1 text-[12px]', t.soft)}>Check the batch in Timetable, or upload the sheet for this semester.</p>
          </div>
        ) : (
          <div className={cx('grid gap-2.5', mobile ? '' : 'lg:grid-cols-2')}>
            {week.map((day) => {
              const dayTone = day.free
                ? t.softCard
                : day.safe
                  ? cx(t.softCard, t.safe, 'border-2')
                  : t.softCard
              return (
                <article key={day.key} className={cx(dayTone, 'p-3.5')}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#e03131]">{DAY_SHORT[day.day]}</span>
                      <span className={cx('text-[13.5px] font-semibold', t.ink)}>
                        {DAY_NAMES[day.day]} · {day.dateLabel}
                      </span>
                      {day.key === todayKey ? <span className={cx('rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase', t.chip)}>Today</span> : null}
                    </div>
                    {day.free ? (
                      <span className={cx('rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em]', t.chip)}>Free day</span>
                    ) : day.cheapest ? (
                      <span className="rounded-full bg-[#e03131] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-[#f2efe8]">
                        Cheapest day to skip
                      </span>
                    ) : day.safe ? (
                      <span className="rounded-full bg-[#e03131] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-[#f2efe8]">
                        Safe to skip
                      </span>
                    ) : day.unknown ? (
                      <span className={cx('rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em]', t.chip)}>
                        No data
                      </span>
                    ) : (
                      <span className={cx('rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em]', t.chip)}>
                        Risky
                      </span>
                    )}
                  </div>

                  {day.free ? (
                    <p className={cx('mt-2 text-[11.5px]', t.soft)}>No classes for batch {batch || 'All'}. Nothing to skip.</p>
                  ) : (
                    <>
                      <ul className="mt-2.5 space-y-1.5">
                        {day.classes.map((item) => {
                          const match = matchCourse(item.subject, attendance)
                          return (
                            <li key={item.id} className="flex items-start gap-2.5">
                              <span className={cx('w-[84px] shrink-0 font-mono text-[10.5px]', t.soft)}>
                                {item.start ? `${item.start}${item.end ? `–${item.end}` : ''}` : item.period || '—'}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className={cx('block truncate text-[12.5px] font-semibold', t.ink)}>{item.subject}</span>
                                <span className={cx('block truncate text-[10.5px]', t.soft)}>
                                  {[item.room, item.teacher, item.batch ? `Batch ${item.batch}` : ''].filter(Boolean).join(' · ') || 'No room or teacher given'}
                                </span>
                                <span className={cx('block truncate font-mono text-[9.5px]', t.faint)}>
                                  {match ? `Moodle: ${match.course.courseName}` : 'Not on Moodle yet'}
                                </span>
                              </span>
                              {batchStrength(item.batch, batch) === 2 ? (
                                <span className="shrink-0 rounded-full bg-[#e03131] px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-[#f2efe8]">Lab</span>
                              ) : null}
                            </li>
                          )
                        })}
                      </ul>
                      {day.effects.length > 0 || day.unmatched > 0 ? (
                        <div className={cx('mt-2.5 flex flex-wrap gap-1.5 border-t pt-2.5', t.line)}>
                          {day.effects.map((effect) => (
                            <span
                              key={effect.courseId}
                              className={cx(
                                'rounded-full border px-2 py-1 font-mono text-[10px]',
                                effect.safe === null
                                  ? t.chip
                                  : effect.safe
                                    ? 'border-[#e03131] bg-[#f3d9d6] text-[#0a0a0a]'
                                    : 'border-[#e03131] bg-[#e03131] text-[#f2efe8]',
                              )}
                            >
                              {effect.courseName}: {formatPercent(effect.before, 0)} → {formatPercent(effect.after, 1)}
                            </span>
                          ))}
                          {day.unmatched > 0 ? (
                            <span className={cx('rounded-full border px-2 py-1 font-mono text-[10px]', t.chip)}>
                              {day.unmatched} class{day.unmatched === 1 ? '' : 'es'} not on Moodle yet
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>

      <p className={cx('px-1 text-center font-mono text-[9.5px] uppercase tracking-[0.16em]', t.faint)}>
        <CalendarCheck className="mr-1 inline size-3" /> Safe bunks = floor((attended − target × held) / target) · Moodle attendance · Made By Aditya Singh
      </p>
    </div>
  )
}

function MiniStat({
  t,
  label,
  value,
  suffix,
}: {
  t: ReturnType<typeof themeFor>
  label: string
  value: string
  suffix?: string
}) {
  return (
    <div className={cx(t.softCard, 'px-3 py-2.5')}>
      <p className={cx('font-mono text-[9px] uppercase tracking-[0.14em]', t.faint)}>{label}</p>
      <p className={cx('mt-1 text-[17px] font-semibold leading-none private', t.ink)}>
        {value}
        {suffix ? <span className={cx('ml-1 text-[10px] font-normal', t.soft)}>{suffix}</span> : null}
      </p>
    </div>
  )
}
