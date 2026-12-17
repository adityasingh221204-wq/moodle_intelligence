/* Made By Aditya Singh */
import { useEffect, useRef } from 'react'
import { ArrowRight, ArrowUpRight, Download } from 'lucide-react'

import { AccessBar, MobileDock, type AccessKey } from '../components/AccessBar'
import { AboutCard } from '../components/AboutCard'
import {
  CheckMark,
  DoodleArrow,
  DoodleBlob,
  DoodleRocket,
  DoodleStar,
  ParticleField,
  Reveal,
  RouteLine,
  ScrambleLabel,
  SectionRail,
  SplitHeading,
  Ticker,
  TornDivider,
  TiltCard,
  useReducedMotion,
} from '../components/zine'
import { APP_VERSION, CHANGELOG, V2_INGREDIENTS, APP_VERSION_LABEL } from '../lib/version'
import { APP_APK_PATH, APP_CREDIT, APP_REPO_URL } from '../lib/brand'
import { cx } from '../lib/cx'

const TICKER = [
  'REAL EXCEL UPLOAD',
  'BATCH LABS',
  'SHEET PICKER',
  'LIVE ATTENDANCE',
  'DEADLINES',
  'CALENDAR SYNC',
  'REALTIME ALERTS',
  'OFFLINE COPY',
  'PRIVACY BLUR',
]

const SECTIONS = [
  { id: 'hero', index: '00', label: 'Cover' },
  { id: 'v2', index: '02', label: 'What is in v2' },
  { id: 'path', index: '03', label: 'The path' },
  { id: 'open', index: '04', label: 'Open' },
]

/* Desktop access items jump into the app on the matching tab. Old /app and /m links stay the same. */
function desktopTarget(key: AccessKey) {
  switch (key) {
    case 'today':
      return '/app'
    case 'timetable':
      return '/app?tab=tools#timetable'
    case 'calendar':
      return '/app?tab=calendar'
    case 'work':
      return '/app?tab=work'
    case 'more':
      return '/app?tab=tools#about'
  }
}

function phoneTarget(key: AccessKey) {
  switch (key) {
    case 'today':
      return '/m'
    case 'timetable':
      return '/m?tab=timetable'
    case 'calendar':
      return '/m?tab=calendar'
    case 'work':
      return '/m?tab=work'
    case 'more':
      return '/m?tab=more'
  }
}

