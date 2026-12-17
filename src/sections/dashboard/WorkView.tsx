/* Made By Aditya Singh */
import { useEffect, useMemo, useState } from 'react'
import { AlarmClock, ArrowUpRight, CheckCircle2, FileText, Pause, Play, RotateCcw, Timer } from 'lucide-react'

import type { Assignment } from '../../shared/types'
import { urgencyQueue } from '../../lib/diff'
import { cx } from '../../lib/cx'
import { Button, EmptyState, Eyebrow, GlassCard, Modal, Pill } from '../../components/ui'

const statusTone = {
  'not-submitted': 'bad',
  draft: 'warn',
  submitted: 'good',
  graded: 'violet',
  unknown: 'neutral',
} as const

const statusLabel = {
  'not-submitted': 'not submitted',
  draft: 'draft',
  submitted: 'submitted',
  graded: 'graded',
  unknown: 'unknown',
} as const

export function useTick(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

function countdown(iso: string | null, now: number): string {
  if (!iso) return 'no due date'
  const diff = Date.parse(iso) - now
  if (Number.isNaN(diff)) return 'no due date'
  if (diff <= 0) {
    const late = Math.abs(diff)
    const hours = Math.floor(late / 3_600_000)
    return hours >= 24 ? `overdue ${Math.floor(hours / 24)}d` : `overdue ${hours}h`
  }
  const hours = Math.floor(diff / 3_600_000)
  const minutes = Math.floor((diff % 3_600_000) / 60_000)
  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h left`
  if (hours >= 1) return `${hours}h ${minutes}m left`
  return `${minutes}m left`
}

export function WorkView({
  assignments,
  onFocus,
}: {
  assignments: Assignment[]
  onFocus: (assignment: Assignment) => void
}) {
  const now = useTick()
  const urgent = useMemo(() => urgencyQueue(assignments, now), [assignments, now])
  const [filter, setFilter] = useState<'all' | 'open' | 'graded'>('all')

  const visible = assignments.filter((assignment) => {
    if (filter === 'open') return assignment.status !== 'submitted' && assignment.status !== 'graded'
    if (filter === 'graded') return assignment.status === 'graded'
    return true
  })

  if (assignments.length === 0) {
    return (
      <EmptyState
        icon={<FileText className="size-5" />}
        title="No published coursework"
        body="Moodle has not listed any assignment or quiz for the courses it could read. Sync again after the faculty publishes the next task."
      />
    )
  }

  return (
    <div className="space-y-5">
      <GlassCard className="p-6 sm:p-7" hover={false}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Eyebrow>The 48-hour radar</Eyebrow>
            <h2 className="mt-2 text-[20px] font-medium tracking-tight text-ink">
              {urgent.length === 0 ? 'Nothing on fire in the next two days' : `${urgent.length} task${urgent.length === 1 ? '' : 's'} inside the urgent window`}
            </h2>
          </div>
          <Pill tone={urgent.length === 0 ? 'good' : 'bad'}>
            <AlarmClock className="size-3" /> {urgent.length} urgent
          </Pill>
        </div>

        {urgent.length > 0 ? (
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {urgent.map(({ assignment, hoursLeft, bucket }) => (
              <div key={assignment.id} className="relative overflow-hidden rounded-2xl border border-[#e03131]/25 bg-[#e03131]/[0.06] p-4">
                <div className="absolute -right-8 -top-8 size-24 rounded-full bg-[#e03131]/20 blur-2xl" />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#f2efe8]">
                      {bucket}h escalation · {assignment.kind}
                    </p>
                    <p className="mt-1.5 truncate text-[13.5px] text-ink">{assignment.name}</p>
                    <p className="mt-1 truncate text-[11px] text-muted">{assignment.courseName}</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/12 px-2 py-1 font-mono text-[10px] text-ink">
                    {hoursLeft < 1 ? `${Math.round(hoursLeft * 60)}m` : `${Math.round(hoursLeft)}h`}
                  </span>
                </div>
                <div className="relative mt-3 flex gap-2">
                  <Button size="sm" onClick={() => onFocus(assignment)} data-cursor="Focus room">
                    <Timer className="size-3.5" /> Focus room
                  </Button>
                  <a
                    href={assignment.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center gap-1 rounded-full border border-white/15 px-3 text-[12px] text-body hover:text-ink"
                  >
                    Moodle <ArrowUpRight className="size-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
            The radar watches every unsubmitted task. When one enters the 48-hour window, it escalates at 48, 24, 6 and
            1 hour, on this device and on your phone.
          </p>
        )}
      </GlassCard>

      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'open', 'graded'] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={cx(
              'h-8 rounded-full border px-3.5 font-mono text-[10.5px] uppercase tracking-[0.12em] transition-colors',
              filter === value ? 'border-transparent bg-white text-black' : 'border-white/12 text-muted hover:text-ink',
            )}
          >
            {value}
          </button>
        ))}
        <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.14em] text-faint">{visible.length} items</span>
      </div>

      <div className="overflow-hidden rounded-[20px] border border-white/8">
        {visible.map((assignment) => (
          <div
            key={assignment.id}
            className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] bg-white/[0.02] px-4 py-3.5 last:border-b-0 sm:px-5"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Pill tone={assignment.kind === 'quiz' ? 'violet' : 'neutral'}>{assignment.kind}</Pill>
                <span className="truncate text-[13px] text-ink">{assignment.name}</span>
              </div>
              <p className="mt-1 truncate font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                {assignment.courseName}
                {assignment.dueAt ? ` · due ${new Date(assignment.dueAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {assignment.grade ? <span className="private font-mono text-[11px] text-[#f2efe8]">{assignment.grade}</span> : null}
              <Pill tone={statusTone[assignment.status]}>{statusLabel[assignment.status]}</Pill>
              <span className="hidden w-28 text-right font-mono text-[10px] text-muted sm:block">
                {countdown(assignment.dueAt, now)}
              </span>
              <a
                href={assignment.url}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${assignment.name} in Moodle`}
                className="grid size-8 place-items-center rounded-full border border-white/12 text-muted hover:text-ink"
              >
                <ArrowUpRight className="size-3.5" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function FocusRoom({
  assignment,
  onClose,
  onVerify,
}: {
  assignment: Assignment | null
  onClose: () => void
  onVerify: () => void
}) {
  const [seconds, setSeconds] = useState(25 * 60)
  const [running, setRunning] = useState(false)
  const [rounds, setRounds] = useState(0)

  useEffect(() => {
    if (!assignment) return
    setSeconds(25 * 60)
    setRunning(false)
    setRounds(0)
  }, [assignment])

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      setSeconds((value) => {
        if (value <= 1) {
          setRounds((count) => count + 1)
          return 25 * 60
        }
        return value - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [running])

  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0')
  const secs = String(seconds % 60).padStart(2, '0')

  return (
    <Modal
      open={Boolean(assignment)}
      onClose={onClose}
      title={assignment?.name ?? 'Focus room'}
      subtitle={assignment ? `${assignment.courseName} · ${countdown(assignment.dueAt, Date.now())}` : undefined}
      width="max-w-xl"
    >
      <div className="flex flex-col items-center gap-5">
        <div className="relative grid size-52 place-items-center">
          <svg viewBox="0 0 200 200" className="absolute inset-0 size-full -rotate-90">
            <circle cx="100" cy="100" r="88" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
            <circle
              cx="100"
              cy="100"
              r="88"
              fill="none"
              stroke="url(#focus-grad)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${(seconds / (25 * 60)) * 553} 553`}
              style={{ transition: 'stroke-dasharray 900ms linear' }}
            />
            <defs>
              <linearGradient id="focus-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#e03131" />
                <stop offset="1" stopColor="#f2efe8" />
              </linearGradient>
            </defs>
          </svg>
          <div className="text-center">
            <p className="font-mono text-[38px] font-light tracking-tight text-ink">
              {minutes}:{secs}
            </p>
            <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.2em] text-faint">
              {rounds} round{rounds === 1 ? '' : 's'} done
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <Button onClick={() => setRunning((value) => !value)}>
            {running ? <Pause className="size-4" /> : <Play className="size-4" />}
            {running ? 'Pause' : 'Start 25 minutes'}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setSeconds(25 * 60)
              setRunning(false)
            }}
          >
            <RotateCcw className="size-4" /> Reset
          </Button>
        </div>

        <div className="w-full space-y-2 rounded-xl border border-white/8 bg-black/30 p-4">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-faint">Submission status, live</p>
          <p className="flex items-center gap-2 text-[12.5px] text-ink">
            {assignment?.status === 'submitted' || assignment?.status === 'graded' ? (
              <>
                <CheckCircle2 className="size-4 text-[#f2efe8]" /> {assignment?.status}
              </>
            ) : (
              <>
                <AlarmClock className="size-4 text-[#e03131]" />{' '}
                {assignment ? statusLabel[assignment.status] : ''}
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={assignment?.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 px-3.5 text-[12px] text-body hover:text-ink"
            >
              Open the prompt <ArrowUpRight className="size-3.5" />
            </a>
            <Button size="sm" onClick={onVerify} data-cursor="Re-check Moodle">
              Re-check Moodle
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
