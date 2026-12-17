/* Made By Aditya Singh */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'

/* ------------------------------------------------------------------ */
/* Shared interactive pieces for the v2 ink-zine theme.                */
/* Everything here is CSS 3D + canvas only: no three.js, no WebGL.    */
/* prefers-reduced-motion turns off particles, tilt, marquee and      */
/* parallax; simple fades stay.                                       */
/* ------------------------------------------------------------------ */

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(query.matches)
    const onChange = () => setReduced(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  return reduced
}

/* Scroll-linked reveal: fade / slide / sketch-in once the element enters. */
export function Reveal({
  children,
  className = '',
  variant = 'up',
  delay = 0,
  as: Tag = 'div',
}: {
  children: ReactNode
  className?: string
  variant?: 'up' | 'left' | 'right' | 'sketch' | 'wipe'
  delay?: number
  as?: 'div' | 'section' | 'li' | 'article' | 'header' | 'footer'
}) {
  const ref = useRef<HTMLElement | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true)
            observer.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <Tag
      // @ts-expect-error polymorphic ref
      ref={ref}
      data-visible={visible ? 'true' : 'false'}
      data-variant={variant}
      className={`reveal ${className}`}
      style={{ '--reveal-delay': `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  )
}

/* Heading whose letters lift one by one on hover. */
export function SplitHeading({
  text,
  className = '',
  as: Tag = 'h2',
}: {
  text: string
  className?: string
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span'
}) {
  const words = text.split(' ')
  let index = 0
  return (
    <Tag className={`lift-word ${className}`} aria-label={text}>
      {words.map((word, w) => (
        <span key={`${word}-${w}`} className="inline-flex whitespace-nowrap" aria-hidden>
          {[...word].map((letter, l) => (
            <span key={l} className="lift-letter" style={{ '--i': index++ } as CSSProperties}>
              {letter}
            </span>
          ))}
          {w < words.length - 1 ? <span className="inline-block">&nbsp;</span> : null}
        </span>
      ))}
    </Tag>
  )
}

/* Small mono label that scrambles for a moment on hover. */
const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789/#%&*+'
export function ScrambleLabel({ text, className = '', as: Tag = 'span' }: { text: string; className?: string; as?: 'span' | 'p' | 'div' }) {
  const ref = useRef<HTMLElement | null>(null)
  const timer = useRef<number | null>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    return () => {
      if (timer.current) window.clearInterval(timer.current)
    }
  }, [])

  const scramble = () => {
    if (reduced || !ref.current) return
    let frame = 0
    const total = text.length
    if (timer.current) window.clearInterval(timer.current)
    timer.current = window.setInterval(() => {
      frame += 1
      const settled = Math.floor(frame / 2)
      const next = [...text]
        .map((char, i) => {
          if (char === ' ' || i < settled) return char
          return GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
        })
        .join('')
      if (ref.current) ref.current.textContent = next
      if (settled >= total && timer.current) {
        window.clearInterval(timer.current)
        timer.current = null
        if (ref.current) ref.current.textContent = text
      }
    }, 34)
  }

  return (
    <Tag
      // @ts-expect-error polymorphic ref
      ref={ref}
      className={`scramble inline-block ${className}`}
      onMouseEnter={scramble}
      onFocus={scramble}
    >
      {text}
    </Tag>
  )
}

/* CSS 3D tilt + lift with a red shadow. Off on touch and reduced motion. */
export function TiltCard({
  children,
  className = '',
  max = 6,
}: {
  children: ReactNode
  className?: string
  max?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()

  const onMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reduced || event.pointerType === 'touch' || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width - 0.5
    const py = (event.clientY - rect.top) / rect.height - 0.5
    ref.current.style.setProperty('--ry', `${px * max * 2}deg`)
    ref.current.style.setProperty('--rx', `${-py * max * 2}deg`)
    ref.current.style.setProperty('--ty', '-4px')
  }
  const onLeave = () => {
    if (!ref.current) return
    ref.current.style.setProperty('--ry', '0deg')
    ref.current.style.setProperty('--rx', '0deg')
    ref.current.style.setProperty('--ty', '0px')
  }

  return (
    <div ref={ref} className={`tilt-card ${className}`} onPointerMove={onMove} onPointerLeave={onLeave}>
      {children}
    </div>
  )
}

/* Hero particle field: slow bone-white dots with faint constellation lines.
   Light on CPU: capped count, capped DPR, pauses when the tab is hidden and
   when it scrolls off screen. Off for prefers-reduced-motion. */
export function ParticleField({ className = '', density = 1 }: { className?: string; density?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || reduced) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const host = canvas.parentElement ?? canvas
    let width = 0
    let height = 0
    let dpr = 1
    let frame = 0
    let running = true
    let onScreen = true
    let last = performance.now()

    interface Dot {
      x: number
      y: number
      vx: number
      vy: number
      r: number
      a: number
    }
    let dots: Dot[] = []

    const seed = () => {
      const area = width * height
      const count = Math.round(Math.min(78, Math.max(18, (area / 22000) * density)))
      dots = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 5,
        vy: (Math.random() - 0.5) * 5,
        r: 0.6 + Math.random() * 1.5,
        a: 0.25 + Math.random() * 0.55,
      }))
    }

    const resize = () => {
      const rect = host.getBoundingClientRect()
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      dpr = Math.min(window.devicePixelRatio || 1, 1.75)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      seed()
    }

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      ctx.clearRect(0, 0, width, height)

      for (const dot of dots) {
        dot.x += dot.vx * dt
        dot.y += dot.vy * dt
        if (dot.x < -10) dot.x = width + 10
        if (dot.x > width + 10) dot.x = -10
        if (dot.y < -10) dot.y = height + 10
        if (dot.y > height + 10) dot.y = -10
      }

      // Faint constellation lines between close dots.
      ctx.lineWidth = 0.7
      for (let i = 0; i < dots.length; i++) {
        const a = dots[i]
        for (let j = i + 1; j < dots.length; j++) {
          const b = dots[j]
          const dx = a.x - b.x
          const dy = a.y - b.y
          const dist2 = dx * dx + dy * dy
          if (dist2 < 120 * 120) {
            const alpha = (1 - Math.sqrt(dist2) / 120) * 0.16
            ctx.strokeStyle = `rgba(242,239,232,${alpha.toFixed(3)})`
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()
          }
        }
      }

      for (const dot of dots) {
        ctx.fillStyle = `rgba(242,239,232,${dot.a})`
        ctx.beginPath()
        ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2)
        ctx.fill()
      }

      if (running && onScreen && !document.hidden) frame = requestAnimationFrame(draw)
    }

    const start = () => {
      if (frame) cancelAnimationFrame(frame)
      last = performance.now()
      if (running && onScreen && !document.hidden) frame = requestAnimationFrame(draw)
    }

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame)
        frame = 0
      } else start()
    }

    const resizeObserver = new ResizeObserver(() => {
      resize()
    })
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        onScreen = entries[0]?.isIntersecting ?? true
        if (onScreen) start()
        else {
          cancelAnimationFrame(frame)
          frame = 0
        }
      },
      { threshold: 0 },
    )

    resize()
    resizeObserver.observe(host)
    intersectionObserver.observe(canvas)
    document.addEventListener('visibilitychange', onVisibility)
    start()

    return () => {
      running = false
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [reduced, density])

  if (reduced) return null
  return <canvas ref={canvasRef} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />
}

/* Marquee ticker whose speed reacts to how fast the page is scrolling. */
export function Ticker({
  items,
  className = '',
  speed = 46,
  separator = '✦',
}: {
  items: string[]
  className?: string
  speed?: number
  separator?: string
}) {
  const track = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const el = track.current
    if (!el || reduced) return
    let x = 0
    let lastScroll = window.scrollY
    let boost = 0
    let frame = 0
    let last = performance.now()

    const onScroll = () => {
      const now = performance.now()
      const dy = Math.abs(window.scrollY - lastScroll)
      lastScroll = window.scrollY
      const dt = Math.max(16, now - last)
      boost = Math.min(520, boost + (dy / dt) * 90)
    }

    const loop = (now: number) => {
      const dt = Math.min(48, now - last) / 1000
      last = now
      boost *= 0.94
      x -= (speed + boost) * dt
      const half = el.scrollWidth / 2
      if (half > 0 && Math.abs(x) >= half) x += half
      el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`
      frame = requestAnimationFrame(loop)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    frame = requestAnimationFrame(loop)
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [reduced, speed])

  const row = (
    <div className="flex shrink-0 items-center">
      {items.map((item, index) => (
        <span key={`${item}-${index}`} className="flex items-center whitespace-nowrap">
          <span className="px-4">{item}</span>
          <span className="text-[#e03131]" aria-hidden>
            {separator}
          </span>
        </span>
      ))}
    </div>
  )

  return (
    <div className={`overflow-hidden border-y-2 border-[#0a0a0a] bg-[#0a0a0a] py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#f2efe8] ${className}`}>
      <div ref={track} className="ticker">
        {row}
        {row}
      </div>
    </div>
  )
}

