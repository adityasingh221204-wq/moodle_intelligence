/* Made By Aditya Singh */
/*
  Bunk Planner screen. Same attendance sessions and target as Today, plus the
  uploaded timetable for the selected batch. Works on phone (bone paper) and
  desktop (ink cards).
*/
import { useMemo } from 'react'
import { ArrowLeft, CalendarCheck, CalendarOff, Check, Minus, Upload, X } from 'lucide-react'

import type { CourseAttendance, SessionStatus } from '../shared/types'
import { aggregate, formatPercent, thresholdLabel } from '../shared/attendance'
import {
  TARGET_CHOICES,
  batchStrength,
  plannerCourses,
  weekPlan,
} from '../lib/bunk'
import { MARK_PREFIX, MARK_STATUS, localDateKey, type MarkChoice } from '../lib/marks'
import { DAY_NAMES, DAY_SHORT, type TimetableClass } from '../lib/timetable'
import { cx } from '../lib/cx'

export interface PlannerMark {
  id: string
  date: string
  description: string
}

export interface BunkPlannerProps {
  attendance: CourseAttendance[]
  target: number
  onTargetChange: (value: number) => void
  classes: TimetableClass[]
  batch: string
  onMark?: (courseId: string, status: SessionStatus, mark: PlannerMark) => void
  onOpenTimetable?: () => void
  onSync?: () => void
  onBack?: () => void
  loading?: boolean
  mobile?: boolean
  studentName?: string | null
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

export function BunkPlanner(props: BunkPlannerProps) {
  const { attendance, target, onTargetChange, classes, batch, onMark, onOpenTimetable, onSync, onBack, mobile = false } = props
  const t = themeFor(mobile)
  const now = useMemo(() => new Date(), [])
  const todayKey = localDateKey(now)
  const totals = useMemo(() => aggregate(attendance, target), [attendance, target])
  const courses = useMemo(() => plannerCourses(attendance, target), [attendance, target])
  const week = useMemo(() => weekPlan(classes, batch, attendance, target, now, 7), [classes, batch, attendance, target, now])
  const cheapest = week.find((day) => day.cheapest) ?? null
  const noMarks = !attendance.some((course) => course.sessions.some((session) => session.status !== 'unmarked'))

  function markCourse(course: CourseAttendance, choice: MarkChoice) {
    if (!onMark) return
    const existing = course.sessions.find((session) => session.id.startsWith(`${MARK_PREFIX}${course.courseId}:${todayKey}`))
    onMark(course.courseId, MARK_STATUS[choice], {
      id: existing?.id ?? `${MARK_PREFIX}${course.courseId}:${todayKey}`,
      date: `${todayKey}T12:00:00`,
      description: `Marked ${choice} in Bunk Planner`,
    })
  }

  return (
    <div className={t.wrap} id="bunk-planner">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e03131]">Planner / BUNK</p>
          <h1 className={cx('mt-1 font-display text-[38px] leading-none sm:text-[42px]', t.ink)}>Bunk Planner</h1>
          <p className={cx('mt-2 max-w-[54ch] text-[12px] leading-relaxed', t.soft)}>
            Your real marked sessions, your target. See what you can safely skip, what it takes to climb back, and the cheapest day this week.
          </p>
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
          <p className={cx('text-[11px]', t.soft)}>Saved on this device and shared with Today and YOU.</p>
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

      {noMarks ? (
        <section className={cx(t.card, 'border-[#e03131]')}>
          <p className={cx('text-[14px] font-semibold', t.ink)}>No attendance is marked yet</p>
          <p className={cx('mt-1 text-[12px] leading-relaxed', t.soft)}>
            Sync Moodle or mark a class below as attended, bunked or cancelled. Every number here updates the moment a mark lands.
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
                <p className={cx('mt-1 text-[11.5px]', t.soft)}>classes you can still bunk this term</p>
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
                  : 'No full day is safe to skip with these marks. Attend the next classes to build a buffer.'}
              </p>
            )}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <MiniStat t={t} label="Attended / held" value={`${totals.attended}/${totals.total}`} />
          <MiniStat t={t} label="To reach target" value={String(totals.mustAttend)} suffix="classes in a row" />
          <MiniStat t={t} label="Courses reporting" value={`${totals.withData}/${totals.courses}`} />
        </div>
      </section>

