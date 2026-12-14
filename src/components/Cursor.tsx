import { useEffect, useRef, useState } from 'react'

/*
  A magnetic cursor: a small dot follows the pointer, a ring trails it with
  spring easing, and the ring becomes a labelled badge over anything marked
  with data-cursor="Label".
*/
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const [label, setLabel] = useState<string | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!fine || reduce) return
    document.body.dataset.customCursor = 'on'

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const eased = { ...target }
    let frame = 0

    const onMove = (event: PointerEvent) => {
      target.x = event.clientX
      target.y = event.clientY
      setVisible(true)
      const el = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-cursor]')
      setLabel(el?.dataset.cursor ?? null)
      if (dot.current) dot.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0) translate(-50%, -50%)`
    }

    const onLeave = () => setVisible(false)

    const tick = () => {
      eased.x += (target.x - eased.x) * 0.16
      eased.y += (target.y - eased.y) * 0.16
      if (ring.current) {
        ring.current.style.transform = `translate3d(${eased.x}px, ${eased.y}px, 0) translate(-50%, -50%)`
      }
      frame = requestAnimationFrame(tick)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    frame = requestAnimationFrame(tick)

    return () => {
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      cancelAnimationFrame(frame)
      delete document.body.dataset.customCursor
    }
  }, [])

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[100] hidden md:block" style={{ mixBlendMode: 'difference' }}>
      <div
        ref={dot}
        className="absolute size-1.5 rounded-full bg-white transition-opacity duration-200"
        style={{ opacity: visible && !label ? 1 : 0 }}
      />
      <div
        ref={ring}
        className="absolute grid place-items-center rounded-full border border-white/60 transition-[width,height,background-color] duration-300"
        style={{
          width: label ? 'auto' : 30,
          height: label ? 'auto' : 30,
          padding: label ? '10px 16px' : 0,
          opacity: visible ? 1 : 0,
          backgroundColor: label ? 'rgba(255,255,255,0.92)' : 'transparent',
        }}
      >
        {label ? (
          <span className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.16em] text-black">{label}</span>
        ) : null}
      </div>
    </div>
  )
}
