import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowUpRight, ChevronDown, Clock3, Minus, Plus, TrendingUp } from 'lucide-react'

import type { CourseAttendance } from '../../shared/types'
import { aggregate, formatPercent, project, statsFor, thresholdLabel } from '../../shared/attendance'
import type { Risk } from '../../shared/attendance'
import { cx } from '../../lib/cx'
import { Button, EmptyState, Eyebrow, Gauge, GlassCard, Pill } from '../../components/ui'

const riskTone: Record<Risk, 'good' | 'warn' | 'bad' | 'neutral'> = {
  safe: 'good',
  watch: 'warn',
  risk: 'bad',
  critical: 'bad',
  unknown: 'neutral',
}

const dotColor: Record<string, string> = {
  present: 'bg-[#4ade80]',
  late: 'bg-[#38e8ff]',
  absent: 'bg-[#ff6f59]',
  excused: 'bg-[#8b5cff]',
  unmarked: 'bg-white/15',
}

export function AttendanceView({
  attendance,
  target,
  onTargetChange,
  isNew,
  onOpenCourse,
}: {
  attendance: CourseAttendance[]
  target: number
  onTargetChange: (value: number) => void
  isNew: (key: string) => boolean
  onOpenCourse: (course: CourseAttendance) => void
}) {
  const totals = useMemo(() => aggregate(attendance, target), [attendance, target])

  if (attendance.length === 0) {
    return (
      <EmptyState
        icon={<Clock3 className="size-5" />}
        title="No attendance data yet"
        body="The attendance plugin has not returned any sessions for your enrolled courses. Run a sync, or open Moodle once so the plugin renders its table."
      />
    )
  }

  return (
    <div className="space-y-5">
      <GlassCard className="p-6 sm:p-8" hover={false}>
        <div className="grid gap-8 lg:grid-cols-[auto_1fr] lg:items-center">
          <div className="flex items-center gap-6">
            <Gauge value={totals.percent} target={target} size={150} label="computed" />
            <div>
              <Eyebrow>Semester aggregate</Eyebrow>
              <p className="mt-2 flex items-baseline gap-2">
                <span className="private text-[34px] font-medium leading-none tracking-tight text-ink">
                  {formatPercent(totals.percent)}
                </span>
                {totals.percent !== null ? (
                  <Pill tone={totals.percent >= target * 100 ? 'good' : 'bad'}>
                    {totals.percent >= target * 100 ? 'above' : 'below'} {thresholdLabel(target)}
                  </Pill>
                ) : null}
              </p>
              <p className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-faint">
                {totals.attended}/{totals.total} marked sessions · {totals.withData}/{totals.courses} courses reporting
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10.5px] text-muted">
                  Portal shows <span className="private text-ink">{formatPercent(totals.officialPercent)}</span>
                </span>
                {totals.officialPercent !== null && totals.percent !== null ? (
                  <Pill tone={Math.abs(totals.officialPercent - totals.percent) < 0.5 ? 'good' : 'warn'}>
                    {totals.officialPercent - totals.percent > 0 ? '+' : ''}
                    {(totals.officialPercent - totals.percent).toFixed(1)} pt gap
                  </Pill>
                ) : null}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Can miss safely" value={String(totals.safeBunks)} unit="classes" tone="good" />
            <Metric label="Must attend" value={String(totals.mustAttend)} unit="in a row" tone={totals.mustAttend > 0 ? 'bad' : 'good'} />
            <Metric label="Pending marks" value={String(totals.pending)} unit="sessions" tone="warn" />
            <div className="rounded-2xl border border-white/8 bg-black/25 p-4">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">Your threshold</p>
              <div className="mt-2 flex gap-1.5">
                {[0.75, 0.8, 0.85].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onTargetChange(value)}
                    className={cx(
                      'h-8 flex-1 rounded-lg border font-mono text-[11px] transition-colors',
                      Math.abs(target - value) < 0.001
                        ? 'border-transparent bg-[linear-gradient(100deg,#8b5cff,#38e8ff)] text-black'
                        : 'border-white/12 text-muted hover:border-white/25 hover:text-ink',
                    )}
                  >
                    {Math.round(value * 100)}%
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        {totals.pending > 0 ? (
          <p className="mt-6 flex items-start gap-2 rounded-xl border border-[#ffbc5c]/25 bg-[#ffbc5c]/[0.07] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#ffd69a]">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            {totals.pending} conducted sessions are not marked yet. They are excluded from both percentages, so the
            number can still move when the faculty updates them.
          </p>
        ) : null}
      </GlassCard>

      <div className="grid gap-4 xl:grid-cols-2">
        {attendance.map((course) => (
          <CourseCard
            key={course.courseId}
            course={course}
            target={target}
            fresh={isNew(`attendance:${course.courseId}`)}
            onOpen={() => onOpenCourse(course)}
          />
        ))}
      </div>
    </div>
  )
}

function Metric({ label, value, unit, tone }: { label: string; value: string; unit: string; tone: 'good' | 'bad' | 'warn' }) {
  const color = tone === 'good' ? 'text-[#9af0bb]' : tone === 'bad' ? 'text-[#ffb3a8]' : 'text-[#ffd69a]'
  return (
    <div className="rounded-2xl border border-white/8 bg-black/25 p-4">
      <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">{label}</p>
      <p className={cx('private mt-1.5 text-[26px] font-medium leading-none', color)}>{value}</p>
      <p className="mt-1 text-[10.5px] text-muted">{unit}</p>
    </div>
  )
}

