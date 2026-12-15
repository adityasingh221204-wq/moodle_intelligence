import { useState } from 'react'
import { ArrowUpRight, CalendarPlus, Check, ChevronDown, Link2, Loader2, RefreshCw, ShieldCheck, Trash2, TriangleAlert } from 'lucide-react'

import type { CalendarFeedResponse } from '../lib/api'
import { cx } from '../lib/cx'

/*
  Connect a Google, Outlook or Apple calendar by its secret iCal address.
  The address goes to our Worker, never to a third-party script, and comes back
  only as a masked label.
*/

export function CalendarSync({
  feed,
  loading,
  saving,
  error,
  mobile = false,
  onSave,
  onRemove,
  onRefresh,
}: {
  feed: CalendarFeedResponse | null
  loading: boolean
  saving: boolean
  error: string | null
  mobile?: boolean
  onSave: (url: string) => Promise<boolean>
  onRemove: () => Promise<void>
  onRefresh: () => void
}) {
  const [value, setValue] = useState('')
  const [showHelp, setShowHelp] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const connected = Boolean(feed?.connected)
  const shown = error || localError

  const theme = mobile
    ? {
        card: 'rounded-[26px] border border-[#E1DBCD] bg-white p-4',
        ink: 'text-[#14130F]',
        soft: 'text-[#6E6A5E]',
        field: 'border-[#E1DBCD] bg-[#FBFAF4] text-[#14130F] placeholder:text-[#A8A392]',
        chip: 'border-[#E1DBCD] bg-[#FBFAF4] text-[#14130F]',
        primary: 'bg-[#14130F] text-white',
        danger: 'text-[#9A2A16]',
        tint: 'bg-[#EFEADC] text-[#14130F]',
        help: 'border-[#EFEADC] bg-[#FBFAF4]',
      }
    : {
        card: 'glass rounded-[22px] border border-white/8 p-6',
        ink: 'text-ink',
        soft: 'text-muted',
        field: 'border-white/12 bg-black/40 text-ink placeholder:text-faint',
        chip: 'border-white/12 bg-white/[0.04] text-body',
        primary: 'bg-[linear-gradient(100deg,#c9b8ff,#8b5cff_40%,#38e8ff)] text-[#08060f]',
        danger: 'text-[#ffb3a8]',
        tint: 'bg-white/[0.06] text-ink',
        help: 'border-white/8 bg-black/25',
      }

  async function save() {
    setLocalError(null)
    if (!value.trim()) {
      setLocalError('Paste the secret iCal address first.')
      return
    }
    const ok = await onSave(value.trim())
    if (ok) setValue('')
  }

  return (
    <div className={theme.card}>
      {mobile ? (
        <div className="flex items-center gap-3">
          <span className={cx('grid size-9 shrink-0 place-items-center rounded-[12px]', theme.tint)}>
            <CalendarPlus className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className={cx('text-[13.5px] font-semibold', theme.ink)}>Google Calendar</p>
            <p className={cx('mt-0.5 text-[11px] leading-snug', theme.soft)}>
              {connected
                ? `${feed?.events.length ?? 0} event${feed?.events.length === 1 ? '' : 's'} from ${feed?.masked ?? 'your calendar'}`
                : 'Read-only. Google, Outlook or Apple links work.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className={cx('font-mono text-[10.5px] uppercase tracking-[0.26em]', theme.soft)}>Calendar</p>
            <h3 className={cx('mt-2 text-[16px]', theme.ink)}>Connect Google Calendar</h3>
            <p className={cx('mt-1.5 max-w-md text-[12px] leading-relaxed', theme.soft)}>
              Read-only. The secret iCal address works for Google, Outlook and Apple calendars. No Google sign-in, no
              API key, no cloud project.
            </p>
          </div>
          {connected ? (
            <span className={cx('rounded-full border px-2.5 py-1 text-[10.5px] font-medium', theme.chip)}>
              {feed?.events.length ?? 0} events
            </span>
          ) : null}
        </div>
      )}

      {connected ? (
        <div className="mt-3.5">
          <div className={cx('flex items-center gap-2.5 rounded-[16px] border px-3.5 py-3', theme.help)}>
            <Link2 className={cx('size-4 shrink-0', theme.soft)} />
            <div className="min-w-0 flex-1">
              <p className={cx('truncate text-[12px] font-semibold', theme.ink)}>{feed?.masked ?? 'Saved calendar'}</p>
              <p className={cx('mt-0.5 text-[10.5px]', theme.soft)}>
                <Check className="mr-1 inline size-3" />
                {feed?.fetchedAt ? `Read ${new Date(feed.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Saved'}
                {' · link hidden'}
              </p>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh calendar"
              className={cx('grid size-8 shrink-0 place-items-center rounded-full border', theme.chip)}
            >
              <RefreshCw className={cx('size-3.5', loading && 'animate-spin')} />
            </button>
            <button
              type="button"
              onClick={() => void onRemove()}
              aria-label="Remove calendar link"
              className={cx(
                'inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold',
                theme.chip,
                mobile ? 'text-[#9A2A16]' : 'text-[#ffb3a8]',
              )}
            >
              <Trash2 className="size-3" /> Remove
            </button>
          </div>

          {shown ? (
            <p className={cx('mt-2 flex items-start gap-2 text-[11.5px] leading-relaxed', theme.danger)}>
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              {shown}
            </p>
          ) : (
            <p className={cx('mt-2 text-[10.5px] leading-relaxed', theme.soft)}>
              Read-only. Remove the link any time; the events leave this screen at once.
            </p>
          )}
        </div>
      ) : (
        <div className="mt-3.5 space-y-2.5">
          <label className="block">
            <span className={cx('mb-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.16em]', theme.soft)}>
              Secret iCal address
            </span>
            <input
              value={value}
              onChange={(event) => {
                setValue(event.target.value)
                setLocalError(null)
              }}
              placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className={cx(
                'h-11 w-full rounded-xl border px-3.5 text-[13px] outline-none focus:border-[#8B5CFF]/70',
                theme.field,
              )}
            />
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving || loading}
              className={cx(
                'flex h-10 flex-1 items-center justify-center gap-2 rounded-full px-4 text-[12.5px] font-semibold disabled:opacity-50',
                theme.primary,
              )}
            >
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Link2 className="size-3.5" />}
              {saving ? 'Checking the link…' : 'Save link'}
            </button>
            <button
              type="button"
              onClick={() => setShowHelp((open) => !open)}
              className={cx('flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-[11.5px]', theme.chip)}
            >
              How to get it
              <ChevronDown className={cx('size-3.5 transition-transform', showHelp && 'rotate-180')} />
            </button>
          </div>

          {shown ? (
            <p className={cx('flex items-start gap-2 text-[11.5px] leading-relaxed', theme.danger)}>
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              {shown}
            </p>
          ) : null}

          {showHelp ? (
            <div className={cx('space-y-2 rounded-[16px] border px-3.5 py-3 text-[11.5px] leading-relaxed', theme.help, theme.soft)}>
              <p className={cx('text-[11px] font-semibold uppercase tracking-[0.14em]', theme.ink)}>Google Calendar</p>
              <ol className='space-y-1'>
                <li>1. Open calendar.google.com on a computer.</li>
                <li>2. Click the gear, then Settings.</li>
                <li>3. On the left, under “Settings for my calendars”, click your calendar.</li>
                <li>4. Scroll down to “Secret address in iCal format” and copy it.</li>
                <li>5. Paste it above. The link is private: keep it to yourself.</li>
              </ol>
              <p className={cx('flex items-start gap-2 rounded-lg px-2 py-1.5', theme.tint)}>
                <TriangleAlert className='mt-0.5 size-3 shrink-0' />
                “Add calendar → From URL” is not this. That page adds a calendar to Google. Do not paste the link there.
              </p>
              <p className={cx('pt-1 text-[11px] font-semibold uppercase tracking-[0.14em]', theme.ink)}>Outlook</p>
              <p>Settings → Calendar → Shared calendars → Publish a calendar → copy the ICS link.</p>
              <p className={cx('pt-1 text-[11px] font-semibold uppercase tracking-[0.14em]', theme.ink)}>Apple Calendar</p>
              <p>Click the calendar name → Share Calendar → Public Calendar → copy the webcal:// link and paste it as it is.</p>
            </div>
          ) : null}

          <p className={cx('flex items-start gap-2 text-[10.5px] leading-relaxed', theme.soft)}>
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
            The link is private to your account. We keep it sealed on the server and only show a masked label. It is
            never typed into a browser page.
          </p>
        </div>
      )}

      {!mobile && connected ? (
        <a
          href="https://calendar.google.com/calendar/r/settings"
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-1 text-[11px] text-muted hover:text-ink"
        >
          Open Google Calendar settings <ArrowUpRight className="size-3" />
        </a>
      ) : null}
    </div>
  )
}
