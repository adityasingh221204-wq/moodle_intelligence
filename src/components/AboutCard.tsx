/* Made By Aditya Singh */
/*
  About card: brand, version, build, the path (changelog) and credits.
  Used in the landing page, desktop You and phone You.
  Made By Aditya Singh
*/
import { APP_APK_PATH, APP_AUTHOR, APP_CREDIT, APP_NAME, APP_NAME_UPPER, APP_REPO_URL } from '../lib/brand'
import { APP_VERSION, APP_VERSION_CODE, APP_VERSION_LABEL, CHANGELOG, V2_INGREDIENTS, WHATS_NEW } from '../lib/version'
import { buildDateLabel, buildIdOf, useVersionPayload } from '../lib/useVersionPayload'
import { CheckMark } from './zine'
import { cx } from '../lib/cx'

export function AboutCard({ onPaper = false, className = '' }: { onPaper?: boolean; className?: string }) {
  const payload = useVersionPayload()
  const build = buildIdOf(payload)
  const environment = payload?.environment ?? 'production'
  const dateLabel = buildDateLabel(payload)
  const ingredients = V2_INGREDIENTS.slice(0, 3)

  return (
    <section
      className={cx(
        'relative overflow-hidden bg-[#0a0a0a] text-[#f2efe8]',
        onPaper ? 'border-2 border-[#0a0a0a] shadow-[5px_5px_0_#e03131]' : 'border border-[#f2efe8]/25 shadow-[6px_6px_0_#e03131]',
        className,
      )}
      aria-label={`About ${APP_NAME}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#f2efe8]/20 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <img src="/icon.svg" alt="" className="size-12 shrink-0 border border-[#f2efe8]/30" />
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e03131]">ABOUT / VERSION</p>
            <p className="mt-2 font-display text-[34px] leading-none">{APP_NAME_UPPER} <span className="text-[#e03131]">{APP_VERSION_LABEL}</span></p>
            <p className="mt-2 max-w-md text-[12px] leading-relaxed text-[#9b968b]">
              Your Moodle semester as a black, bone and red ink zine. Same data, same logic, new print. Formerly SIT Intelligence.
            </p>
          </div>
        </div>
        <span className="red-block sticker !rotate-[2deg] !border-[#e03131] !px-2.5 !py-1 !text-[10px] !font-bold">{APP_VERSION_LABEL}</span>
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
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e03131]">WHAT'S NEW IN {APP_VERSION_LABEL}</p>
        <ul className="mt-3 space-y-2">
          {WHATS_NEW.map((line, index) => (
            <li key={index} className="flex gap-2 text-[12px] leading-relaxed text-[#d6d2c8]">
              <span className="mt-0.5 font-mono text-[10px] font-bold text-[#e03131]">{String(index + 1).padStart(2, '0')}</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>

        <p className="mt-5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e03131]">THE PATH / CHANGELOG</p>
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

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9px] uppercase tracking-[0.16em] text-[#9b968b]">
          <span className="opacity-70">{APP_CREDIT}</span>
          <span>·</span>
          <span>Android build {APP_VERSION} · versionCode {APP_VERSION_CODE}</span>
          <span>·</span>
          <a href={APP_REPO_URL} target="_blank" rel="noreferrer" className="ink-underline text-[#f2efe8]">
            Project on GitHub
          </a>
          <span>·</span>
          <a href={APP_APK_PATH} download className="ink-underline text-[#f2efe8]">
            Download APK
          </a>
        </div>
        <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.16em] text-[#6f6a60]">
          {APP_NAME} · by {APP_AUTHOR} · MIT licence · not affiliated with SIT Pune
        </p>
      </div>
    </section>
  )
}
