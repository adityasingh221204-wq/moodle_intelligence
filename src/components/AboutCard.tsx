import { useEffect, useState } from 'react'

import { APP_VERSION, APP_VERSION_CODE, APP_VERSION_LABEL, CHANGELOG, V2_INGREDIENTS, type VersionPayload } from '../lib/version'
import { CheckMark } from './zine'
import { cx } from '../lib/cx'

declare const __BUILD_ID__: string

function ownBuild(): string {
  try {
    return typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev'
  } catch {
    return 'dev'
  }
}

/* Version + build + changelog. Used in "You" on desktop and phone. */
export function AboutCard({ onPaper = false, className = '' }: { onPaper?: boolean; className?: string }) {
  const [payload, setPayload] = useState<VersionPayload | null>(null)

  useEffect(() => {
    let alive = true
    fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((response) => (response.ok ? (response.json() as Promise<VersionPayload | null>) : null))
      .then((data) => {
        if (alive && data && typeof data.build === 'string') setPayload(data)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])

  const build = payload?.build ?? ownBuild()
  const environment = payload?.environment ?? 'production'
  const builtOn = payload?.date ? new Date(payload.date) : null
  const dateLabel = builtOn && !Number.isNaN(builtOn.getTime()) ? builtOn.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
  const ingredients = V2_INGREDIENTS.slice(0, 3)

  return (
    <section
      className={cx(
        'relative overflow-hidden bg-[#0a0a0a] text-[#f2efe8]',
        onPaper ? 'border-2 border-[#0a0a0a] shadow-[5px_5px_0_#e03131]' : 'border border-[#f2efe8]/25 shadow-[6px_6px_0_#e03131]',
        className,
      )}
      aria-label="About SIT Intelligence"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#f2efe8]/20 p-4 sm:p-5">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e03131]">ABOUT / VERSION</p>
          <p className="mt-2 font-display text-[34px] leading-none">SIT INTELLIGENCE <span className="text-[#e03131]">{APP_VERSION_LABEL}</span></p>
          <p className="mt-2 max-w-md text-[12px] leading-relaxed text-[#9b968b]">
            Your Moodle semester as a black, bone and red ink zine. Same data, same logic, new print.
          </p>
        </div>
        <span className="red-block sticker !rotate-[2deg] !border-[#e03131] !px-2.5 !py-1 !text-[10px] !font-bold">v2</span>
      </div>

      <dl className="grid grid-cols-2 gap-px bg-[#f2efe8]/15 sm:grid-cols-4">
        {[
          ['VERSION', APP_VERSION],
          ['BUILD', build],
          ['ENV', environment],
          ['DATE', dateLabel],
        ].map(([label, value]) => (
          <div key={label} className="bg-[#0a0a0a] px-4 py-3">
            <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-[#9b968b]">{label}</dt>
            <dd className="mt-1 truncate font-mono text-[12px] font-bold text-[#f2efe8]" title={String(value)}>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="p-4 sm:p-5">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e03131]">THE PATH / CHANGELOG</p>
        <ol className="relative mt-4 space-y-4">
          {CHANGELOG.slice()
            .reverse()
            .map((item, i) => (
              <li key={item.version} className="relative flex gap-3">
                <span className="mt-1 flex flex-col items-center">
                  <span className={cx('size-2.5 rotate-45 border', i === 0 ? 'border-[#e03131] bg-[#e03131]' : 'border-[#f2efe8] bg-[#0a0a0a]')} />
                </span>
                <div className="min-w-0 flex-1 border-b border-dashed border-[#f2efe8]/15 pb-3">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#e03131]">
                    {item.label} · {item.title}
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#d6d2c8]">{item.line}</p>
                </div>
              </li>
            ))}
        </ol>

        <div className="mt-2 grid gap-1.5 sm:grid-cols-3">
          {ingredients.map((item) => (
            <div key={item.index} className="flex items-start gap-2 border border-[#f2efe8]/15 px-2.5 py-2">
              <CheckMark className="mt-0.5 size-4 shrink-0 text-[#e03131]" />
              <p className="font-mono text-[10px] font-bold uppercase leading-snug tracking-[0.1em]">
                {item.index} / {item.title}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.16em] text-[#9b968b]">
          Android build {APP_VERSION} · versionCode {APP_VERSION_CODE} · made for SIT Pune
        </p>
      </div>
    </section>
  )
}