export function Landing() {
  const reduced = useReducedMotion()
  const hero = useRef<HTMLElement>(null)
  const heroInner = useRef<HTMLDivElement>(null)
  const seam = useRef<HTMLDivElement>(null)
  const blob = useRef<HTMLDivElement>(null)

  /* Pinned hero parallax: content sinks, torn seam drifts, blob counter-moves. */
  useEffect(() => {
    if (reduced) return
    let frame = 0
    const update = () => {
      frame = 0
      const y = window.scrollY
      if (y > window.innerHeight * 1.3) return
      if (heroInner.current) heroInner.current.style.transform = `translate3d(0, ${y * 0.18}px, 0)`
      if (seam.current) seam.current.style.transform = `translate3d(${y * -0.06}px, 0, 0)`
      if (blob.current) blob.current.style.transform = `translate3d(0, ${y * -0.12}px, 0) rotate(${y * 0.01}deg)`
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [reduced])

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#d6d2c8]">
      <AccessBar
        variant="landing"
        onSelect={(key) => {
          window.location.href = desktopTarget(key)
        }}
        onNextClick={() => {
          window.location.href = '/app'
        }}
        brandHref="/"
      />

      <SectionRail sections={SECTIONS} />

      {/* ------------------------------ hero ------------------------------ */}
      <div className="relative h-[118vh] md:h-[124vh]">
        <section
          ref={hero}
          id="hero"
          className="sticky top-0 flex h-[100svh] min-h-[620px] flex-col overflow-hidden bg-[#0a0a0a]"
        >
          <ParticleField className="opacity-90" />

          <div ref={heroInner} className="relative z-10 mx-auto flex w-full max-w-[1320px] flex-1 flex-col px-5 pb-24 pt-8 sm:px-8 md:pt-12">
            <div className="flex items-start justify-between gap-4">
              <div>
                <ScrambleLabel
                  text="SIT ZINE / PUNE"
                  className="font-mono text-[10px] font-bold uppercase tracking-[0.28em] text-[#9b968b]"
                />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="red-block sticker !rotate-[-2deg] !border-[#e03131] !px-2.5 !py-1 !text-[10px] !font-bold">
                    INK EDITION {APP_VERSION_LABEL}
                  </span>
                  <span className="sticker !rotate-[1.5deg] !border-[#f2efe8]/50 text-[#f2efe8]">MOODLE, RE-INKED</span>
                </div>
              </div>
              <DoodleStar className="spin-slow hidden text-[#f2efe8] sm:block" size={40} />
            </div>

            <div className="relative mt-auto pt-10">
              <h1 className="font-display text-[clamp(72px,15.5vw,224px)] leading-[0.8] tracking-[-0.01em] text-[#f2efe8]">
                <SplitHeading as="span" text="SIT" className="block" />
                <SplitHeading as="span" text="ZINE" className="block" />
              </h1>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <span className="red-block inline-flex items-center px-3 py-1.5 font-mono text-[11px] font-bold tracking-[0.16em] sm:text-[13px]">
                  TIMETABLE / ATTENDANCE / CALENDAR
                </span>
                <ScrambleLabel
                  text="02 / TIMETABLE"
                  className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#f2efe8]"
                />
              </div>

              <p className="mt-4 max-w-xl text-[14px] leading-relaxed text-[#d6d2c8] sm:text-[16px]">
                Your SIT Moodle semester — live attendance, deadlines, real timetable and calendar — printed in black,
                bone and one blood-red ink.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href="/app"
                  className="group inline-flex h-12 items-center gap-2 border-2 border-[#e03131] bg-[#e03131] px-5 font-mono text-[12px] font-bold uppercase tracking-[0.16em] text-[#f2efe8] transition-transform hover:-translate-y-1 hover:shadow-[5px_5px_0_#f2efe8]"
                >
                  Open the app <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </a>
                <a
                  href="/m"
                  className="inline-flex h-12 items-center gap-2 border-2 border-[#f2efe8] px-5 font-mono text-[12px] font-bold uppercase tracking-[0.16em] text-[#f2efe8] transition-colors hover:bg-[#f2efe8] hover:text-[#0a0a0a]"
                >
                  Phone app
                </a>
                <a
                  href={APP_APK_PATH}
                  download
                  className="ink-underline inline-flex items-center gap-1.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#d6d2c8]"
                >
                  <Download className="size-3.5" /> Android APK · {APP_VERSION_LABEL}
                </a>
              </div>
            </div>
          </div>

          {/* doodles + black blob, hand-drawn white ink */}
          <div ref={blob} className="pointer-events-none absolute right-[-40px] top-[8%] z-0 hidden w-[300px] opacity-95 lg:block xl:w-[380px]">
            <DoodleBlob className="w-full" />
            <DoodleStar className="absolute left-[22%] top-[20%] text-[#f2efe8]" size={26} />
            <DoodleStar className="absolute right-[20%] top-[38%] text-[#f2efe8]" size={18} />
          </div>
          <DoodleStar className="doodle absolute right-[8%] top-[14%] z-10 hidden text-[#f2efe8] md:block" size={34} />
          <DoodleArrow className="doodle absolute right-[36%] top-[16%] z-10 hidden text-[#f2efe8] md:block" width={130} />
          <DoodleArrow className="doodle absolute bottom-[26%] right-[10%] z-10 hidden text-[#f2efe8] lg:block" width={150} flip />
          <DoodleRocket className="doodle wobble absolute bottom-[20%] right-[22%] z-10 hidden text-[#f2efe8] md:block" size={124} />
          <DoodleStar className="doodle absolute bottom-[24%] left-[46%] z-10 hidden text-[#f2efe8] sm:block" size={22} />

          {/* torn seam to the bone section, drifts with scroll */}
          <div ref={seam} className="absolute inset-x-[-6%] bottom-[-2px] z-20 w-[112%]">
            <TornDivider fill="#f2efe8" seed={7} />
          </div>
        </section>
      </div>

      <Ticker items={TICKER} className="relative z-20" />

      {/* --------------------------- what is in v2 --------------------------- */}
      <section id="v2" className="paper relative overflow-hidden px-5 pb-24 pt-14 sm:px-8 sm:pt-20">
        <div className="pointer-events-none absolute right-0 top-8 h-40 w-40 halftone-ink opacity-25" aria-hidden />
        <div className="mx-auto max-w-[1200px]">
          <Reveal className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <ScrambleLabel
                text="01 / WHAT IS IN V2"
                className="font-mono text-[11px] font-bold uppercase tracking-[0.24em] text-[#e03131]"
              />
              <SplitHeading
                as="h2"
                text="WHAT IS IN V2"
                className="mt-3 font-display text-[clamp(48px,9vw,120px)] leading-[0.85] text-[#0a0a0a]"
              />
            </div>
            <p className="max-w-xs border-l-2 border-[#0a0a0a] pl-3 text-[13px] leading-relaxed text-[#56524a]">
              A zine index of what really exists in this build. Nothing listed here is a promise — every line is a
              button or screen you can open today.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-10 lg:grid-cols-[1.15fr_0.85fr]">
            <ol className="border-t-2 border-[#0a0a0a]">
              {V2_INGREDIENTS.map((item, i) => (
                <Reveal
                  as="li"
                  key={item.index}
                  variant="left"
                  delay={i * 45}
                  className="group border-b-2 border-[#0a0a0a]"
                >
                  <div className="flex items-start gap-4 py-4 transition-transform duration-300 group-hover:translate-x-2 sm:gap-6">
                    <span className="w-9 shrink-0 font-mono text-[12px] font-bold tracking-[0.12em] text-[#e03131]">
                      {item.index}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-[clamp(24px,3vw,38px)] leading-none text-[#0a0a0a]">
                        <span className="ink-underline">{item.title}</span>
                      </h3>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-[#56524a]">{item.line}</p>
                    </div>
                    <CheckMark className="mt-1 size-7 shrink-0 text-[#e03131] transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />
                  </div>
                </Reveal>
              ))}
            </ol>

            {/* halftone sticker collage, see the mockup */}
            <div className="relative min-h-[340px]">
              <div className="halftone-ink pointer-events-none absolute inset-x-6 bottom-2 top-10 opacity-30" aria-hidden />
              <TiltCard className="absolute left-0 top-2 w-[62%] -rotate-[5deg] border-2 border-[#0a0a0a] bg-[#f2efe8] p-3 image-halftone sm:w-[56%]">
                <div className="flex items-end justify-between bg-[#0a0a0a] px-3 pb-2 pt-10 text-[#f2efe8]">
                  <span className="font-display text-[34px] leading-none sm:text-[46px]">TODAY</span>
                  <span className="font-mono text-[9px] tracking-[0.2em] text-[#e03131]">01</span>
                </div>
                <p className="mt-2 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#56524a]">
                  next class · running now · rest of day
                </p>
              </TiltCard>
              <TiltCard className="absolute left-[26%] top-[42%] w-[66%] rotate-[3deg] border-2 border-[#0a0a0a] bg-[#f2efe8] p-3 image-halftone sm:left-[18%] sm:w-[64%]">
                <div className="flex items-end justify-between bg-[#0a0a0a] px-3 pb-2 pt-10 text-[#f2efe8]">
                  <span className="font-display text-[30px] leading-none sm:text-[42px]">TIMETABLE</span>
                  <span className="font-mono text-[9px] tracking-[0.2em] text-[#e03131]">02</span>
                </div>
                <p className="mt-2 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#56524a]">
                  real excel · batch labs · sheet picker
                </p>
              </TiltCard>
              <TiltCard className="absolute right-0 top-[4%] w-[44%] rotate-[7deg] border-2 border-[#0a0a0a] bg-[#e03131] p-3 image-halftone sm:w-[40%]">
                <span className="block bg-[#0a0a0a] px-2.5 pb-2 pt-8 font-display text-[24px] leading-none text-[#f2efe8] sm:text-[34px]">
                  DEADLINES
                </span>
                <p className="mt-2 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#f2efe8]">
                  what is due, what is next
                </p>
              </TiltCard>
            </div>
          </div>
        </div>
      </section>

      <TornDivider fill="#0a0a0a" seed={19} className="bg-[#f2efe8]" />

      {/* ------------------------------ the path ------------------------------ */}
      <section id="path" className="relative overflow-hidden bg-[#0a0a0a] px-5 py-20 sm:px-8 sm:py-28">
        <div className="pointer-events-none absolute left-[-60px] top-10 h-56 w-56 halftone opacity-15" aria-hidden />
        <div className="mx-auto max-w-[1200px]">
          <Reveal>
            <ScrambleLabel
              text="03 / THE PATH"
              className="font-mono text-[11px] font-bold uppercase tracking-[0.24em] text-[#e03131]"
            />
            <SplitHeading
              as="h2"
              text="THE PATH"
              className="mt-3 font-display text-[clamp(52px,10vw,140px)] leading-[0.85] text-[#f2efe8]"
            />
            <p className="mt-4 max-w-lg text-[14px] leading-relaxed text-[#9b968b]">
              {CHANGELOG.length} stops from the first quiet page to the ink zine. One line each.
            </p>
          </Reveal>

          <div className="relative mt-16">
            <RouteLine className="text-[#f2efe8]/50" />
            <ol className="relative grid gap-10 sm:grid-cols-2 md:grid-cols-5 md:gap-5">
              {CHANGELOG.map((item, i) => (
                <Reveal as="li" key={item.version} variant="up" delay={i * 90} className="relative">
                  <span
                    className={cx(
                      'relative z-10 flex size-5 rotate-45 items-center justify-center border-2',
                      i === CHANGELOG.length - 1 ? 'border-[#e03131] bg-[#e03131]' : 'border-[#f2efe8] bg-[#0a0a0a]',
                    )}
                    aria-hidden
                  />
                  <div className="mt-5">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#e03131]">
                      {item.label} / STOP {String(i + 1).padStart(2, '0')}
                    </p>
                    <h3 className="mt-2 font-display text-[clamp(30px,3.6vw,46px)] leading-none text-[#f2efe8]">
                      <span className="ink-underline">{item.title}</span>
                    </h3>
                    <p className="mt-3 max-w-[260px] text-[13.5px] leading-relaxed text-[#d6d2c8]">{item.line}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>

          <Reveal className="mt-16 max-w-[820px]" variant="sketch">
            <AboutCard />
          </Reveal>
        </div>
      </section>

      <TornDivider fill="#f2efe8" seed={31} className="bg-[#0a0a0a]" />

      {/* ------------------------------ open / footer ------------------------------ */}
      <section id="open" className="paper relative overflow-hidden px-5 pb-36 pt-16 sm:px-8 md:pb-24">
        <div className="mx-auto grid max-w-[1200px] items-end gap-10 md:grid-cols-[1.2fr_0.8fr]">
          <Reveal>
            <ScrambleLabel
              text="04 / OPEN THE APP"
              className="font-mono text-[11px] font-bold uppercase tracking-[0.24em] text-[#e03131]"
            />
            <SplitHeading
              as="h2"
              text="YOUR SEMESTER, IN INK."
              className="mt-3 font-display text-[clamp(52px,9.5vw,136px)] leading-[0.84] text-[#0a0a0a]"
            />
            <p className="mt-5 max-w-xl text-[14px] leading-relaxed text-[#56524a]">
              Sign in with your SIT Moodle account once. The app reads your attendance, deadlines, notices and files,
              keeps the timetable on your device, and never changes anything on the portal.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="/app"
                className="group inline-flex h-13 items-center gap-2 border-2 border-[#0a0a0a] bg-[#e03131] px-6 font-mono text-[13px] font-bold uppercase tracking-[0.16em] text-[#f2efe8] shadow-[5px_5px_0_#0a0a0a] transition-transform hover:-translate-y-1 hover:shadow-[8px_8px_0_#0a0a0a]"
              >
                Open the app <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </a>
              <a
                href="/m"
                className="inline-flex h-13 items-center gap-2 border-2 border-[#0a0a0a] bg-[#f2efe8] px-6 font-mono text-[13px] font-bold uppercase tracking-[0.16em] text-[#0a0a0a] transition-colors hover:bg-[#0a0a0a] hover:text-[#f2efe8]"
              >
                Phone app
              </a>
              <a
                href={APP_APK_PATH}
                download
                className="ink-underline inline-flex items-center gap-1.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a0a0a]"
              >
                <Download className="size-3.5" /> Download Android APK · {APP_VERSION}
              </a>
            </div>
          </Reveal>

          <Reveal variant="right" delay={120} className="relative">
            <div className="halftone-ink absolute -inset-4 opacity-25" aria-hidden />
            <div className="relative border-2 border-[#0a0a0a] bg-[#f2efe8] p-5 shadow-[8px_8px_0_#0a0a0a]">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e03131]">STICKER SHEET</p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                {['REAL EXCEL', 'BATCH LABS', 'SHEET PICKER', 'NO ADS', 'SIT PUNE', 'MADE BY A STUDENT', 'ONE RED INK'].map((tag, i) => (
                  <span
                    key={tag}
                    className={cx(
                      'sticker !border-[#0a0a0a] !px-2.5 !py-1 !text-[10px] !font-bold',
                      i % 3 === 0 ? '!bg-[#e03131] !text-[#f2efe8] !border-[#e03131]' : i % 3 === 1 ? '!bg-[#0a0a0a] !text-[#f2efe8]' : 'text-[#0a0a0a]',
                    )}
                    style={{ transform: `rotate(${((i * 7) % 9) - 4}deg)` }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <div className="mt-6 flex items-end justify-between gap-3 border-t-2 border-[#0a0a0a] pt-4">
                <div>
                  <div className="flex items-center gap-2.5"><img src="/icon.svg" alt="" className="size-9 shrink-0 border border-[#0a0a0a]" /><p className="font-display text-[30px] leading-none text-[#0a0a0a]">SIT ZINE</p></div>
                  <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#56524a]">
                    SIT Pune · {APP_VERSION} · independent student project
                  </p>
                </div>
                <DoodleStar className="wobble size-8 shrink-0 text-[#0a0a0a]" />
              </div>
            </div>
          </Reveal>
        </div>

        <footer className="mx-auto mt-16 flex max-w-[1200px] flex-wrap items-center justify-between gap-3 border-t-2 border-[#0a0a0a] pt-5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#56524a]">
          <span>© 2026 SIT ZINE · NOT AFFILIATED WITH SIT PUNE</span>
          <span className="opacity-50 normal-case tracking-normal">{APP_CREDIT}</span>
          <span className="flex flex-wrap gap-4">
            <a href="/app" className="ink-underline text-[#0a0a0a]">Open app</a>
            <a href="/m" className="ink-underline text-[#0a0a0a]">Phone app</a>
            <a href={APP_APK_PATH} download className="ink-underline text-[#0a0a0a]">
              APK <ArrowUpRight className="inline size-3" />
            </a>
            <a href={APP_REPO_URL} target="_blank" rel="noreferrer" className="ink-underline text-[#0a0a0a]">
              GitHub <ArrowUpRight className="inline size-3" />
            </a>
          </span>
        </footer>
      </section>

      {/* phone access: floating bottom dock */}
      <MobileDock
        active={null}
        onSelect={(key) => {
          window.location.href = phoneTarget(key)
        }}
      />
    </div>
  )
}
