import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BadgeCheck, IdCard, RotateCcw, Save, ShieldCheck, X } from 'lucide-react'

import type { Profile } from '../lib/profile'
import { emptyProfile, initialsOf } from '../lib/profile'
import type { SessionState } from '../shared/types'
import { cx } from '../lib/cx'

/*
  One account sheet for both surfaces: glass on the website, paper on the
  phone. It edits the label this app prints. The college record stays read-only,
  because Moodle does not let a student rename their own profile record here.
*/

export function ProfileModal({
  open,
  onClose,
  mobile = false,
  profile,
  session,
  onSave,
}: {
  open: boolean
  onClose: () => void
  mobile?: boolean
  profile: Profile
  session: (SessionState & { vault: 'secret' | 'fallback' }) | null
  onSave: (profile: Profile) => void
}) {
  const [draft, setDraft] = useState<Profile>(profile)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!open) return
    setDraft(profile)
    setSaved(false)
  }, [open, profile])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const name = useMemo(
    () => draft.displayName.trim() || session?.fullName || session?.username || '',
    [draft.displayName, session],
  )

  const theme = mobile
    ? {
        panel: 'bg-[#F4F1E8] text-[#14130F]',
        border: 'border-[#E1DBCD]',
        field: 'border-[#E1DBCD] bg-white text-[#14130F] placeholder:text-[#A8A392]',
        label: 'text-[#6E6A5E]',
        card: 'border-[#E1DBCD] bg-white',
        muted: 'text-[#6E6A5E]',
        heading: 'text-[#14130F]',
        ghost: 'border-[#E1DBCD] bg-white text-[#14130F]',
        primary: 'bg-[#14130F] text-white',
        radius: 'rounded-t-[28px] sm:rounded-[28px]',
      }
    : {
        panel: 'glass-strong text-ink',
        border: 'border-white/10',
        field: 'border-white/12 bg-black/40 text-ink placeholder:text-faint',
        label: 'text-faint',
        card: 'border-white/10 bg-white/[0.03]',
        muted: 'text-muted',
        heading: 'text-ink',
        ghost: 'border-white/20 text-body',
        primary: 'bg-[linear-gradient(100deg,#c9b8ff,#8b5cff_40%,#38e8ff)] text-[#08060f]',
        radius: 'rounded-[26px]',
      }

  function save() {
    onSave({
      displayName: draft.displayName.trim().slice(0, 60),
      programme: draft.programme.trim().slice(0, 60),
      batch: draft.batch.trim().slice(0, 20),
    })
    setSaved(true)
    window.setTimeout(() => onClose(), 450)
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[95] flex items-end justify-center sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div
            className={cx('absolute inset-0 backdrop-blur-md', mobile ? 'bg-[#14130F]/35' : 'bg-black/70')}
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Edit profile"
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className={cx(
              'relative max-h-[92vh] w-full overflow-y-auto border p-5 sm:max-w-lg sm:p-7',
              theme.panel,
              theme.border,
              theme.radius,
            )}
            style={mobile ? { paddingBottom: 'calc(20px + env(safe-area-inset-bottom))' } : undefined}
          >
            {mobile ? <span className="mx-auto mb-4 block h-1.5 w-10 rounded-full bg-[#D8D2C2]" aria-hidden /> : null}

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className={cx('text-[10px] font-semibold uppercase tracking-[0.2em]', theme.label)}>Account</p>
                <h2
                  className={cx(
                    'mt-1.5 font-semibold leading-tight',
                    theme.heading,
                    mobile ? 'text-[22px]' : 'font-display text-[26px]',
                  )}
                >
                  Edit your profile
                </h2>
                <p className={cx('mt-1 text-[12px] leading-relaxed', theme.muted)}>
                  Changes save to this device. The college record stays with Moodle.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile"
                className={cx('grid size-9 shrink-0 place-items-center rounded-full border', theme.ghost)}
              >
                <X className="size-4" />
              </button>
            </div>

            <div className={cx('mt-5 flex items-center gap-3 rounded-[20px] border p-4', theme.card)}>
              <span
                className={cx(
                  'grid size-12 shrink-0 place-items-center rounded-full text-[15px] font-semibold',
                  mobile ? 'bg-[#14130F] text-[#D8FF4F]' : 'bg-white/10 text-ink',
                )}
              >
                {initialsOf(name) || '·'}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-semibold">{name || 'Not signed in'}</p>
                <p className={cx('truncate text-[11.5px]', theme.muted)}>
                  {session?.username ? `PRN / username ${session.username}` : 'Connect Moodle to fill this in'}
                </p>
              </div>
              {session?.authenticated ? (
                <BadgeCheck className="ml-auto size-5 shrink-0 text-[#18A06F]" aria-label="Live Moodle session" />
              ) : null}
            </div>

            <div className="mt-5 space-y-4">
              <label className="block">
                <span className={cx('mb-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.16em]', theme.label)}>
                  Display name
                </span>
                <input
                  value={draft.displayName}
                  onChange={(event) => setDraft({ ...draft, displayName: event.target.value })}
                  maxLength={60}
                  placeholder={session?.fullName ?? 'The name you want to see'}
                  className={cx(
                    'h-11 w-full rounded-xl border px-3.5 text-[14px] outline-none focus:border-[#8B5CFF]/70',
                    theme.field,
                  )}
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={cx('mb-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.16em]', theme.label)}>
                    Programme
                  </span>
                  <input
                    value={draft.programme}
                    onChange={(event) => setDraft({ ...draft, programme: event.target.value })}
                    maxLength={60}
                    placeholder="B.Tech Computer Science"
                    className={cx(
                      'h-11 w-full rounded-xl border px-3.5 text-[14px] outline-none focus:border-[#8B5CFF]/70',
                      theme.field,
                    )}
                  />
                </label>
                <label className="block">
                  <span className={cx('mb-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.16em]', theme.label)}>
                    Batch
                  </span>
                  <input
                    value={draft.batch}
                    onChange={(event) => setDraft({ ...draft, batch: event.target.value })}
                    maxLength={20}
                    placeholder="2026"
                    className={cx(
                      'h-11 w-full rounded-xl border px-3.5 text-[14px] outline-none focus:border-[#8B5CFF]/70',
                      theme.field,
                    )}
                  />
                </label>
              </div>

              <div className={cx('flex gap-2.5 rounded-[18px] border px-3.5 py-3', theme.card)}>
                <IdCard className={cx('mt-0.5 size-4 shrink-0', theme.muted)} />
                <p className={cx('text-[11.5px] leading-relaxed', theme.muted)}>
                  Name on the college record: <span className="font-medium">{session?.fullName ?? '—'}</span>. This app
                  cannot rename your Moodle account.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-2">
              <button
                type="button"
                onClick={save}
                className={cx(
                  'flex h-11 flex-1 items-center justify-center gap-2 rounded-full px-5 text-[13.5px] font-semibold',
                  theme.primary,
                )}
              >
                {saved ? <BadgeCheck className="size-4" /> : <Save className="size-4" />}
                {saved ? 'Saved' : 'Save profile'}
              </button>
              <button
                type="button"
                onClick={() => setDraft(emptyProfile)}
                className={cx(
                  'flex h-11 items-center justify-center gap-2 rounded-full border px-4 text-[12.5px]',
                  theme.ghost,
                )}
              >
                <RotateCcw className="size-3.5" /> Reset
              </button>
            </div>

            <p className={cx('mt-3 flex items-start gap-2 text-[10.5px] leading-relaxed', theme.muted)}>
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
              Stored on this device only. No password, no profile copy, no analytics leave the app.
            </p>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
