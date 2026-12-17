/* Made By Aditya Singh */
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  MessagesSquare,
  Megaphone,
  UserRound,
} from 'lucide-react'

import { cx } from '../lib/cx'

/* The one-place hub: every useful Moodle page one tap away, with the live
   portal as the base. No page is invented; these are standard Moodle routes. */

export interface HubLink {
  label: string
  hint: string
  path: string
  icon: typeof BookOpen
}

export function moodleLinks(baseUrl: string | null | undefined): HubLink[] {
  const base = (baseUrl || 'https://lms.sitpune.edu.in').replace(/\/$/, '')
  const link = (label: string, hint: string, path: string, icon: HubLink['icon']): HubLink => ({
    label,
    hint,
    path: `${base}${path}`,
    icon,
  })
  return [
    link('Dashboard', 'My Moodle home', '/my/', LayoutDashboard),
    link('My courses', 'Every enrolled subject', '/my/courses.php', BookOpen),
    link('Calendar', 'Month view, all events', '/calendar/view.php?view=month', CalendarDays),
    link('Grades', 'Every released score', '/grade/report/overview/index.php', GraduationCap),
    link('Messages', 'Teacher and class threads', '/message/index.php', MessagesSquare),
    link('Announcements', 'Site and course notices', '/course/announcements.php', Megaphone),
    link('Private files', 'Your uploads', '/user/files.php', FolderOpen),
    link('Moodle profile', 'College record and settings', '/user/profile.php', UserRound),
  ]
}

export function MoodleHub({
  baseUrl,
  mobile = false,
  compact = false,
}: {
  baseUrl: string | null | undefined
  mobile?: boolean
  compact?: boolean
}) {
  const links = moodleLinks(baseUrl)

  if (mobile) {
    return (
      <div className="grid grid-cols-2 gap-2">
        {links.map(({ label, hint, path, icon: Icon }) => (
          <a
            key={label}
            href={path}
            target="_blank"
            rel="noreferrer"
            className="flex flex-col gap-2 rounded-[18px] border border-[#0a0a0a] bg-white p-3.5 active:scale-[0.99]"
          >
            <span className="grid size-9 place-items-center rounded-[11px] bg-[#d0cabd] text-[#0a0a0a]">
              <Icon className="size-4" />
            </span>
            <span>
              <span className="block text-[13px] font-semibold leading-tight text-[#0a0a0a]">{label}</span>
              <span className="mt-0.5 block text-[10.5px] leading-snug text-[#56524a]">{hint}</span>
            </span>
          </a>
        ))}
      </div>
    )
  }

  return (
    <div className={cx('grid gap-2', compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 xl:grid-cols-4')}>
      {links.map(({ label, hint, path, icon: Icon }) => (
        <a
          key={label}
          href={path}
          target="_blank"
          rel="noreferrer"
          className="group flex items-center gap-3 rounded-xl border border-white/10 bg-black/25 px-3.5 py-3 transition-colors hover:border-white/25 hover:bg-white/[0.04]"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-[#f2efe8]">
            <Icon className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12.5px] text-ink">{label}</span>
            <span className="block truncate text-[10.5px] text-muted">{hint}</span>
          </span>
          <ArrowUpRight className="size-3.5 shrink-0 text-faint group-hover:text-ink" />
        </a>
      ))}
    </div>
  )
}
