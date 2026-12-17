/* Made By Aditya Singh */
import { useEffect, useRef } from 'react'

/*
  Ink zine cursor (desktop only). A small bone-white dot follows the pointer
  and grows into a ring over links, buttons, cards and headings. The whole
  layer uses mix-blend-mode: difference, so it inverts on dark and light
  surfaces without knowing which theme is below it. Touch devices and
  reduced-motion users keep the normal system pointer.
*/
/* Made By Aditya Singh */
const HOT = 'a, button, [role="button"], input, textarea, select, summary, label, [data-cursor-hot], h1, h2, h3, .glass-hover, .tilt-card'

export function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches && window.matchMedia('(hover: hover)').matches
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!fine || reduce.matches) return
    document.body.dataset.customCursor = 'on'

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const eased = { ...target }
    let hot = false
    let down = false
    let visible = false
    let frame = 0

    const paint = () => {
      if (dot.current) {
        dot.current.style.opacity = visible ? (hot || down ? '0' : '1') : '0'
        dot.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0) translate(-50%, -50%)`
      }
      if (ring.current) {
        ring.current.style.opacity = visible ? '1' : '0'
        ring.current.style.width = ring.current.style.height = `${hot ? 52 : down ? 18 : 28}px`
        ring.current.style.transform = `translate3d(${eased.x}px, ${eased.y}px, 0) translate(-50%, -50%)`
      }
    }

    const onMove = (event: PointerEvent) => {
      target.x = event.clientX
      target.y = event.clientY
      visible = true
      const el = event.target instanceof Element ? event.target.closest(HOT) : null
      hot = Boolean(el)
      paint()
    }
    const onDown = () => {
      down = true
      paint()
    }
    const onUp = () => {
      down = false
      paint()
    }
    const onLeave = () => {
      visible = false
      paint()
    }

    const tick = () => {
      eased.x += (target.x - eased.x) * 0.2
      eased.y += (target.y - eased.y) * 0.2
      paint()
      frame = requestAnimationFrame(tick)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    frame = requestAnimationFrame(tick)

    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      cancelAnimationFrame(frame)
      delete document.body.dataset.customCursor
    }
  }, [])

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[100] hidden md:block" style={{ mixBlendMode: 'difference' }}>
      <div ref={ring} className="cursor-ring absolute left-0 top-0" style={{ opacity: 0 }} />
      <div ref={dot} className="cursor-dot absolute left-0 top-0" style={{ opacity: 0 }} />
    </div>
  )
}