      {/* Per subject and lab */}
      {courses.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2 px-1">
            <h2 className={cx('font-display text-[24px] leading-none', t.ink)}>SUBJECTS &amp; LABS</h2>
            <span className={cx('font-mono text-[9.5px] uppercase tracking-[0.14em]', t.faint)}>{courses.length} courses</span>
          </div>
          <div className={cx('grid gap-3', mobile ? '' : 'lg:grid-cols-2')}>
            {courses.map(({ course, stats, recovery }) => {
              const below = stats.percent !== null && stats.percent < target * 100
              const todaysMark = [...course.sessions].reverse().find((session) => session.id.startsWith(`${MARK_PREFIX}${course.courseId}:${todayKey}`))?.status
              return (
                <article key={course.courseId} className={cx(t.card, 'flex flex-col gap-3')}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className={cx('text-[15px] font-semibold leading-snug', t.ink)}>{course.courseName}</h3>
                      <p className={cx('mt-1 text-[11px]', t.soft)}>
                        {stats.attended} attended · {stats.total} held
                        {stats.pending > 0 ? ` · ${stats.pending} unmarked` : ''}
                        {stats.excused > 0 ? ` · ${stats.excused} cancelled` : ''}
                      </p>
                    </div>
                    <p className={cx('shrink-0 text-[24px] font-semibold leading-none private', below ? 'text-[#e03131]' : t.ink)}>
                      {formatPercent(stats.percent, 1)}
                    </p>
                  </div>

                  {stats.percent === null ? (
                    <p className={cx(t.softCard, 'text-[12px] leading-relaxed', t.soft)}>
                      No marked sessions for this course yet. Mark today below or sync Moodle.
                    </p>
                  ) : below ? (
                    <div className={cx(t.softCard, 'border-[#e03131]/50')}>
                      <div className="flex items-end justify-between gap-3">
                        <div>
                          <p className={cx('font-mono text-[9.5px] uppercase tracking-[0.14em]', t.faint)}>Below target</p>
                          <p className={cx('mt-1 text-[15px] font-semibold leading-tight', t.ink)}>
                            Attend <span className="text-[#e03131]">{stats.mustAttend}</span> in a row to reach {thresholdLabel(target)}
                          </p>
                        </div>
                      </div>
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

                  {onMark ? (
                    <div className={cx('flex flex-wrap items-center gap-1.5 border-t pt-3', t.line)}>
                      <span className={cx('mr-1 font-mono text-[9.5px] uppercase tracking-[0.12em]', t.faint)}>Today</span>
                      <MarkButton mobile={mobile} active={todaysMark === 'present'} tone="attended" onClick={() => markCourse(course, 'attended')}>
                        <Check className="size-3" /> Attended
                      </MarkButton>
                      <MarkButton mobile={mobile} active={todaysMark === 'absent'} tone="bunked" onClick={() => markCourse(course, 'bunked')}>
                        <X className="size-3" /> Bunked
                      </MarkButton>
                      <MarkButton mobile={mobile} active={todaysMark === 'excused'} tone="cancelled" onClick={() => markCourse(course, 'cancelled')}>
                        <Minus className="size-3" /> Cancelled
                      </MarkButton>
                    </div>
                  ) : null}
                </article>
              )
            })}
          </div>
        </section>
      ) : !noMarks ? (
        <section className={cx(t.card, 'text-center')}>
          <p className={cx('text-[14px] font-semibold', t.ink)}>No courses yet</p>
          <p className={cx('mt-1 text-[12px]', t.soft)}>Run a sync to pull your Moodle attendance courses.</p>
        </section>
      ) : null}

      {/* Week view */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
          <div>
            <h2 className={cx('font-display text-[24px] leading-none', t.ink)}>THE WEEK AHEAD</h2>
            <p className={cx('mt-1 text-[11px]', t.soft)}>
              Batch {batch || 'All'} · the % after skipping that whole day
            </p>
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
            <p className={cx('mx-auto mt-1 max-w-[34ch] text-[12px] leading-relaxed', t.soft)}>
              Upload the SIT master sheet and pick your batch. The planner then shows each upcoming day, its classes and the cost of skipping it.
            </p>
            {onOpenTimetable ? (
              <button type="button" onClick={onOpenTimetable} className={cx('mt-3 inline-flex h-10 items-center gap-2 rounded-full px-4 text-[12px] font-semibold', t.primary)}>
                <Upload className="size-3.5" /> Upload timetable
              </button>
            ) : null}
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
                        {day.classes.map((item) => (
                          <li key={item.id} className="flex items-start gap-2.5">
                            <span className={cx('w-[84px] shrink-0 font-mono text-[10.5px]', t.soft)}>
                              {item.start ? `${item.start}${item.end ? `–${item.end}` : ''}` : item.period || '—'}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className={cx('block truncate text-[12.5px] font-semibold', t.ink)}>{item.subject}</span>
                              <span className={cx('block truncate text-[10.5px]', t.soft)}>
                                {[item.room, item.teacher, item.batch ? `Batch ${item.batch}` : ''].filter(Boolean).join(' · ') || 'No room or teacher given'}
                              </span>
                            </span>
                            {batchStrength(item.batch, batch) === 2 ? (
                              <span className="shrink-0 rounded-full bg-[#e03131] px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-[#f2efe8]">Lab</span>
                            ) : null}
                          </li>
                        ))}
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
        <CalendarCheck className="mr-1 inline size-3" /> Safe bunks = floor((attended − target × held) / target) · Made By Aditya Singh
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

function MarkButton({
  children,
  active,
  tone,
  onClick,
  mobile,
}: {
  children: React.ReactNode
  active: boolean
  tone: MarkChoice
  onClick: () => void
  mobile: boolean
}) {
  const activeCls =
    tone === 'attended'
      ? 'border-transparent bg-[#0a0a0a] text-[#f2efe8]'
      : tone === 'bunked'
        ? 'border-transparent bg-[#e03131] text-[#f2efe8]'
        : 'border-transparent bg-[#56524a] text-[#f2efe8]'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-[10.5px] font-semibold transition-colors',
        active ? activeCls : mobile ? 'border-[#0a0a0a] bg-[#f2efe8] text-[#0a0a0a]' : 'border-white/15 bg-white/[0.04] text-body hover:border-white/30',
      )}
    >
      {children}
    </button>
  )
}
