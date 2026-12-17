/* Made By Aditya Singh */
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, BellOff, BellRing, CheckCheck, Radio, Settings2, X } from 'lucide-react'

import type { NotificationItem, Prefs } from '../../lib/diff'
import { cx } from '../../lib/cx'
import { isNativeApp, openNotificationSettings } from '../../lib/notify'
import { permissionMessage } from '../../lib/notificationPlan'
import { Button } from '../../components/ui'

const kindColor: Record<string, string> = {
  announcement: '#e03131',
  assignment: '#f2efe8',
  resource: '#f2efe8',
  attendance: '#e03131',
  grade: '#e03131',
}

export function NotificationDrawer({
  open,
  onClose,
  items,
  onRead,
  onReadAll,
  onOpenSettings,
  mobile = false,
  prefs,
  onPrefsChange,
  permission,
  onAskPermission,
}: {
  open: boolean
  onClose: () => void
  items: NotificationItem[]
  onRead: (item: NotificationItem) => void
  onReadAll: () => void
  onOpenSettings: () => void
  mobile?: boolean
  prefs: Prefs
  onPrefsChange: (prefs: Prefs) => void
  permission: NotificationPermission | 'unsupported'
  onAskPermission: () => void
}) {
  const unread = items.filter((item) => !item.read).length
  const live = prefs.live && permission === 'granted'

  if (mobile) {
    return (
      <AnimatePresence>
        {open ? (
          <motion.div className="fixed inset-0 z-[85]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-[#0a0a0a]/40 backdrop-blur-sm" onClick={onClose} aria-hidden />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Alerts"
              className="absolute inset-x-0 bottom-0 flex max-h-[88svh] flex-col rounded-t-[28px] border border-[#0a0a0a] bg-[#f2efe8]"
              initial={{ y: 80 }}
              animate={{ y: 0 }}
              exit={{ y: 80 }}
              transition={{ type: 'spring', stiffness: 340, damping: 34 }}
              style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
            >
              <div className="px-5 pt-2.5">
                <span className="mx-auto block h-1.5 w-10 rounded-full bg-[#d6d1c5]" aria-hidden />
                <div className="mt-4 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#56524a]">Inbox</p>
                    <h2 className="mt-1 text-[22px] font-semibold leading-tight text-[#0a0a0a]">
                      {unread > 0 ? `${unread} new alert${unread === 1 ? '' : 's'}` : 'You are up to date'}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onReadAll}
                      aria-label="Mark all read"
                      className="grid size-9 place-items-center rounded-full border border-[#0a0a0a] bg-white text-[#0a0a0a]"
                    >
                      <CheckCheck className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close alerts"
                      className="grid size-9 place-items-center rounded-full border border-[#0a0a0a] bg-white text-[#0a0a0a]"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-3 rounded-[18px] border border-[#0a0a0a] bg-white px-4 py-3">
                  <span
                    className={cx(
                      'grid size-9 shrink-0 place-items-center rounded-[12px]',
                      live ? 'bg-[#e9e5dc] text-[#0a0a0a]' : 'bg-[#d0cabd] text-[#56524a]',
                    )}
                  >
                    <Radio className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-[#0a0a0a]">Realtime alerts</p>
                    <p className="mt-0.5 text-[10.5px] leading-snug text-[#56524a]">
                      {permission === 'unsupported'
                        ? permissionMessage(permission, isNativeApp())
                        : permission === 'denied'
                          ? isNativeApp()
                            ? 'Phone notifications are off for this app.'
                            : 'Blocked in browser settings. Allow notifications for this site.'
                          : permission === 'default'
                            ? 'Allow notifications to get class and deadline alerts on your phone.'
                            : live
                              ? `On · class reminders 15 min before · checks the portal every minute${prefs.quietHours.enabled ? ' (quiet hours pause sound)' : ''}`
                              : 'On · class reminders 15 min before · new alerts stay in this inbox only.'}
                    </p>
                  </div>
                  <Switch
                    checked={prefs.live}
                    onChange={(value) => onPrefsChange({ ...prefs, live: value })}
                    label="Realtime alerts"
                  />
                </div>

                {permission === 'denied' && isNativeApp() ? (
                  <button
                    type="button"
                    onClick={() => void openNotificationSettings()}
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-[16px] bg-[#0a0a0a] px-4 py-2.5 text-[12px] font-semibold text-white"
                  >
                    <Settings2 className="size-3.5" /> Open notification settings
                  </button>
                ) : permission === 'default' ? (
                  <button
                    type="button"
                    onClick={onAskPermission}
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-[16px] bg-[#0a0a0a] px-4 py-2.5 text-[12px] font-semibold text-white"
                  >
                    <BellRing className="size-3.5" /> Allow notifications
                  </button>
                ) : null}
              </div>

              <div className="mt-3 flex-1 overflow-y-auto px-4 pb-4">
                {items.length === 0 ? (
                  <div className="flex h-full min-h-[180px] flex-col items-center justify-center px-6 text-center">
                    <span className="grid size-12 place-items-center rounded-full bg-[#d0cabd] text-[#0a0a0a]">
                      <BellOff className="size-5" />
                    </span>
                    <p className="mt-3 text-[14.5px] font-semibold text-[#0a0a0a]">Nothing here yet</p>
                    <p className="mt-1 max-w-[32ch] text-[12px] leading-relaxed text-[#56524a]">
                      Alerts arrive when Moodle changes: a new notice, a new file, a marked class, a deadline inside 48
                      hours.
                    </p>
                  </div>
                ) : (
                  items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onRead(item)}
                      className={cx(
                        'mb-2 flex w-full items-start gap-3 rounded-[18px] border p-3.5 text-left active:scale-[0.995]',
                        item.read ? 'border-[#0a0a0a] bg-[#f2efe8]' : 'border-[#0a0a0a] bg-white',
                      )}
                    >
                      <span
                        className="mt-1 size-2 shrink-0 rounded-full"
                        style={{ background: kindColor[item.kind] ?? '#e03131', opacity: item.read ? 0.35 : 1 }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#56524a]">
                            {item.kind}
                          </span>
                          <span className="text-[9.5px] text-[#6f6a60]">
                            {new Date(item.at).toLocaleString([], {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </span>
                        <span
                          className={cx(
                            'mt-1 block text-[13px] leading-snug',
                            item.read ? 'text-[#56524a]' : 'font-semibold text-[#0a0a0a]',
                          )}
                        >
                          {item.title}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-[11.5px] leading-relaxed text-[#56524a]">
                          {item.body}
                        </span>
                      </span>
                      {item.url ? <ArrowUpRight className="mt-1 size-3.5 shrink-0 text-[#6f6a60]" /> : null}
                    </button>
                  ))
                )}
              </div>

              <div className="border-t border-[#0a0a0a] px-4 pb-4 pt-3">
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#0a0a0a] bg-white text-[13px] font-semibold text-[#0a0a0a]"
                >
                  <Settings2 className="size-4" /> Alert settings
                </button>
                <p className="mt-2 text-center text-[10px] uppercase tracking-[0.16em] text-[#6f6a60]">
                  ladder 48 · 24 · 6 · 1 hour
                </p>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    )
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div className="fixed inset-0 z-[80]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden />
          <motion.aside
            role="dialog"
            aria-label="Notification centre"
            className="glass-strong absolute inset-y-0 right-0 flex w-full max-w-sm flex-col border-l border-white/10"
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 340, damping: 34 }}
          >
            <header className="flex items-center justify-between border-b border-white/8 px-5 py-4">
              <div>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-faint">Notification centre</p>
                <p className="mt-1 text-[15px] text-ink">{unread > 0 ? `${unread} unread` : 'All caught up'}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onReadAll}
                  aria-label="Mark all read"
                  className="grid size-8 place-items-center rounded-full border border-white/12 text-muted hover:text-ink"
                >
                  <CheckCheck className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close notifications"
                  className="grid size-8 place-items-center rounded-full border border-white/12 text-muted hover:text-ink"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </header>

            <div className="flex items-center gap-3 border-b border-white/8 px-4 py-3">
              <span
                className={cx(
                  'grid size-8 shrink-0 place-items-center rounded-xl border',
                  live ? 'border-[#f2efe8]/30 bg-[#f2efe8]/10 text-[#f2efe8]' : 'border-white/12 bg-white/[0.04] text-muted',
                )}
              >
                <Radio className="size-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] text-ink">Realtime alerts</p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-muted">
                  {permission === 'granted'
                    ? prefs.live
                      ? 'On · class reminders 15 min before · portal checked every minute'
                      : 'On · class reminders 15 min before · alerts stay in this centre'
                    : permission === 'denied'
                      ? isNativeApp()
                        ? 'Phone notifications are off for this app'
                        : 'Blocked in the browser settings'
                      : permission === 'unsupported'
                        ? permissionMessage(permission, isNativeApp())
                        : 'Allow notifications to get class and deadline alerts on your phone.'}
                </p>
              </div>
              <Switch
                checked={prefs.live}
                onChange={(value) => onPrefsChange({ ...prefs, live: value })}
                label="Realtime alerts"
                dark
              />
            </div>

            {permission === 'denied' && isNativeApp() ? (
              <button
                type="button"
                onClick={() => void openNotificationSettings()}
                className="mx-4 mt-3 flex h-9 items-center justify-center gap-2 rounded-full border border-white/15 text-[12px] text-body hover:text-ink"
              >
                <Settings2 className="size-3.5" /> Open notification settings
              </button>
            ) : permission === 'default' ? (
              <button
                type="button"
                onClick={onAskPermission}
                className="mx-4 mt-3 flex h-9 items-center justify-center gap-2 rounded-full border border-white/15 text-[12px] text-body hover:text-ink"
              >
                <BellRing className="size-3.5" /> Allow notifications
              </button>
            ) : null}

            <div className="flex-1 overflow-y-auto px-3 py-3">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                  <div className="grid size-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04]">
                    <BellOff className="size-5 text-muted" />
                  </div>
                  <p className="mt-4 text-[14px] text-ink">Nothing here yet</p>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                    Alerts appear when the live Moodle state changes: new notice, new file, changed attendance, a
                    deadline entering the radar.
                  </p>
                </div>
              ) : (
                items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onRead(item)}
                    className={cx(
                      'group mb-1.5 flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors',
                      item.read ? 'border-transparent hover:bg-white/[0.04]' : 'border-white/10 bg-white/[0.05]',
                    )}
                  >
                    <span
                      className="mt-1.5 size-1.5 shrink-0 rounded-full"
                      style={{ background: kindColor[item.kind] ?? '#e03131', opacity: item.read ? 0.3 : 1 }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-faint">{item.kind}</span>
                        <span className="text-[9.5px] text-faint">
                          {new Date(item.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </span>
                      <span className={cx('mt-1 block text-[12.5px] leading-snug', item.read ? 'text-body' : 'text-ink')}>
                        {item.title}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-[11px] leading-relaxed text-muted">{item.body}</span>
                    </span>
                    {item.url ? <ArrowUpRight className="mt-1 size-3.5 shrink-0 text-faint group-hover:text-ink" /> : null}
                  </button>
                ))
              )}
            </div>

            <footer className="border-t border-white/8 px-5 py-4">
              <Button variant="outline" size="sm" className="w-full" onClick={onOpenSettings}>
                <Settings2 className="size-3.5" /> Notification preferences
              </Button>
              <p className="mt-3 text-center font-mono text-[9px] uppercase tracking-[0.18em] text-faint">
                alerts fire on the 48 · 24 · 6 · 1 hour ladder
              </p>
            </footer>
          </motion.aside>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

function Switch({
  checked,
  onChange,
  label,
  dark = false,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
  dark?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-300',
        checked
          ? dark
            ? 'border-transparent bg-[#e03131]'
            : 'border-transparent bg-[#0a0a0a]'
          : dark
            ? 'border-white/15 bg-white/10'
            : 'border-[#d6d1c5] bg-[#e6e1d5]',
      )}
    >
      <span
        className={cx(
          'absolute top-0.5 size-4.5 rounded-full transition-all duration-300',
          checked ? 'left-[24px]' : 'left-0.5',
          dark ? 'bg-white' : checked ? 'bg-[#e03131]' : 'bg-white',
        )}
      />
    </button>
  )
}