export function CourseCard({
  course,
  target,
  fresh,
  onOpen,
}: {
  course: CourseAttendance
  target: number
  fresh: boolean
  onOpen: () => void
}) {
  const stats = useMemo(() => statsFor(course, target), [course, target])
  const [open, setOpen] = useState(false)
  const [attend, setAttend] = useState(0)
  const [miss, setMiss] = useState(0)
  const projected = project(stats.attended, stats.total, attend, miss)
  const projectedOk = projected !== null && projected >= target * 100
  const recent = course.sessions.slice(-16)

  return (
    <GlassCard className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={riskTone[stats.status]}>{stats.status}</Pill>
            {fresh ? <span className="new-badge rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.16em]">new</span> : null}
          </div>
          <h3 className="mt-2.5 truncate text-[15px] font-medium tracking-tight text-ink">{course.courseName}</h3>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-faint">
            {stats.total} marked · {stats.pending} pending · {stats.excused} excused
          </p>
        </div>
        <Gauge value={stats.percent} target={target} size={92} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-white/8 bg-black/25 px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">Portal figure</p>
          <p className="private mt-1 text-[15px] text-ink">{formatPercent(stats.officialPercent)}</p>
        </div>
        <div className="rounded-xl border border-white/8 bg-black/25 px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">Session proof</p>
          <p className="private mt-1 text-[15px] text-ink">{formatPercent(stats.percent)}</p>
        </div>
      </div>

      {stats.delta !== null && Math.abs(stats.delta) >= 0.5 ? (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#ffd69a]">
          <TrendingUp className="size-3" />
          The portal is {Math.abs(stats.delta).toFixed(1)} points {stats.delta > 0 ? 'higher' : 'lower'} than the marked sessions.
        </p>
      ) : null}

      <div className="mt-4 flex items-center gap-2">
        {recent.length > 0 ? (
          <div className="flex flex-1 items-center gap-[3px]">
            {recent.map((session) => (
              <span
                key={session.id}
                title={`${new Date(session.date).toLocaleDateString()} · ${session.status}`}
                className={cx('h-5 flex-1 rounded-[2px]', dotColor[session.status] ?? 'bg-white/15')}
              />
            ))}
          </div>
        ) : (
          <p className="flex-1 text-[11px] text-faint">No individual sessions listed by the plugin.</p>
        )}
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="flex h-8 shrink-0 items-center gap-1 rounded-full border border-white/12 px-3 text-[11px] text-body transition-colors hover:border-white/30 hover:text-ink"
          data-cursor="Simulate"
        >
          What if <ChevronDown className={cx('size-3 transition-transform', open && 'rotate-180')} />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-[#4ade80]/20 bg-[#4ade80]/[0.06] px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#9af0bb]">Can miss</p>
          <p className="private mt-0.5 text-[17px] text-ink">
            {stats.safeBunks} <span className="text-[10px] text-muted">classes</span>
          </p>
        </div>
        <div className="rounded-xl border border-[#ff6f59]/20 bg-[#ff6f59]/[0.06] px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#ffb3a8]">Must attend</p>
          <p className="private mt-0.5 text-[17px] text-ink">
            {stats.mustAttend} <span className="text-[10px] text-muted">in a row</span>
          </p>
        </div>
      </div>

      {open ? (
        <div className="mt-4 rounded-2xl border border-white/10 bg-black/35 p-4">
          <div className="flex items-center justify-between">
            <Eyebrow>What-if simulator</Eyebrow>
            <span className={cx('private font-mono text-[13px]', projectedOk ? 'text-[#9af0bb]' : 'text-[#ffb3a8]')}>
              {projected === null ? '—' : `${projected.toFixed(1)}%`}
            </span>
          </div>
          <SimulatorRow
            label="Attend next"
            value={attend}
            onChange={setAttend}
            tone="#4ade80"
          />
          <SimulatorRow label="Miss next" value={miss} onChange={setMiss} tone="#ff6f59" />
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(100, projected ?? 0)}%`,
                background: projectedOk ? 'linear-gradient(90deg,#4ade80,#38e8ff)' : 'linear-gradient(90deg,#ffbc5c,#ff6f59)',
              }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between">
            <p className="text-[10.5px] text-faint">
              Target line {thresholdLabel(target)} · {stats.attended + attend}/{stats.total + attend + miss}
            </p>
            <Button size="sm" variant="ghost" onClick={onOpen} data-cursor="Open details">
              Sessions <ArrowUpRight className="size-3" />
            </Button>
          </div>
        </div>
      ) : null}
    </GlassCard>
  )
}

function SimulatorRow({
  label,
  value,
  onChange,
  tone,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  tone: string
}) {
  return (
    <div className="mt-3">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] text-muted">{label}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={`Fewer ${label}`}
            onClick={() => onChange(Math.max(0, value - 1))}
            className="grid size-6 place-items-center rounded-md border border-white/12 text-muted hover:text-ink"
          >
            <Minus className="size-3" />
          </button>
          <span className="w-5 text-center font-mono text-[11px] text-ink">{value}</span>
          <button
            type="button"
            aria-label={`More ${label}`}
            onClick={() => onChange(Math.min(30, value + 1))}
            className="grid size-6 place-items-center rounded-md border border-white/12 text-muted hover:text-ink"
          >
            <Plus className="size-3" />
          </button>
        </div>
      </div>
      <input
        type="range"
        min={0}
        max={30}
        value={value}
        aria-label={label}
        onChange={(event) => onChange(Number(event.target.value))}
        className="range"
        style={{ ['--fill' as string]: `${(value / 30) * 100}%`, accentColor: tone }}
      />
    </div>
  )
}