/* Jagged torn-paper divider between dark and light sections (SVG shape). */
function tornPoints(seed: number, steps = 46, width = 1440, height = 86): string {
  let state = seed
  const rand = () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
  const points: Array<[number, number]> = [[0, height * 0.55]]
  for (let i = 1; i <= steps; i++) {
    const x = (i / steps) * width
    const base = height * 0.5 + Math.sin(i * 0.55) * 12
    const y = Math.max(6, Math.min(height - 4, base + (rand() - 0.5) * 34 + (i % 3 === 0 ? 9 : -5) * rand()))
    points.push([x, y])
  }
  return points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
}

export function TornDivider({ fill = '#f2efe8', seed = 7, flip = false, className = '' }: { fill?: string; seed?: number; flip?: boolean; className?: string }) {
  const points = useMemo(() => tornPoints(seed), [seed])
  return (
    <div className={`torn-divider ${className}`} aria-hidden style={flip ? { transform: 'scaleY(-1)' } : undefined}>
      <svg viewBox="0 0 1440 86" preserveAspectRatio="none" style={{ height: 46 }}>
        <polygon points={`0,86 ${points} 1440,86`} fill={fill} />
        <polyline points={points} fill="none" stroke="#e03131" strokeWidth="2" strokeDasharray="1 0" opacity="0.55" />
      </svg>
    </div>
  )
}

