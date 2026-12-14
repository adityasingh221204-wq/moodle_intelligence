import { AnimatePresence, motion } from 'motion/react'
import Lenis from 'lenis'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  Download,
  Fingerprint,
  Gauge as GaugeIcon,
  GraduationCap,
  LineChart,
  Lock,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Timer,
  WifiOff,
} from 'lucide-react'

import { api } from '../lib/api'
import { AndroidModal } from '../components/AndroidModal'
import { AuthModal } from '../components/AuthModal'
import { Button, Eyebrow, GlassCard, Pill } from '../components/ui'
import { navigate } from '../lib/router'

const Hero3D = lazy(() => import('../sections/Hero3D'))

const capabilities = [
  'Official vs self-calculated attendance',
  'Safe-bunk and recovery maths',
  '48-hour urgency radar',
  'Announcement diff tracking',
  'New-file detection',
  'Offline vault',
  'Calendar export',
  'Privacy blur',
]

const bento = [
  {
    icon: GaugeIcon,
    title: 'Two percentages, side by side',
    body: 'The number Moodle prints and the number the sessions prove. When the portal is stale, you see the gap instead of a comforting lie.',
    span: 'md:col-span-3',
    accent: 'from-[#8b5cff]/25',
  },
  {
    icon: Timer,
    title: 'Bunk maths that never rounds your way',
    body: 'Safe misses and mandatory classes are floored and ceilinged against your own threshold — 75% by default, 80% if you set it.',
    span: 'md:col-span-3',
    accent: 'from-[#38e8ff]/20',
  },
  {
    icon: Radio,
    title: 'Diff engine, not a refresh button',
    body: 'Each poll compares the portal with your last snapshot: new notices, new slides, new grades, changed session marks.',
    span: 'md:col-span-2',
    accent: 'from-[#ff6f59]/20',
  },
  {
    icon: Bell,
    title: '48 → 24 → 6 → 1',
    body: 'Unsubmitted work escalates on a fixed ladder until Moodle shows a submission. Quiet hours stay quiet.',
    span: 'md:col-span-2',
    accent: 'from-[#ffbc5c]/20',
  },
  {
    icon: CalendarClock,
    title: 'Calendar that updates itself',
    body: 'Deadlines land as events, colour-coded by urgency, and the .ics feed is one click away.',
    span: 'md:col-span-2',
    accent: 'from-[#b8ff6a]/15',
  },
]

function useLenis() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.95, smoothWheel: true })
    let frame = 0
    const raf = (time: number) => {
      lenis.raf(time)
      frame = requestAnimationFrame(raf)
    }
    frame = requestAnimationFrame(raf)
    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
    }
  }, [])
}

