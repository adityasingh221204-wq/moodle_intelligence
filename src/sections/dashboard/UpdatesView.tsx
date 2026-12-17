/* Made By Aditya Singh */
import { useMemo, useState } from 'react'
import { ArrowUpRight, Bell, CalendarPlus, FileStack, Megaphone } from 'lucide-react'

import type { Announcement, Resource } from '../../shared/types'
import { extractDate } from '../../lib/diff'
import { cx } from '../../lib/cx'
import { EmptyState, Eyebrow, GlassCard, Pill } from '../../components/ui'

function newBadge(ids: Set<string>, key: string) {
  return ids.has(key)
}

function downloadEvent(title: string, date: Date, description: string): void {
  const stamp = (value: Date) => value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const end = new Date(date.getTime() + 3600_000)
  const escape = (value: string) => value.replace(/\\/g, '\\\\').replace(/[,;]/g, (match) => `\\${match}`).replace(/\n/g, '\\n')
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SIT Zine//Provisional//EN',
    'BEGIN:VEVENT',
    `UID:${crypto.randomUUID()}@sit-intelligence`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(date)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(title)}`,
    `DESCRIPTION:${escape(`From a Moodle announcement. Confirm with the faculty.\n${description}`)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT12H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escape(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${title.slice(0, 40).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.ics`
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}

export function UpdatesView({
  announcements,
  resources,
  newKeys,
}: {
  announcements: Announcement[]
  resources: Resource[]
  newKeys: Set<string>
}) {
  const [tab, setTab] = useState<'notices' | 'files'>('notices')

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {(['notices', 'files'] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={cx(
              'h-8 rounded-full border px-3.5 font-mono text-[10.5px] uppercase tracking-[0.12em] transition-colors',
              tab === value ? 'border-transparent bg-white text-black' : 'border-white/12 text-muted hover:text-ink',
            )}
          >
            {value} · {value === 'notices' ? announcements.length : resources.length}
          </button>
        ))}
      </div>

      {tab === 'notices' ? (
        <Notices announcements={announcements} newKeys={newKeys} />
      ) : (
        <Files resources={resources} newKeys={newKeys} />
      )}
    </div>
  )
}

function Notices({ announcements, newKeys }: { announcements: Announcement[]; newKeys: Set<string> }) {
  const scanned = useMemo(
    () =>
      announcements
        .map((announcement) => ({ announcement, found: extractDate(`${announcement.title} ${announcement.excerpt}`) }))
        .filter((item) => item.found !== null),
    [announcements],
  )

  if (announcements.length === 0) {
    return (
      <EmptyState
        icon={<Megaphone className="size-5" />}
        title="No announcements found"
        body="Moodle returned no forum discussions for the courses it could read. New notices appear here the moment the diff engine sees them."
      />
    )
  }

  return (
    <div className="space-y-4">
      {scanned.length > 0 ? (
        <GlassCard className="p-5" hover={false}>
          <div className="flex items-center justify-between">
            <Eyebrow>Dates found in text · provisional</Eyebrow>
            <Pill tone="violet">review before saving</Pill>
          </div>
          <div className="mt-3 space-y-2">
            {scanned.slice(0, 6).map(({ announcement, found }) => (
              <div key={announcement.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/8 bg-black/25 px-3.5 py-2.5">
                <CalendarPlus className="size-3.5 shrink-0 text-[#f2efe8]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] text-ink">{announcement.title}</p>
                  <p className="font-mono text-[10px] text-muted">
                    {found!.date.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · “{found!.phrase}”
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadEvent(announcement.title, found!.date, announcement.excerpt)}
                  className="h-8 shrink-0 rounded-full border border-white/15 px-3 text-[11px] text-body hover:text-ink"
                >
                  Add to calendar
                </button>
              </div>
            ))}
          </div>
        </GlassCard>
      ) : null}

      <div className="space-y-3">
        {announcements.map((announcement) => (
          <GlassCard key={announcement.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill>{announcement.courseName}</Pill>
                  {newBadge(newKeys, `announcement:${announcement.id}`) ? (
                    <span className="new-badge rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.16em]">new</span>
                  ) : null}
                </div>
                <h3 className="mt-2.5 text-[14px] leading-snug text-ink">{announcement.title}</h3>
                <p className="mt-1.5 line-clamp-3 text-[12px] leading-relaxed text-muted">{announcement.excerpt}</p>
                <p className="mt-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-faint">
                  {announcement.author ?? 'Faculty'}
                  {announcement.postedAt ? ` · ${new Date(announcement.postedAt).toLocaleString()}` : ''}
                </p>
              </div>
              <a
                href={announcement.url}
                target="_blank"
                rel="noreferrer"
                aria-label="Open announcement in Moodle"
                className="grid size-9 shrink-0 place-items-center rounded-full border border-white/12 text-muted hover:text-ink"
              >
                <ArrowUpRight className="size-4" />
              </a>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  )
}

function Files({ resources, newKeys }: { resources: Resource[]; newKeys: Set<string> }) {
  const [course, setCourse] = useState<string>('all')
  const courses = useMemo(() => [...new Set(resources.map((item) => item.courseName))], [resources])
  const visible = resources.filter((item) => course === 'all' || item.courseName === course)

  if (resources.length === 0) {
    return (
      <EmptyState
        icon={<FileStack className="size-5" />}
        title="No files listed"
        body="The course pages returned no resources. Uploaded slides, notes and lab manuals appear here with a NEW badge on the next sync."
      />
    )
  }

  return (
    <div className="space-y-4">
      {courses.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCourse('all')}
            className={cx(
              'h-8 rounded-full border px-3 font-mono text-[10px] uppercase tracking-[0.12em]',
              course === 'all' ? 'border-transparent bg-white text-black' : 'border-white/12 text-muted',
            )}
          >
            all courses
          </button>
          {courses.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setCourse(name)}
              className={cx(
                'h-8 max-w-[220px] truncate rounded-full border px-3 font-mono text-[10px] uppercase tracking-[0.12em]',
                course === name ? 'border-transparent bg-white text-black' : 'border-white/12 text-muted',
              )}
            >
              {name}
            </button>
          ))}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-[20px] border border-white/8">
        {visible.map((resource) => (
          <a
            key={resource.id}
            href={resource.url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 border-b border-white/[0.06] bg-white/[0.02] px-4 py-3 transition-colors last:border-b-0 hover:bg-white/[0.05]"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-black/30 font-mono text-[8.5px] uppercase text-[#f2efe8]">
              {resource.kind.slice(0, 4)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 truncate text-[12.5px] text-ink">
                {resource.name}
                {newKeys.has(`resource:${resource.id}`) ? (
                  <span className="new-badge shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.14em]">new</span>
                ) : null}
              </p>
              <p className="truncate font-mono text-[9.5px] uppercase tracking-[0.12em] text-faint">{resource.courseName}</p>
            </div>
            <ArrowUpRight className="size-3.5 shrink-0 text-muted" />
          </a>
        ))}
      </div>
      <p className="flex items-center gap-2 text-[10.5px] text-faint">
        <Bell className="size-3" /> New files also trigger a notification, once per item.
      </p>
    </div>
  )
}
