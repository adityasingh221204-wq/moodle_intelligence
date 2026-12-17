/* Made By Aditya Singh */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  CalendarDays,
  CalendarRange,
  Command,
  Inbox,
  LayoutGrid,
  User,
  X,
} from 'lucide-react'

import { cx } from '../lib/cx'
import { classCountdown } from '../lib/clock'
import { classTimeLabel, todaySchedule, type TimetableClass } from '../lib/timetable'
import type { ClockFormat } from '../lib/clock'

export type AccessKey = 'today' | 'timetable' | 'calendar' | 'work' | 'more'

export const ACCESS_ITEMS: Array<{ key: AccessKey; index: string; label: string; icon: typeof Inbox }> = [
  { key: 'today', index: '01', label: 'Today', icon: Inbox },
  { key: 'timetable', index: '02', label: 'Timetable', icon: CalendarRange },
  { key: 'calendar', index: '03', label: 'Calendar', icon: CalendarDays },
  { key: 'work', index: '04', label: 'Work', icon: LayoutGrid },
  { key: 'more', index: '05', label: 'More', icon: User },
]

/* Small "next class" chip. Reads the saved timetable only, never invents a class. */
export function NextClassChip({
  classes,
  batch,
  onClick,
  className = '',
  format = '24',
}: {
  classes: TimetableClass[]
  batch: string
  onClick?: () => void
  className?: string
  format?: ClockFormat
}) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const schedule = useMemo(() => todaySchedule(classes, batch, now), [classes, batch, now])
  const next = schedule.next ?? schedule.nextDayFirst
  const countdown = schedule.next ? classCountdown(schedule.next, now) : ''
  const compact = countdown
    .replace(/^starts in (\d+) min$/, 'in $1m')
    .replace(/^(\d+) min left$/, '$1m left')
  const when = schedule.next
    ? schedule.nextIsNow
      ? compact || 'now'
      : compact || classTimeLabel(schedule.next, format)
    : schedule.nextDayLabel
  const label = next ? `${next.subject}${when ? ` · ${when}` : ''}` : 'No classes saved yet'

  const body = (
    <>
      <span className="bg-[#e03131] px-2 py-1 text-[9px] font-bold tracking-[0.16em] text-[#f2efe8]">NEXT CLASS</span>
      <span className="max-w-[128px] truncate px-2 py-1 text-[10px] font-bold uppercase tracking-[0.1em]">{label}</span>
    </>
  )

  if (!onClick) {
    return <div className={cx('inline-flex items-center border-[1.5px] border-[#f2efe8] bg-[#0a0a0a] font-mono text-[#f2efe8]', className)}>{body}</div>
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'inline-flex items-center border-[1.5px] border-[#f2efe8] bg-[#0a0a0a] font-mono text-[#f2efe8] transition-transform hover:-translate-y-0.5 hover:shadow-[3px_3px_0_#e03131]',
        className,
      )}
      title="Open today's timetable"
    >
      {body}
    </button>
  )
}

export interface ExtraCommand {
  label: string
  hint?: string
  run: () => void
}