/* Hand-drawn doodles: white ink on black, see the mockup. */
export function DoodleStar({ className = '', size = 34 }: { className?: string; size?: number }) {
  return (
    <svg className={`doodle ${className}`} width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden>
      <path d="M20 2.5l4.6 11.8 12.6 1-9.6 8.3 2.9 12.4L20 29.4 9.5 36l2.9-12.4L2.8 15.3l12.6-1L20 2.5z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
    </svg>
  )
}

export function DoodleArrow({ className = '', width = 120, flip = false }: { className?: string; width?: number; flip?: boolean }) {
  return (
    <svg className={`doodle ${className}`} width={width} height={width * 0.42} viewBox="0 0 120 50" fill="none" aria-hidden style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M4 42C22 38 46 34 70 22c10-5 20-11 38-14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M94 4l16 4-10 13" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function DoodleRocket({ className = '', size = 110 }: { className?: string; size?: number }) {
  return (
    <svg className={`doodle ${className}`} width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden>
      <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M44 76c4-26 15-46 44-56 3 28-6 46-26 58-6 4-12 5-18 6" />
        <path d="M44 76l-13 13M56 84c6 2 13 0 19-6M40 62c-8 1-15 6-18 14 8 1 14 1 19-2" />
        <circle cx="76" cy="42" r="6.5" />
        <path d="M36 88l-11 15M46 92l-5 15M30 80l-14 7" />
      </g>
    </svg>
  )
}

export function DoodleBlob({ className = '' }: { className?: string }) {
  return (
    <svg className={`doodle ${className}`} viewBox="0 0 300 300" fill="none" aria-hidden>
      <path
        d="M152 14c38-9 83 8 104 42 22 35 28 81 8 118-19 36-55 68-98 79-42 11-91-2-119-35C19 184 8 143 22 104 36 65 72 37 112 24c12-4 27-7 40-10z"
        fill="#050505"
        stroke="#f2efe8"
        strokeWidth="2"
      />
      <g stroke="#f2efe8" strokeWidth="2.2" strokeLinecap="round">
        <path d="M70 96l8 20 21 2-16 14 5 21-18-11-19 11 5-21-16-14 21-2 9-20" />
        <path d="M180 66l4 10 11 1-8 7 2 11-9-6-10 6 2-11-8-7 11-1 5-10" />
        <path d="M214 172l4 10 11 1-8 7 2 11-9-6-10 6 2-11-8-7 11-1 5-10" />
        <path d="M100 196l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1 3-7" />
      </g>
    </svg>
  )
}

/* Hand-drawn tick used in the "What is in v2" index. */
export function CheckMark({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden>
      <path d="M4 15.5c3.4 1 5.4 3.2 7.2 6.2C14.4 14 19 8 25 3.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/* Hand-sketched underline for static text. */
export function SketchUnderline({ className = '' }: { className?: string }) {
  return (
    <svg className={`pointer-events-none absolute -bottom-2 left-0 h-2.5 w-full ${className}`} viewBox="0 0 200 10" preserveAspectRatio="none" fill="none" aria-hidden>
      <path d="M2 6.5c22-3 45-4 67-3 36 1 71 4 108 1 8-.6 15-1.4 21-3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

/* Sketched route line for "the path" timeline. */
export function RouteLine({ className = '' }: { className?: string }) {
  return (
    <svg className={`pointer-events-none absolute inset-x-0 top-[-16px] hidden h-12 w-full md:block ${className}`} viewBox="0 0 1000 64" preserveAspectRatio="none" fill="none" aria-hidden>
      <path d="M40 34C150 6 250 58 372 32S600 8 700 34s170 14 260-6" stroke="currentColor" strokeWidth="2.4" strokeDasharray="9 8" strokeLinecap="round" />
    </svg>
  )
}

/* Section index rail: fills as the page scrolls. Desktop only. */
export function SectionRail({ sections }: { sections: Array<{ id: string; index: string; label: string }> }) {
  const [active, setActive] = useState(0)
  const [fill, setFill] = useState(0)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const doc = document.documentElement
      const max = Math.max(1, doc.scrollHeight - window.innerHeight)
      setFill(Math.min(1, Math.max(0, window.scrollY / max)))
      let current = 0
      sections.forEach((section, i) => {
        const el = document.getElementById(section.id)
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.42) current = i
      })
      setActive(current)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [sections])

  const go = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <nav aria-label="Section index" className="section-rail hidden text-[#f2efe8] xl:flex">
      <div className="relative mb-3 ml-[4px] w-[2px] flex-1 bg-[#f2efe8]/20" aria-hidden>
        <div className="absolute bottom-0 left-0 w-full bg-[#e03131]" style={{ height: `${Math.round(fill * 100)}%` }} />
      </div>
      {sections.map((section, i) => (
        <button
          key={section.id}
          type="button"
          onClick={() => go(section.id)}
          className={`group flex items-center justify-end gap-2 text-right transition-opacity ${i === active ? 'opacity-100' : 'opacity-45 hover:opacity-90'}`}
        >
          <span className={i === active ? 'text-[#e03131]' : ''}>{section.index}</span>
          <span className="hidden lg:inline">{section.label}</span>
          <span className={`rail-dot ${i === active ? 'bg-[#e03131]' : 'bg-transparent'}`} />
        </button>
      ))}
    </nav>
  )
}
