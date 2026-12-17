/* Made By Aditya Singh */
import { useEffect, useState } from 'react'

import { cx } from '../lib/cx'
import { formatClock, formatDateDMY, type ClockFormat } from '../lib/clock'

/* Live HH:MM:SS + DD-MM-YYYY clock. Runs every second. */
export function LiveClock({
  className = '',
  stacked = false,
  dark = false,
  format = '24',
}: {
  className?: string
  stacked?: boolean
  dark?: boolean
  format?: ClockFormat
}) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return (
    <span
      className={cx(
        'inline-flex font-mono tabular-nums',
        stacked ? 'flex-col items-end leading-tight' : 'items-baseline gap-2',
        dark ? 'text-[#0a0a0a]' : 'text-[#f2efe8]',
        className,
      )}
      aria-label={`Current time ${formatClock(now, format)}, date ${formatDateDMY(now)}`}
    >
      <span className="text-[15px] font-bold tracking-[0.06em]">{formatClock(now, format)}</span>
      <span className={cx('text-[10px] font-medium tracking-[0.12em]', dark ? 'text-[#56524a]' : 'text-[#9b968b]')}>
        {formatDateDMY(now)}
      </span>
    </span>
  )
}