const reveal = {
  initial: { opacity: 0, y: 26 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-80px' },
  transition: { duration: 0.75, ease: [0.22, 1, 0.36, 1] as const },
}

export function Landing() {
  const [authOpen, setAuthOpen] = useState(false)
  const [androidOpen, setAndroidOpen] = useState(false)
  const [bridge, setBridge] = useState<'checking' | 'online' | 'offline'>('checking')
  const [signedIn, setSignedIn] = useState(false)
  const heroRef = useRef<HTMLDivElement>(null)
  useLenis()

  useEffect(() => {
    let active = true
    api
      .session()
      .then((session) => {
        if (!active) return
        setBridge('online')
        setSignedIn(session.authenticated)
      })
      .catch(() => active && setBridge('offline'))
    return () => {
      active = false
    }
  }, [])

  function launch() {
    if (signedIn) navigate('/app')
    else setAuthOpen(true)
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-void">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.06] bg-void/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
          <a href="/" className="flex items-center gap-2.5" data-cursor="Home">
            <span className="grid size-8 place-items-center rounded-lg bg-[linear-gradient(135deg,#8b5cff,#38e8ff_60%,#ff6f59)] text-[11px] font-bold text-black">
              SIT
            </span>
            <span className="text-[13.5px] font-medium tracking-tight text-ink">
              Intelligence<span className="text-muted"> / Moodle</span>
            </span>
          </a>
          <nav className="hidden items-center gap-7 text-[12.5px] text-muted md:flex">
            <a href="#intelligence" className="transition-colors hover:text-ink" data-cursor="Explore">
              Intelligence
            </a>
            <a href="#maths" className="transition-colors hover:text-ink" data-cursor="See maths">
              The maths
            </a>
            <a href="#radar" className="transition-colors hover:text-ink" data-cursor="Radar">
              Radar
            </a>
            <a href="#security" className="transition-colors hover:text-ink" data-cursor="Privacy">
              Privacy
            </a>
          </nav>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setAndroidOpen(true)}
              className="hidden h-9 items-center gap-1.5 rounded-full border border-white/15 px-3.5 text-[12px] text-body transition-colors hover:border-white/30 hover:text-ink sm:inline-flex"
            >
              <Download className="size-3.5" /> Android
            </button>
            <Button size="sm" onClick={launch} data-cursor={signedIn ? 'Open dashboard' : 'Sign in'}>
              {signedIn ? 'Open portal' : 'Launch portal'} <ArrowUpRight className="size-3.5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section ref={heroRef} className="relative flex min-h-[100svh] items-start overflow-hidden pt-16 lg:items-center">
        <div className="mesh-backdrop" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_-20%,transparent_20%,#06060a_78%)]" />
        <div className="absolute inset-y-0 right-0 hidden w-[58%] lg:block">
          <Suspense fallback={<div className="size-full bg-[radial-gradient(circle_at_60%_40%,rgba(139,92,255,0.35),transparent_60%)]" />}>
            <Hero3D />
          </Suspense>
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,#06060a_0%,transparent_38%,transparent_82%,#06060a_100%)]" />
        </div>

        <div className="relative mx-auto w-full max-w-7xl px-5 pb-14 pt-8 sm:px-8 lg:pb-16 lg:pt-10">
          <div className="max-w-2xl">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
              <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5">
                <span className="relative flex size-1.5">
                  <span
                    className={`absolute inline-flex size-full rounded-full ${
                      bridge === 'online' ? 'bg-[#4ade80]' : bridge === 'offline' ? 'bg-[#ff6f59]' : 'bg-[#ffbc5c]'
                    } animate-ping-slow`}
                  />
                  <span
                    className={`relative inline-flex size-1.5 rounded-full ${
                      bridge === 'online' ? 'bg-[#4ade80]' : bridge === 'offline' ? 'bg-[#ff6f59]' : 'bg-[#ffbc5c]'
                    }`}
                  />
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                  {bridge === 'checking'
                    ? 'Checking Moodle bridge'
                    : bridge === 'online'
                      ? 'Moodle bridge online'
                      : 'Bridge unreachable'}
                </span>
              </div>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="text-[clamp(2.7rem,7vw,4.6rem)] font-medium leading-[0.98] tracking-[-0.035em] text-ink"
            >
              Know exactly
              <br />
              where your
              <br />
              <span className="iridescent-text font-display italic">attendance</span> stands.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.9, delay: 0.3 }}
              className="mt-7 max-w-md text-[14.5px] leading-relaxed text-body"
            >
              A private command deck for SIT Pune's Moodle. It reads your real portal session, computes the
              attendance the portal hides, and warns you before a deadline becomes a problem.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="mt-9 flex flex-wrap items-center gap-3"
            >
              <Button size="lg" onClick={launch} data-cursor={signedIn ? 'Open dashboard' : 'Connect Moodle'}>
                Launch web portal <ArrowRight className="size-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={() => setAndroidOpen(true)} data-cursor="Get the app">
                <Download className="size-4" /> Download for Android
              </Button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.9, delay: 0.6 }}
              className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint"
            >
              <span className="flex items-center gap-2">
                <ShieldCheck className="size-3.5 text-[#4ade80]" /> AES-256-GCM sealed
              </span>
              <span className="flex items-center gap-2">
                <RefreshCw className="size-3.5 text-[#38e8ff]" /> Live scrape, zero samples
              </span>
              <span className="flex items-center gap-2">
                <WifiOff className="size-3.5 text-[#ffbc5c]" /> Offline vault
              </span>
            </motion.div>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 hidden border-t border-white/[0.06] lg:block">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-8 py-4 font-mono text-[10px] uppercase tracking-[0.18em] text-faint">
            <span>lms.sitpune.edu.in</span>
            <span>Attendance · Deadlines · Announcements · Files</span>
            <span>Scroll to explore</span>
          </div>
        </div>
      </section>

      {/* Marquee */}
      <div className="relative overflow-hidden border-y border-white/[0.06] bg-white/[0.015] py-4">
        <div className="flex w-max animate-[drift_38s_linear_infinite] gap-10 whitespace-nowrap">
          {[...capabilities, ...capabilities].map((item, index) => (
            <span key={`${item}-${index}`} className="flex items-center gap-3 font-mono text-[10.5px] uppercase tracking-[0.2em] text-faint">
              <Sparkles className="size-3 text-[#8b5cff]" /> {item}
            </span>
          ))}
        </div>
      </div>

      {/* Bento */}
      <section id="intelligence" className="relative mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
        <motion.div {...reveal} className="mb-14 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <Eyebrow>The intelligence layer</Eyebrow>
            <h2 className="mt-4 max-w-xl text-[clamp(2rem,4.4vw,3.1rem)] font-medium leading-[1.04] tracking-[-0.03em]">
              Everything the portal shows you,
              <span className="font-display italic text-muted"> rearranged for decisions.</span>
            </h2>
          </div>
          <p className="max-w-sm text-[13px] leading-relaxed text-muted">
            No sample courses. No invented percentages. Until you connect a real session, every panel stays
            empty and says so.
          </p>
        </motion.div>

        <div className="grid gap-4 md:grid-cols-6">
          {bento.map((card, index) => (
            <motion.div key={card.title} {...reveal} transition={{ ...reveal.transition, delay: index * 0.06 }} className={card.span}>
              <GlassCard className="h-full p-6 sm:p-7">
                <div className={`pointer-events-none absolute -right-16 -top-20 size-52 rounded-full bg-gradient-to-b ${card.accent} to-transparent blur-2xl`} />
                <card.icon className="size-5 text-[#c9b8ff]" />
                <h3 className="mt-5 text-[16px] font-medium tracking-tight text-ink">{card.title}</h3>
                <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{card.body}</p>
              </GlassCard>
            </motion.div>
          ))}

          <motion.div {...reveal} className="md:col-span-3">
            <GlassCard className="flex h-full flex-col justify-between gap-6 p-6 sm:p-7">
              <div>
                <Pill tone="violet">
                  <Fingerprint className="size-3" /> Private by construction
                </Pill>
                <h3 className="mt-5 text-[16px] font-medium tracking-tight text-ink">A one-tap blur for the classroom</h3>
                <p className="mt-2 max-w-sm text-[12.5px] leading-relaxed text-muted">
                  Percentages and grades vanish behind a blur while a friend looks over your shoulder. One tap brings
                  them back.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {['Attendance', 'Grades', 'Radar'].map((label) => (
                  <div key={label} className="rounded-xl border border-white/8 bg-black/30 p-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">{label}</p>
                    <div className="mt-2 h-2 w-3/4 rounded-full bg-white/20 blur-[2px]" />
                  </div>
                ))}
              </div>
            </GlassCard>
          </motion.div>

          <motion.div {...reveal} className="md:col-span-3">
            <GlassCard className="flex h-full flex-col justify-between gap-6 p-6 sm:p-7">
              <div>
                <Pill tone="good">
                  <CheckCircle2 className="size-3" /> Real session, real numbers
                </Pill>
                <h3 className="mt-5 text-[16px] font-medium tracking-tight text-ink">Built on your own cookie, not on a demo account</h3>
                <p className="mt-2 max-w-sm text-[12.5px] leading-relaxed text-muted">
                  Every figure comes from a live request to lms.sitpune.edu.in. If a page cannot be read, you see a
                  warning, not a guess.
                </p>
              </div>
              <div className="space-y-2 font-mono text-[10.5px] text-faint">
                {['/my/', '/mod/attendance/view.php', '/mod/assign/index.php', '/mod/forum/view.php'].map((path) => (
                  <div key={path} className="flex items-center justify-between rounded-lg border border-white/8 bg-black/30 px-3 py-2">
                    <span className="truncate text-body/80">{path}</span>
                    <span className="text-[#4ade80]">live</span>
                  </div>
                ))}
              </div>
            </GlassCard>
          </motion.div>
        </div>
      </section>

      {/* Maths */}
      <section id="maths" className="relative border-y border-white/[0.06] bg-white/[0.012] py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid gap-14 lg:grid-cols-2 lg:items-center">
            <motion.div {...reveal}>
              <Eyebrow>The maths, in the open</Eyebrow>
              <h2 className="mt-4 text-[clamp(2rem,4.4vw,3.1rem)] font-medium leading-[1.04] tracking-[-0.03em]">
                No vibes.
                <span className="font-display italic text-muted"> Just integers you can defend.</span>
              </h2>
              <p className="mt-6 max-w-md text-[13.5px] leading-relaxed text-body">
                The calculator answers two questions every student actually asks. Both are exact, both respect your
                threshold, and both clamp at zero instead of inventing negative classes.
              </p>
              <div className="mt-8 space-y-4">
                {[
                  { icon: LineChart, title: 'Can I miss a class?', body: 'Floored safe misses. It never rounds up in your favour.' },
                  { icon: GraduationCap, title: 'How many must I attend?', body: 'Ceiling of the recovery series, so one short answer cannot sink you.' },
                  { icon: GaugeIcon, title: 'What if I skip N?', body: 'Move the slider and watch the projection cross the line.' },
                ].map((item) => (
                  <div key={item.title} className="flex gap-4">
                    <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04]">
                      <item.icon className="size-4 text-[#c9b8ff]" />
                    </div>
                    <div>
                      <p className="text-[13.5px] text-ink">{item.title}</p>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{item.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div {...reveal} transition={{ ...reveal.transition, delay: 0.1 }}>
              <GlassCard className="p-7 sm:p-9" hover={false}>
                <div className="flex items-center justify-between">
                  <Eyebrow>Threshold engine</Eyebrow>
                  <Pill>Target 75%</Pill>
                </div>
                <div className="mt-7 space-y-6 font-mono text-[12px] leading-relaxed text-body">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#38e8ff]">Safe bunks</p>
                    <p className="mt-2 overflow-x-auto whitespace-nowrap text-ink">
                      floor( (A − t·N) / t )
                    </p>
                  </div>
                  <div className="h-px bg-white/8" />
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#ff6f59]">Mandatory classes</p>
                    <p className="mt-2 overflow-x-auto whitespace-nowrap text-ink">
                      ceil( (t·N − A) / (1 − t) )
                    </p>
                  </div>
                  <div className="h-px bg-white/8" />
                  <p className="text-[11px] leading-relaxed text-muted">
                    A = attended sessions · N = marked sessions · t = your threshold. Late counts as attended.
                    Excused sessions leave the denominator. Unmarked sessions are shown, never counted.
                  </p>
                </div>
              </GlassCard>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Radar */}
      <section id="radar" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
        <motion.div {...reveal} className="mb-14">
          <Eyebrow>The 48-hour radar</Eyebrow>
          <h2 className="mt-4 max-w-2xl text-[clamp(2rem,4.4vw,3.1rem)] font-medium leading-[1.04] tracking-[-0.03em]">
            A deadline should never be
            <span className="font-display italic text-muted"> a surprise.</span>
          </h2>
        </motion.div>
        <div className="grid gap-4 md:grid-cols-4">
          {[
            { hour: '48', label: 'First warning', body: 'The moment work enters the urgent window.', tone: 'from-[#8b5cff]/30' },
            { hour: '24', label: 'Day-before push', body: 'One clear day left. The event is already on your calendar.', tone: 'from-[#38e8ff]/25' },
            { hour: '06', label: 'Same-day ping', body: 'Wake the phone. The focus room is one tap away.', tone: 'from-[#ffbc5c]/25' },
            { hour: '01', label: 'Final call', body: 'High priority until Moodle shows a submission.', tone: 'from-[#ff6f59]/30' },
          ].map((step, index) => (
            <motion.div key={step.hour} {...reveal} transition={{ ...reveal.transition, delay: index * 0.07 }}>
              <GlassCard className="h-full p-6">
                <div className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b ${step.tone} to-transparent`} />
                <p className="relative font-mono text-[34px] font-light tracking-tight text-ink">
                  {step.hour}
                  <span className="ml-1 text-[12px] text-muted">h</span>
                </p>
                <p className="relative mt-3 text-[13px] text-ink">{step.label}</p>
                <p className="relative mt-1.5 text-[11.5px] leading-relaxed text-muted">{step.body}</p>
              </GlassCard>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Security */}
      <section id="security" className="border-t border-white/[0.06] bg-white/[0.012] py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <motion.div {...reveal}>
            <Eyebrow>Credential handling</Eyebrow>
            <h2 className="mt-4 text-[clamp(1.9rem,3.6vw,2.7rem)] font-medium leading-[1.06] tracking-[-0.03em]">
              Your password never becomes
              <span className="font-display italic text-muted"> our data.</span>
            </h2>
            <p className="mt-5 max-w-md text-[13.5px] leading-relaxed text-body">
              The login happens on the server, once. The session is sealed with AES-256-GCM inside an HttpOnly cookie
              on your device. There is no users table with your password in it.
            </p>
          </motion.div>
          <motion.div {...reveal} transition={{ ...reveal.transition, delay: 0.1 }} className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: Lock, title: 'AES-256-GCM', body: 'Authenticated encryption. A tampered cookie fails closed.' },
              { icon: ShieldCheck, title: 'HttpOnly + Secure', body: 'Script on the page cannot read the vault.' },
              { icon: Fingerprint, title: 'No plaintext logs', body: 'Passwords are never written to a log or a store.' },
              { icon: RefreshCw, title: 'Silent refresh', body: 'An expired session is renewed, not exposed.' },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-white/8 bg-black/25 p-5">
                <item.icon className="size-4 text-[#c9b8ff]" />
                <p className="mt-3.5 text-[13px] text-ink">{item.title}</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{item.body}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative overflow-hidden py-28">
        <div className="mesh-backdrop opacity-70" />
        <div className="relative mx-auto max-w-4xl px-5 text-center sm:px-8">
          <motion.h2 {...reveal} className="text-[clamp(2.2rem,5.4vw,3.8rem)] font-medium leading-[1] tracking-[-0.035em]">
            Stop calculating attendance
            <br />
            <span className="iridescent-text font-display italic">in your head.</span>
          </motion.h2>
          <motion.p {...reveal} className="mx-auto mt-6 max-w-lg text-[13.5px] leading-relaxed text-body">
            Connect your Moodle session and the deck fills with your real semester. Nothing is pre-filled, and nothing
            is invented.
          </motion.p>
          <motion.div {...reveal} className="mt-9 flex flex-wrap justify-center gap-3">
            <Button size="lg" onClick={launch} data-cursor={signedIn ? 'Open dashboard' : 'Connect Moodle'}>
              {signedIn ? 'Open the dashboard' : 'Connect my Moodle'} <ArrowRight className="size-4" />
            </Button>
            <Button size="lg" variant="outline" onClick={() => setAndroidOpen(true)}>
              <Download className="size-4" /> Android gateway
            </Button>
          </motion.div>
        </div>
      </section>

      <footer className="border-t border-white/[0.06] py-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-faint">
            SIT Intelligence · independent student tool · not affiliated with the college
          </p>
          <div className="flex gap-5 text-[11.5px] text-muted">
            <a href="#security" className="hover:text-ink">Privacy</a>
            <a href="#maths" className="hover:text-ink">Method</a>
            <button type="button" onClick={() => setAndroidOpen(true)} className="hover:text-ink">Android</button>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSignedIn={() => {
          setSignedIn(true)
          navigate('/app')
        }}
      />
      <AndroidModal open={androidOpen} onClose={() => setAndroidOpen(false)} />
      <AnimatePresence />
    </div>
  )
}