/* Search / command palette: jump anywhere with the keyboard. Ctrl/⌘ + K. */
function CommandPalette({
  open,
  onClose,
  onSelect,
  extra = [],
}: {
  open: boolean
  onClose: () => void
  onSelect: (key: AccessKey) => void
  extra?: ExtraCommand[]
}) {
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setCursor(0)
      const timer = window.setTimeout(() => input.current?.focus(), 30)
      return () => window.clearTimeout(timer)
    }
  }, [open])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const nav = ACCESS_ITEMS.map((item) => ({
      id: item.key,
      index: item.index,
      label: item.label,
      hint: 'Go to tab',
      run: () => onSelect(item.key),
    }))
    const actions = extra.map((item, i) => ({ id: `extra-${i}`, index: '→', label: item.label, hint: item.hint ?? 'Action', run: item.run }))
    return [...nav, ...actions].filter((row) => !q || row.label.toLowerCase().includes(q) || row.hint.toLowerCase().includes(q))
  }, [query, extra, onSelect])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setCursor((value) => Math.min(rows.length - 1, value + 1))
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setCursor((value) => Math.max(0, value - 1))
      }
      if (event.key === 'Enter') {
        event.preventDefault()
        const row = rows[cursor]
        if (row) {
          row.run()
          onClose()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, rows, cursor, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[95] flex items-start justify-center bg-[#0a0a0a]/80 px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Search and commands">
      <button type="button" aria-label="Close search" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div className="relative w-full max-w-lg border-2 border-[#f2efe8] bg-[#0a0a0a] text-[#f2efe8] shadow-[10px_10px_0_#e03131]">
        <div className="flex items-center gap-3 border-b-2 border-[#f2efe8]/20 px-4 py-3">
          <Command className="size-4 text-[#e03131]" />
          <input
            ref={input}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setCursor(0)
            }}
            placeholder="Jump to a tab or run an action…"
            className="h-9 flex-1 bg-transparent font-mono text-[13px] text-[#f2efe8] placeholder:text-[#9b968b] focus:outline-none"
          />
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-7 place-items-center border border-[#f2efe8]/30">
            <X className="size-3.5" />
          </button>
        </div>
        <ul className="max-h-[52vh] overflow-y-auto p-2">
          {rows.length === 0 ? (
            <li className="px-3 py-6 text-center font-mono text-[11px] uppercase tracking-[0.16em] text-[#9b968b]">No match. Try “work” or “calendar”.</li>
          ) : null}
          {rows.map((row, i) => (
            <li key={row.id}>
              <button
                type="button"
                onMouseEnter={() => setCursor(i)}
                onClick={() => {
                  row.run()
                  onClose()
                }}
                className={cx(
                  'flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors',
                  i === cursor ? 'bg-[#e03131] text-[#f2efe8]' : 'hover:bg-[#f2efe8]/8',
                )}
              >
                <span className="w-6 font-mono text-[10px] tracking-[0.12em] opacity-70">{row.index}</span>
                <span className="flex-1 font-mono text-[12px] font-bold uppercase tracking-[0.12em]">{row.label}</span>
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] opacity-65">{row.hint}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="border-t border-[#f2efe8]/15 px-4 py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-[#9b968b]">
          ↑ ↓ move · enter open · esc close
        </div>
      </div>
    </div>
  )
}

/*
  The access bar. On desktop it is a top nav with the five destinations, a
  next-class chip and the search/command button. On a phone it collapses to
  the brand + command button; the floating dock below takes over navigation.
*/
export function AccessBar({
  active = null,
  onSelect,
  classes = [],
  batch = '',
  onNextClick,
  right,
  extraCommands = [],
  brandHref = '/',
  sticky = true,
  clockFormat = '24',
}: {
  variant?: 'landing' | 'app'
  active?: AccessKey | null
  onSelect: (key: AccessKey) => void
  classes?: TimetableClass[]
  batch?: string
  onNextClick?: () => void
  right?: ReactNode
  extraCommands?: ExtraCommand[]
  brandHref?: string
  sticky?: boolean
  clockFormat?: ClockFormat
}) {
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((value) => !value)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <header
        className={cx(
          'z-40 border-b-2 border-[#f2efe8]/25 bg-[#0a0a0a] text-[#f2efe8]',
          sticky && 'sticky top-0',
        )}
      >
        <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-3 px-4 sm:px-6">
          <a href={brandHref} className="flex shrink-0 items-center gap-2.5" aria-label="SIT Zine home">
            <img src="/icon.svg" alt="" className="size-9 shrink-0 border-2 border-[#f2efe8]" />
            <span className="hidden font-display text-[17px] leading-none tracking-[0.02em] xl:block">SIT Zine</span>
          </a>

          <nav className="no-scrollbar ml-1 hidden min-w-0 flex-1 items-center gap-0 overflow-x-auto md:flex" aria-label="Quick access">
            {ACCESS_ITEMS.map((item) => {
              const isActive = active === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelect(item.key)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cx(
                    'group flex h-9 shrink-0 items-center gap-1.5 px-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition-colors xl:px-2.5 xl:text-[10.5px] xl:tracking-[0.14em]',
                    isActive ? 'bg-[#e03131] text-[#f2efe8]' : 'text-[#d6d2c8] hover:bg-[#f2efe8]/10 hover:text-[#f2efe8]',
                  )}
                >
                  <span className={cx('text-[9px]', isActive ? 'opacity-80' : 'text-[#9b968b] group-hover:text-[#e03131]')}>{item.index}</span>
                  {item.label}
                </button>
              )
            })}
          </nav>

          <div className="flex flex-1 items-center justify-end gap-2 md:flex-none">
            {classes.length > 0 || onNextClick ? (
              <NextClassChip classes={classes} batch={batch} onClick={onNextClick} format={clockFormat} className="hidden xl:inline-flex" />
            ) : null}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex h-9 items-center gap-2 border-[1.5px] border-[#f2efe8]/40 px-3 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#d6d2c8] transition-colors hover:border-[#e03131] hover:text-[#f2efe8]"
              aria-label="Search and commands"
            >
              <Command className="size-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden border border-[#f2efe8]/30 px-1 text-[9px] lg:inline">⌘K</kbd>
            </button>
            {right}
          </div>
        </div>
      </header>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelect={onSelect}
        extra={[
          ...extraCommands,
          ...(extraCommands.some((item) => item.label.toLowerCase().includes('landing')) ? [] : [{ label: 'Landing page', hint: 'Open site', run: () => { window.location.href = '/' } }]),
          { label: 'Alerts', hint: 'Open alerts', run: () => { window.dispatchEvent(new CustomEvent('sit:open-alerts')) } },
        ]}
      />
    </>
  )
}

/* Floating bottom dock for phones: five thumb-sized stops, safe-area aware. */
export function MobileDock({
  active,
  onSelect,
  badgeKeys = {},
}: {
  active: AccessKey | null
  onSelect: (key: AccessKey) => void
  badgeKeys?: Partial<Record<AccessKey, boolean>>
}) {
  return (
    <nav
      aria-label="Quick access"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-3 md:hidden"
      style={{ paddingBottom: 'calc(10px + env(safe-area-inset-bottom))' }}
    >
      <div className="pointer-events-auto flex w-full max-w-[520px] items-stretch gap-1 border-2 border-[#0a0a0a] bg-[#0a0a0a] p-1.5 shadow-[5px_5px_0_#e03131]">
        {ACCESS_ITEMS.map(({ key, label, icon: Icon }) => {
          const isActive = active === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelect(key)}
              aria-current={isActive ? 'page' : undefined}
              className={cx(
                'relative flex h-[54px] flex-1 flex-col items-center justify-center gap-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.06em] transition-colors',
                isActive ? 'bg-[#e03131] text-[#f2efe8]' : 'text-[#d6d2c8] active:bg-[#f2efe8]/10',
              )}
            >
              <Icon className="size-[18px]" strokeWidth={isActive ? 2.3 : 1.8} />
              {label}
              {badgeKeys[key] ? <span className="absolute right-2 top-1.5 size-1.5 rounded-full bg-[#f2efe8]" /> : null}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
