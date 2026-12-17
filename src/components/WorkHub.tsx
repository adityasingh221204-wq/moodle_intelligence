/* Made By Aditya Singh */
/* Work section: every course thing in one place — deadlines, files and syllabus. */
import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, BookOpen, CalendarClock, FileStack, LayoutGrid } from 'lucide-react'

import type { Assignment, MoodleSnapshot, Resource, SyllabusBlock } from '../shared/types'
import { cx } from '../lib/cx'
import { FilesView } from './FilesView'
import { WorkView } from '../sections/dashboard/WorkView'

type WorkTab = 'deadlines' | 'files' | 'syllabus'

function statusLabel(status: Assignment['status']): string {
  return status === 'not-submitted' ? 'Not submitted' : status === 'draft' ? 'Draft' : status === 'submitted' ? 'Submitted' : status === 'graded' ? 'Graded' : 'Status unknown'
}

function MobileDeadlines({ assignments, onFocus }: { assignments: Assignment[]; onFocus: (assignment: Assignment) => void }) {
  const groups = useMemo(() => {
    const now = Date.now()
    const sorted = [...assignments].sort((a, b) => (a.dueAt ? new Date(a.dueAt).getTime() : Infinity) - (b.dueAt ? new Date(b.dueAt).getTime() : Infinity))
    return [
      { key: 'overdue', title: 'Overdue', rows: sorted.filter((a) => a.dueAt && new Date(a.dueAt).getTime() < now && a.status !== 'submitted' && a.status !== 'graded') },
      { key: 'soon', title: 'Next 7 days', rows: sorted.filter((a) => a.dueAt && new Date(a.dueAt).getTime() >= now && new Date(a.dueAt).getTime() < now + 7 * 864e5) },
      { key: 'later', title: 'Later', rows: sorted.filter((a) => !a.dueAt || new Date(a.dueAt).getTime() >= now + 7 * 864e5) },
    ].filter((group) => group.rows.length > 0)
  }, [assignments])

  if (assignments.length === 0) {
    return (
      <div className="rounded-[24px] border border-[#0a0a0a] bg-white p-5">
        <CalendarClock className="size-5 text-[#56524a]" />
        <p className="mt-2 text-[14px] font-semibold text-[#0a0a0a]">No deadlines yet</p>
        <p className="mt-1 text-[12px] leading-relaxed text-[#56524a]">Assignments and quizzes from Moodle appear here after a sync.</p>
      </div>
    )
  }
  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section key={group.key} className="space-y-2.5">
          <div className="flex items-center gap-2 px-1">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#56524a]">{group.title}</h2>
            <span className="rounded-full bg-[#0a0a0a] px-1.5 py-0.5 text-[10px] font-semibold text-white">{group.rows.length}</span>
          </div>
          {group.rows.map((assignment) => {
            const due = assignment.dueAt ? new Date(assignment.dueAt) : null
            const overdue = Boolean(due && due.getTime() < Date.now() && assignment.status !== 'submitted' && assignment.status !== 'graded')
            return (
              <button
                key={assignment.id}
                type="button"
                onClick={() => onFocus(assignment)}
                className={cx('w-full rounded-[22px] border p-4 text-left active:scale-[0.995]', overdue ? 'border-[#e03131]/50 bg-[#f2efe8]' : 'border-[#0a0a0a] bg-white')}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className={cx('truncate text-[10.5px] font-semibold uppercase tracking-[0.14em]', overdue ? 'text-[#e03131]' : 'text-[#56524a]')}>
                      {assignment.courseName} · {assignment.kind}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[14px] font-semibold leading-snug text-[#0a0a0a]">{assignment.name}</p>
                    <p className="mt-1 text-[11.5px] text-[#56524a]">
                      {due ? `Due ${due.toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'No due date'} · {statusLabel(assignment.status)}
                    </p>
                  </div>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#0a0a0a] text-white">
                    <ArrowUpRight className="size-4" />
                  </span>
                </div>
              </button>
            )
          })}
        </section>
      ))}
    </div>
  )
}

function SyllabusList({
  courses,
  resources,
  assignments,
  timetableSubjects,
  mobile,
}: {
  courses: SyllabusBlock[]
  resources: Resource[]
  assignments: Assignment[]
  timetableSubjects: string[]
  mobile: boolean
}) {
  const ink = mobile ? 'text-[#0a0a0a]' : 'text-ink'
  const soft = mobile ? 'text-[#56524a]' : 'text-muted'
  const cardCls = mobile ? 'rounded-[24px] border border-[#0a0a0a] bg-white' : 'rounded-[22px] border border-white/8 bg-white/[0.025]'
  if (courses.length === 0) {
    return (
      <div className={cx(cardCls, 'p-5')}>
        <BookOpen className={cx('size-5', soft)} />
        <p className={cx('mt-2 text-[14px] font-semibold', ink)}>No courses yet</p>
        <p className={cx('mt-1 text-[12px] leading-relaxed', soft)}>Moodle enrolment fills this list after a sync. When a new semester appears, upload a fresh timetable.</p>
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <p className={cx('text-[12px] leading-relaxed', soft)}>
        Your enrolled Moodle courses for this sync. Moodle is the source: when Sem 6 appears, these rows refresh by themselves and the app flags the timetable for re-upload.
      </p>
      {courses.map((course) => {
        const fileCount = resources.filter((item) => item.courseId === course.courseId).length
        const taskCount = assignments.filter((item) => item.courseId === course.courseId).length
        const words = course.courseName.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3)
        const matched = timetableSubjects.filter((subject) => {
          const lower = subject.toLowerCase()
          return lower === course.courseName.toLowerCase() || words.some((word) => lower.includes(word))
        })
        return (
          <div key={course.courseId} className={cx(cardCls, 'p-4')}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className={cx('text-[14.5px] font-semibold leading-snug', ink)}>{course.courseName}</p>
                <p className={cx('mt-1 font-mono text-[9.5px] uppercase tracking-[0.12em]', soft)}>
                  Moodle course id {course.courseId} · {fileCount} file{fileCount === 1 ? '' : 's'} · {taskCount} task{taskCount === 1 ? '' : 's'}
                </p>
                <p className={cx('mt-2 text-[11.5px]', soft)}>
                  {matched.length > 0 ? `Timetable match: ${matched.join(', ')}` : 'Timetable match: none yet — upload the current semester sheet'}
                </p>
              </div>
              <BookOpen className={cx('size-4 shrink-0', soft)} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function WorkHub({
  mobile = false,
  data,
  lastSync,
  syncNote,
  syncing = false,
  onSync,
  onFocus,
  timetableSubjects = [],
  initialTab = 'deadlines',
  initialCourseFilter = null,
}: {
  mobile?: boolean
  data: MoodleSnapshot | null
  lastSync: string | null
  syncNote?: string | null
  syncing?: boolean
  onSync?: () => void
  onFocus: (assignment: Assignment) => void
  timetableSubjects?: string[]
  initialTab?: WorkTab
  initialCourseFilter?: string | null
}) {
  const [tab, setTab] = useState<WorkTab>(initialTab)
  const [courseFilter, setCourseFilter] = useState<string | null>(initialCourseFilter)

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])
  useEffect(() => {
    setCourseFilter(initialCourseFilter)
  }, [initialCourseFilter])
  const assignments = data?.assignments ?? []
  const resources = data?.resources ?? []
  const courses = data?.courses ?? []

  const tabs: Array<{ id: WorkTab; label: string; count: number; icon: typeof LayoutGrid }> = [
    { id: 'deadlines', label: 'Deadlines', count: assignments.length, icon: CalendarClock },
    { id: 'files', label: 'Files', count: resources.length, icon: FileStack },
    { id: 'syllabus', label: 'Syllabus', count: courses.length, icon: BookOpen },
  ]

  const ink = mobile ? 'text-[#0a0a0a]' : 'text-ink'
  const chip = mobile
    ? 'border-[#0a0a0a]/25 text-[#56524a]'
    : 'border-white/12 text-muted'
  const activeChip = mobile ? 'border-transparent bg-[#0a0a0a] text-white' : 'border-transparent bg-[#f2efe8] text-[#0a0a0a]'

  return (
    <div className={cx('space-y-4', mobile && 'pb-4')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={cx(mobile ? 'text-[28px] font-semibold leading-tight tracking-[-0.02em]' : 'text-[24px] font-medium tracking-tight', ink)}>Work</h1>
        <div className="flex flex-wrap gap-1.5">
          {tabs.map(({ id, label, count, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cx(
                'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors',
                tab === id ? activeChip : chip,
              )}
            >
              <Icon className="size-3.5" /> {label} {count}
            </button>
          ))}
        </div>
      </div>

      {tab === 'deadlines' ? (
        mobile ? (
          <MobileDeadlines assignments={assignments} onFocus={onFocus} />
        ) : (
          <WorkView assignments={assignments} onFocus={onFocus} />
        )
      ) : null}

      {tab === 'files' ? (
        <FilesView
          mobile={mobile}
          resources={resources}
          assignments={assignments}
          courses={courses}
          lastSync={lastSync}
          syncNote={syncNote}
          syncing={syncing}
          onSync={onSync}
          courseFilter={courseFilter}
          onClearCourseFilter={() => setCourseFilter(null)}
        />
      ) : null}

      {tab === 'syllabus' ? (
        <SyllabusList courses={courses} resources={resources} assignments={assignments} timetableSubjects={timetableSubjects} mobile={mobile} />
      ) : null}
    </div>
  )
}
