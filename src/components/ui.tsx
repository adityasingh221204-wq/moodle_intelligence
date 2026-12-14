import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useEffect, useId } from 'react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'

import { cx } from '../lib/cx'

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'outline' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
}) {
  const styles = {
    primary:
      'text-[#08060f] bg-[linear-gradient(100deg,#c9b8ff,#8b5cff_38%,#38e8ff_78%,#a9f5ff)] shadow-[0_18px_50px_-24px_rgba(139,92,255,0.9)] hover:brightness-110',
    outline: 'text-ink border border-white/20 bg-white/[0.03] hover:bg-white/[0.08] hover:border-white/35',
    ghost: 'text-body hover:text-ink hover:bg-white/[0.06]',
    danger: 'text-[#2a0805] bg-[linear-gradient(100deg,#ffbc5c,#ff6f59)] hover:brightness-110',
  }[variant]
  const sizing = { sm: 'h-9 px-3.5 text-[12.5px]', md: 'h-11 px-5 text-[13.5px]', lg: 'h-13 px-7 text-[15px]' }[size]
  return (
    <button
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-tight transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-45',
        styles,
        sizing,
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function GlassCard({
  className,
  children,
  hover = true,
  as = 'div',
}: {
  className?: string
  children: ReactNode
  hover?: boolean
  as?: 'div' | 'section' | 'article'
}) {
  const Tag = as
  return (
    <Tag
      className={cx(
        'glass relative overflow-hidden rounded-[22px] shadow-[0_28px_80px_-50px_rgba(0,0,0,0.9)]',
        hover && 'glass-hover',
        className,
      )}
    >
      {children}
    </Tag>
  )
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        'font-mono text-[10.5px] uppercase tracking-[0.26em] text-muted',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Pill({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'violet'
  className?: string
}) {
  const tones = {
    neutral: 'border-white/12 bg-white/[0.05] text-body',
    good: 'border-[#4ade80]/30 bg-[#4ade80]/10 text-[#9af0bb]',
    warn: 'border-[#ffbc5c]/30 bg-[#ffbc5c]/10 text-[#ffd69a]',
    bad: 'border-[#ff6f59]/35 bg-[#ff6f59]/12 text-[#ffb3a8]',
    violet: 'border-[#8b5cff]/40 bg-[#8b5cff]/12 text-[#d3c2ff]',
  }[tone]
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em]',
        tones,
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        'inline-block size-4 animate-spin rounded-full border-2 border-white/25 border-t-white',
        className,
      )}
      aria-hidden
    />
  )
}

export function Field({
  label,
  hint,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId()
  return (
    <label className={cx('block', className)} htmlFor={id}>
      <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-muted">{label}</span>
      <input
        id={id}
        className="h-11 w-full rounded-xl border border-white/12 bg-black/40 px-3.5 text-[14px] text-ink placeholder:text-faint transition-colors focus:border-[#8b5cff]/60 focus:outline-none"
        {...rest}
      />
      {hint ? <span className="mt-1.5 block text-[11.5px] leading-snug text-faint">{hint}</span> : null}
    </label>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
  description?: string
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <p className="text-[13.5px] text-ink">{label}</p>
        {description ? <p className="mt-0.5 text-[11.5px] leading-snug text-faint">{description}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition-colors duration-300',
          checked ? 'border-transparent bg-[linear-gradient(90deg,#8b5cff,#38e8ff)]' : 'border-white/15 bg-white/10',
        )}
      >
        <span
          className={cx(
            'absolute top-0.5 size-4.5 rounded-full bg-white transition-all duration-300',
            checked ? 'left-[24px]' : 'left-0.5',
          )}
        />
      </button>
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  width = 'max-w-lg',
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
  width?: string
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[90] flex items-end justify-center p-3 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={onClose} aria-hidden />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={cx('glass-strong relative w-full rounded-[26px] p-6 sm:p-7', width)}
            initial={{ y: 28, scale: 0.97, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 18, scale: 0.98, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-[26px] leading-tight text-ink">{title}</h2>
                {subtitle ? <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-muted">{subtitle}</p> : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid size-9 shrink-0 place-items-center rounded-full border border-white/12 text-muted transition-colors hover:bg-white/10 hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

export function Gauge({
  value,
  target,
  size = 120,
  label,
}: {
  value: number | null
  target: number
  size?: number
  label?: string
}) {
  const radius = size / 2 - 9
  const circumference = Math.PI * radius * 1.5 // 270° arc
  const pct = value === null ? 0 : Math.max(0, Math.min(100, value))
  const stroke = pct >= target * 100 + 5 ? '#4ade80' : pct >= target * 100 ? '#38e8ff' : '#ff6f59'

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-[135deg]" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={7}
          strokeDasharray={`${circumference} ${circumference * 2}`}
          strokeLinecap="round"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth={7}
          strokeDasharray={`${(circumference * pct) / 100} ${circumference * 2}`}
          strokeLinecap="round"
          style={{ transition: 'stroke-dasharray 700ms cubic-bezier(0.22,1,0.36,1), stroke 400ms' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="private font-mono text-[19px] font-medium text-ink">{value === null ? '—' : `${pct.toFixed(1)}%`}</span>
        {label ? <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-faint">{label}</span> : null}
      </div>
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-white/12 px-6 py-12 text-center">
      <div className="mb-4 grid size-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-[#c9b8ff]">
        {icon}
      </div>
      <p className="text-[15px] text-ink">{title}</p>
      <p className="mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-muted">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-lg bg-white/[0.06]', className)} />
}
