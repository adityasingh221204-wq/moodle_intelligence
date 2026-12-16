import { ArrowLeft, ArrowUpRight, LayoutGrid, RefreshCw, Smartphone, TriangleAlert } from 'lucide-react'

import { cx } from '../lib/cx'
import { TornDivider } from './zine'
import type { ErrorInfo } from '../lib/errors'

/*
  Themed error screen for every error code. Desktop uses the obsidian glass
  look of the dashboard; the phone layout keeps the paper look.
*/
export function ErrorPage({
  info,
  mobile = false,
  onReload,
}: {
  info: ErrorInfo
  mobile?: boolean
  onReload?: () => void
}) {
  if (mobile) {
    return (
      <div className="min-h-[100svh] bg-[#f2efe8] px-5 pb-10 pt-[calc(18px+env(safe-area-inset-top))] text-[#0a0a0a]">
        <div className="mx-auto flex min-h-[calc(100svh-56px)] w-full max-w-[520px] flex-col">
          <a href="/" className="inline-flex items-center gap-2.5" aria-label="SIT Intelligence home">
            <span className="grid size-9 place-items-center rounded-[12px] bg-[#0a0a0a] text-[10px] font-bold tracking-wide text-[#e03131]">
              SIT
            </span>
            <span className="text-[13px] font-semibold">Intelligence</span>
          </a>

          <div className="flex flex-1 flex-col justify-center py-10">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#0a0a0a] bg-white px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#56524a]">
              <TriangleAlert className="size-3.5 text-[#e03131]" /> Error {info.code}
            </span>
            <p className="mt-5 font-display text-[104px] leading-[0.85] text-[#0a0a0a]">
              {info.code}
            </p>
            <span className="mt-3 block h-[5px] w-16 rounded-full bg-[#e03131]" aria-hidden />
            <h1 className="mt-5 text-[26px] font-semibold leading-tight tracking-[-0.02em] text-[#0a0a0a]">{info.title}</h1>
            <p className="mt-2.5 max-w-[34ch] text-[13.5px] leading-relaxed text-[#56524a]">{info.body}</p>

            <div className="mt-7 grid gap-2.5">
              <a
                href="/"
                className="flex h-13 items-center justify-center gap-2 rounded-[18px] bg-[#0a0a0a] text-[14.5px] font-semibold text-white"
              >
                <ArrowLeft className="size-4" /> Back to home
              </a>
              <a
                href="/m"
                className="flex h-12 items-center justify-center gap-2 rounded-[18px] border border-[#0a0a0a] bg-white text-[13.5px] font-semibold text-[#0a0a0a]"
              >
                <Smartphone className="size-4" /> Open the phone app
              </a>
              {onReload ? (
                <button
                  type="button"
                  onClick={onReload}
                  className="flex h-12 items-center justify-center gap-2 rounded-[18px] border border-[#0a0a0a] bg-white text-[13.5px] font-semibold text-[#0a0a0a]"
                >
                  <RefreshCw className="size-4" /> Reload
                </button>
              ) : null}
            </div>
          </div>

          <p className="text-center font-mono text-[10px] uppercase tracking-[0.14em] leading-relaxed text-[#56524a]">
            SIT Intelligence · independent student tool · not affiliated with SIT Pune
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-void text-ink">
      <div className="pointer-events-none absolute right-0 top-0 h-72 w-72 halftone opacity-20" aria-hidden />
      <div
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none text-center font-display text-[min(46vw,34rem)] leading-none tracking-[-0.02em] text-white/[0.035]"
        aria-hidden
      >
        {info.code}
      </div>

      <header className="relative z-10 mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <a href="/" className="flex items-center gap-2.5" aria-label="SIT Intelligence home">
          <span className="grid size-8 place-items-center rounded-lg bg-[#e03131] text-[11px] font-bold text-black">
            SIT
          </span>
          <span className="text-[13px] font-medium tracking-tight text-ink">
            Intelligence<span className="text-muted"> / Error</span>
          </span>
        </a>
        <span className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
          code {info.code}
        </span>
      </header>

      <main className="relative z-10 mx-auto flex min-h-[calc(100vh-64px)] max-w-3xl items-center px-5 pb-16 sm:px-8">
        <div className="glass w-full border border-white/15 p-7 sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e03131]/30 bg-[#e03131]/[0.08] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#f2efe8]">
            <TriangleAlert className="size-3" /> Error {info.code}
          </span>

          <p className="mt-5 font-display text-[clamp(4.5rem,14vw,9rem)] leading-[0.85] text-[#e03131]">
            {info.code}
          </p>
          <h1 className="mt-4 max-w-xl text-[clamp(1.6rem,3.6vw,2.4rem)] font-medium leading-[1.06] tracking-[-0.03em] text-ink">
            {info.title}
          </h1>
          <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-body">{info.body}</p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="/app"
              className="inline-flex h-11 items-center justify-center gap-2 border-2 border-[#e03131] bg-[#e03131] px-5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#f2efe8] shadow-[4px_4px_0_#f2efe8] transition-all hover:-translate-y-0.5"
            >
              <LayoutGrid className="size-4" /> Open the dashboard
            </a>
            <a
              href="/"
              className="inline-flex h-11 items-center justify-center gap-2 border-2 border-[#f2efe8]/40 px-5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-[#f2efe8] hover:bg-[#f2efe8]/10"
            >
              <ArrowLeft className="size-4" /> Back to home
            </a>
            <a
              href="/m"
              className="inline-flex h-11 items-center justify-center gap-2 px-4 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-body transition-colors hover:text-ink"
            >
              <Smartphone className="size-4" /> Phone app <ArrowUpRight className="size-3" />
            </a>
            {onReload ? (
              <button
                type="button"
                onClick={onReload}
                className="inline-flex h-11 items-center justify-center gap-2 border-2 border-[#f2efe8]/40 px-5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-[#f2efe8] hover:bg-[#f2efe8]/10"
              >
                <RefreshCw className="size-4" /> Reload
              </button>
            ) : null}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/8 pt-5 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
            <span>SIT Intelligence</span>
            <span>·</span>
            <span>Independent student tool</span>
            <span>·</span>
            <span>Not affiliated with SIT Pune</span>
          </div>
        </div>
      </main>

      <TornDivider fill="#f2efe8" seed={13} className="absolute inset-x-0 bottom-0" />
      <span className={cx('sr-only')}>Error page {info.code}</span>
    </div>
  )
}
