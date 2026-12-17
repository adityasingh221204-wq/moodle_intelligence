/* Made By Aditya Singh */
/*
  Offline PDF sheets, drawn on the device with jsPDF (loaded lazily so the app
  bundle stays light). Ink-zine look: bone paper, black ink, one red accent,
  the SIT Zine masthead and the Made By Aditya Singh credit on every page.
*/
import { aggregate, formatPercent, hasAttendanceData, statsFor, thresholdLabel } from '../shared/attendance'
import type { CourseAttendance } from '../shared/types'
import { resolveFacultyName, filterClasses, minutesOf, DAY_NAMES, DAY_SHORT, type TimetableClass } from './timetable'
import { missedDays, plannedClassesForDay, thresholdRequirements, weekPlan } from './bunk'

const INK: [number, number, number] = [10, 10, 10]
const BONE: [number, number, number] = [242, 239, 232]
const RED: [number, number, number] = [224, 49, 49]
const SOFT: [number, number, number] = [86, 82, 74]
const LINE: [number, number, number] = [208, 202, 189]
const CREDIT = 'Made By Aditya Singh'

export interface PdfTimetableInput {
  classes: TimetableClass[]
  batch: string
  sheetName?: string
  generatedAt?: Date
}

export interface PdfWeekInput {
  classes: TimetableClass[]
  batch: string
  attendance: CourseAttendance[]
  target: number
  from?: Date
  generatedAt?: Date
}

export interface PdfAttendanceInput {
  attendance: CourseAttendance[]
  target: number
  studentName?: string | null
  syncedAt?: string | null
  generatedAt?: Date
}

type JsPdf = InstanceType<typeof import('jspdf').jsPDF>

async function loadDoc(orientation: 'portrait' | 'landscape'): Promise<JsPdf> {
  const { jsPDF } = await import('jspdf')
  return new jsPDF({ orientation, unit: 'mm', format: 'a4', compress: true })
}

function dateLine(date: Date): string {
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function pageSize(doc: JsPdf): { w: number; h: number } {
  return { w: doc.internal.pageSize.getWidth(), h: doc.internal.pageSize.getHeight() }
}

function masthead(doc: JsPdf, title: string, subtitle: string): number {
  const { w } = pageSize(doc)
  doc.setFillColor(...INK)
  doc.rect(0, 0, w, 28, 'F')
  doc.setFillColor(...RED)
  doc.rect(0, 28, w, 1.8, 'F')
  doc.setTextColor(...RED)
  doc.setFont('courier', 'bold')
  doc.setFontSize(8)
  doc.text('SIT ZINE  /  INK EDITION', 12, 9)
  doc.setTextColor(...BONE)
  doc.setFont('times', 'bold')
  doc.setFontSize(21)
  doc.text(title, 12, 18)
  doc.setFont('courier', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(214, 210, 200)
  const lines = doc.splitTextToSize(subtitle, w - 92)
  doc.text(lines.slice(0, 2), 12, 23.2)
  doc.setTextColor(...BONE)
  doc.setFont('times', 'bold')
  doc.setFontSize(12)
  doc.text('SIT ZINE', w - 12, 10, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(214, 210, 200)
  doc.text('Made By Aditya Singh', w - 12, 15, { align: 'right' })
  doc.setTextColor(...INK)
  return 37
}

function footer(doc: JsPdf, generatedAt: Date, note = ''): void {
  const pages = doc.getNumberOfPages()
  const { w, h } = pageSize(doc)
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    doc.setDrawColor(...INK)
    doc.setLineWidth(0.35)
    doc.line(12, h - 12, w - 12, h - 12)
    doc.setFont('courier', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...SOFT)
    doc.text(`${CREDIT}  ·  ${dateLine(generatedAt)}${note ? `  ·  ${note}` : ''}`, 12, h - 7)
    doc.text(`${page} / ${pages}`, w - 12, h - 7, { align: 'right' })
    doc.setTextColor(...INK)
  }
}

function sectionRule(doc: JsPdf, x: number, y: number, w: number, label: string): void {
  doc.setFillColor(...RED)
  doc.rect(x, y - 2.2, 1.8, 3.6, 'F')
  doc.setFont('courier', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(...INK)
  doc.text(label.toUpperCase(), x + 3.5, y)
  doc.setDrawColor(...LINE)
  doc.setLineWidth(0.25)
  doc.line(x, y + 1.8, x + w, y + 1.8)
  doc.setTextColor(...INK)
}

function blobOf(doc: JsPdf): Blob {
  return new Blob([doc.output('arraybuffer')], { type: 'application/pdf' })
}

function classLines(item: TimetableClass): string[] {
  const time = minutesOf(item.start) !== null ? `${item.start}${item.end ? `–${item.end}` : ''}` : item.period || 'Time not set'
  return [time, item.subject, item.room ? `Room ${item.room}` : 'Room not given', resolveFacultyName(item.teacher)]
}

/** A4 landscape week grid: every day, every class, room and full faculty name. */
export async function generateTimetablePdf(input: PdfTimetableInput): Promise<Blob> {
  const generatedAt = input.generatedAt ?? new Date()
  const doc = await loadDoc('landscape')
  const { w, h } = pageSize(doc)
  const batch = input.batch || 'All'
  let y = masthead(doc, 'WEEK TIMETABLE', `Batch ${batch}${input.sheetName ? `  ·  ${input.sheetName}` : ''}  ·  uploaded timetable, generated on this device`)
  const margin = 12
  const gridW = w - margin * 2
  const cols = 7
  const colW = gridW / cols
  const headerH = 7.5
  const maxH = h - 15 - y - headerH - 2
  const perDay = DAY_NAMES.map((_, day) => plannedClassesForDay(input.classes, input.batch, day))

  if (filterClasses(input.classes, input.batch).length === 0) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11)
    doc.setTextColor(...SOFT)
    doc.text('No classes in the uploaded timetable match this batch yet.', margin, y + 18)
    footer(doc, generatedAt, `Batch ${batch}`)
    return blobOf(doc)
  }

  perDay.forEach((list, day) => {
    const x = margin + day * colW
    doc.setFillColor(...INK)
    doc.rect(x, y, colW, headerH, 'F')
    doc.setTextColor(...BONE)
    doc.setFont('courier', 'bold')
    doc.setFontSize(7.5)
    doc.text(`${DAY_SHORT[day].toUpperCase()}  ${DAY_NAMES[day]}`, x + 2, y + 5)
    doc.setFillColor(...BONE)
    doc.rect(x, y + headerH, colW, maxH, 'F')
    doc.setDrawColor(...LINE)
    doc.setLineWidth(0.2)
    doc.rect(x, y + headerH, colW, maxH)
    if (list.length === 0) {
      doc.setTextColor(...SOFT)
      doc.setFont('helvetica', 'italic')
      doc.setFontSize(7)
      doc.text('No classes', x + 2, y + headerH + 7)
      doc.setTextColor(...INK)
      return
    }
    const gap = 1.2
    const laneH = Math.min(31, Math.max(10, (maxH - 2 - gap * list.length) / list.length))
    list.forEach((item, index) => {
      const top = y + headerH + 1.5 + index * (laneH + gap)
      if (top + laneH > y + headerH + maxH) return
      const compact = laneH < 19
      doc.setFillColor(255, 255, 255)
      doc.setDrawColor(...INK)
      doc.setLineWidth(0.25)
      doc.rect(x + 1.5, top, colW - 3, laneH - 0.4, 'FD')
      doc.setFillColor(...RED)
      doc.rect(x + 1.5, top, 1.1, laneH - 0.4, 'F')
      const [time, subject, room, teacher] = classLines(item)
      let ty = top + 3.6
      doc.setTextColor(...RED)
      doc.setFont('courier', 'bold')
      doc.setFontSize(compact ? 5.6 : 6.4)
      doc.text(time, x + 4.2, ty)
      ty += compact ? 2.9 : 3.4
      doc.setTextColor(...INK)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(compact ? 6.3 : 7.2)
      const title = doc.splitTextToSize(subject, colW - 6.2) as string[]
      const titleLines = title.slice(0, compact ? 2 : 3)
      doc.text(titleLines, x + 4.2, ty)
      ty += titleLines.length * (compact ? 2.7 : 3.1) + 0.4
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(compact ? 5.6 : 6.3)
      doc.setTextColor(...SOFT)
      const detail = doc.splitTextToSize(`${room}  ·  ${teacher}`, colW - 6.2) as string[]
      doc.text(detail.slice(0, compact ? 2 : 3), x + 4.2, ty)
      doc.setTextColor(...INK)
    })
  })

  footer(doc, generatedAt, `Batch ${batch}`)
  return blobOf(doc)
}

/** A4 portrait: the next seven dated days with classes, room, faculty and skip cost. */
export async function generateWeekPdf(input: PdfWeekInput): Promise<Blob> {
  const generatedAt = input.generatedAt ?? new Date()
  const from = input.from ?? generatedAt
  const doc = await loadDoc('portrait')
  const { w, h } = pageSize(doc)
  const batch = input.batch || 'All'
  let y = masthead(doc, 'WEEK CALENDAR', `Next 7 days  ·  Batch ${batch}  ·  target ${thresholdLabel(input.target)}`)
  const margin = 12
  const contentW = w - margin * 2
  const plans = weekPlan(input.classes, input.batch, input.attendance, input.target, from, 7)

  if (filterClasses(input.classes, input.batch).length === 0) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11)
    doc.setTextColor(...SOFT)
    doc.text('Upload your timetable sheet to make the dated week calendar.', margin, y + 16)
    footer(doc, generatedAt, `Batch ${batch}`)
    return blobOf(doc)
  }

  plans.forEach((plan) => {
    const estimated = 15 + Math.max(1, plan.classes.length) * 10 + (plan.effects.length > 0 ? 6 : 0)
    if (y + estimated > h - 20) {
      doc.addPage()
      y = masthead(doc, 'WEEK CALENDAR', `Next 7 days  ·  Batch ${batch}  ·  target ${thresholdLabel(input.target)}`)
    }
    const tag = plan.free ? 'FREE DAY' : plan.cheapest ? 'CHEAPEST SAFE DAY' : plan.safe ? 'SAFE TO SKIP' : plan.unknown ? 'NO DATA' : 'ABOVE TARGET?'
    doc.setFillColor(...INK)
    doc.rect(margin, y, contentW, 8, 'F')
    doc.setTextColor(...BONE)
    doc.setFont('courier', 'bold')
    doc.setFontSize(8)
    doc.text(`${plan.weekday.toUpperCase()}  ${plan.dateLabel.toUpperCase()}`, margin + 3, y + 5.2)
    doc.setTextColor(...(tag === 'CHEAPEST SAFE DAY' || tag === 'SAFE TO SKIP' || tag === 'FREE DAY' ? RED : BONE))
    doc.text(tag, margin + contentW - 3, y + 5.2, { align: 'right' })
    doc.setTextColor(...INK)
    y += 11
    if (plan.classes.length === 0) {
      doc.setFont('helvetica', 'italic')
      doc.setFontSize(8.5)
      doc.setTextColor(...SOFT)
      doc.text('No classes for this batch.', margin + 3, y)
      doc.setTextColor(...INK)
      y += 7
    } else {
      for (const item of plan.classes) {
        if (y + 9 > h - 20) {
          doc.addPage()
          y = masthead(doc, 'WEEK CALENDAR', `Next 7 days  ·  Batch ${batch}  ·  target ${thresholdLabel(input.target)}`)
        }
        const time = minutesOf(item.start) !== null ? `${item.start}${item.end ? `–${item.end}` : ''}` : item.period || '—'
        doc.setFont('courier', 'bold')
        doc.setFontSize(7.5)
        doc.setTextColor(...RED)
        doc.text(time, margin + 3, y)
        doc.setTextColor(...INK)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(9)
        doc.text(item.subject, margin + 28, y)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7.5)
        doc.setTextColor(...SOFT)
        const detail = [item.room ? `Room ${item.room}` : 'Room not given', resolveFacultyName(item.teacher), item.batch ? `Batch ${item.batch}` : '']
          .filter(Boolean)
          .join('  ·  ')
        doc.text(detail, margin + 28, y + 3.7)
        doc.setTextColor(...INK)
        y += 9
      }
      if (plan.effects.length > 0) {
        const line = plan.effects
          .map((effect) => `${effect.courseName}: ${formatPercent(effect.before, 0)} → ${formatPercent(effect.after, 1)} after skipping`)
          .join('   |   ')
        const wrapped = doc.splitTextToSize(line, contentW - 6) as string[]
        doc.setFont('courier', 'normal')
        doc.setFontSize(7)
        doc.setTextColor(...SOFT)
        doc.text(wrapped.slice(0, 2), margin + 3, y - 1)
        doc.setTextColor(...INK)
        y += Math.min(2, wrapped.length) * 3.2 + 2
      }
    }
    doc.setDrawColor(...LINE)
    doc.setLineWidth(0.25)
    doc.line(margin, y - 1.5, margin + contentW, y - 1.5)
    y += 3
  })

  footer(doc, generatedAt, `Batch ${batch}  ·  target ${thresholdLabel(input.target)}`)
  return blobOf(doc)
}

/** A4 portrait: Moodle attendance for every subject and lab, safe bunks, 75/80 recovery and missed days. */
export async function generateAttendancePdf(input: PdfAttendanceInput): Promise<Blob> {
  const generatedAt = input.generatedAt ?? new Date()
  const doc = await loadDoc('portrait')
  const { w, h } = pageSize(doc)
  const target = input.target
  const totals = aggregate(input.attendance, target)
  const reportable = input.attendance.filter((course) => hasAttendanceData(course))
  const syncLine = input.syncedAt ? `synced ${dateLine(new Date(input.syncedAt))}` : 'not synced yet'
  const subtitle = `${input.studentName ? `${input.studentName}  ·  ` : ''}Moodle attendance  ·  target ${thresholdLabel(target)}  ·  ${syncLine}`
  let y = masthead(doc, 'ATTENDANCE & BUNK SHEET', subtitle)
  const margin = 12
  const contentW = w - margin * 2

  if (reportable.length === 0) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11)
    doc.setTextColor(...SOFT)
    doc.text('No Moodle attendance yet. Sync Moodle first; courses without attendance stay out of the total.', margin, y + 16, {
      maxWidth: contentW,
    })
    footer(doc, generatedAt, `Target ${thresholdLabel(target)}  ·  Moodle attendance`)
    return blobOf(doc)
  }

  // Summary band
  doc.setFillColor(...INK)
  doc.roundedRect(margin, y, contentW, 27, 2, 2, 'F')
  const metrics = [
    { label: 'CURRENT', value: formatPercent(totals.percent, 1) },
    { label: 'MOODLE', value: formatPercent(totals.officialPercent, 1) },
    { label: 'TARGET', value: thresholdLabel(target) },
    { label: 'SAFE BUNKS', value: String(totals.safeBunks) },
    { label: 'MUST ATTEND', value: String(totals.mustAttend) },
  ]
  metrics.forEach((metric, index) => {
    const x = margin + 5 + index * ((contentW - 10) / metrics.length)
    doc.setFont('courier', 'bold')
    doc.setFontSize(5.8)
    if (index === 3) doc.setTextColor(...RED)
    else doc.setTextColor(170, 168, 170)
    doc.text(metric.label, x, y + 9)
    doc.setFont('times', 'bold')
    doc.setFontSize(15)
    doc.setTextColor(...(index === 3 ? RED : BONE))
    doc.text(metric.value, x, y + 20)
  })
  doc.setTextColor(...INK)
  y += 34
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...SOFT)
  doc.text(
    `${totals.attended} attended of ${totals.total} held sessions across ${totals.withData} of ${totals.courses} courses. Present and late count as attended; excused sessions stay out of the held count; courses with no Moodle attendance are left out.`,
    margin,
    y,
    { maxWidth: contentW },
  )
  y += 7
  const overallThresholds = thresholdRequirements(totals.attended, totals.total)
  doc.setFont('courier', 'bold')
  doc.setFontSize(7.3)
  doc.setTextColor(...INK)
  const thresholdLine = overallThresholds
    .map((req) =>
      req.below
        ? `${Math.round(req.threshold * 100)}%: attend ${req.mustAttend} in a row`
        : `${Math.round(req.threshold * 100)}%: ${req.safeBunks} safe bunk${req.safeBunks === 1 ? '' : 's'}`,
    )
    .join('    |    ')
  doc.text(thresholdLine, margin, y + 2)
  y += 10

  sectionRule(doc, margin, y, contentW, 'Subject and lab planner')
  y += 7
  const rowH = 12
  const colX = [margin + 1.5, margin + 68, margin + 79, margin + 90, margin + 106, margin + 124, margin + 140]
  const headers = ['SUBJECT / LAB', 'ATTENDED', 'HELD', 'CURRENT', 'MOODLE', 'CAN BUNK', '75% / 80% / NEXT']
  doc.setFillColor(...BONE)
  doc.rect(margin, y - 4.8, contentW, 7, 'F')
  doc.setFont('courier', 'bold')
  doc.setFontSize(6)
  doc.setTextColor(...SOFT)
  headers.forEach((label, index) => doc.text(label, colX[index], y))
  doc.setTextColor(...INK)
  y += 8.5

  for (const course of input.attendance) {
    if (y + rowH > h - 20) {
      doc.addPage()
      y = masthead(doc, 'ATTENDANCE & BUNK SHEET', subtitle)
      sectionRule(doc, margin, y, contentW, 'Subject and lab planner (continued)')
      y += 14
    }
    const hasData = hasAttendanceData(course)
    const stats = statsFor(course, target)
    const below = hasData && stats.percent !== null && stats.percent < target * 100
    doc.setDrawColor(...LINE)
    doc.setLineWidth(0.2)
    doc.line(margin, y + 5.2, margin + contentW, y + 5.2)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.8)
    doc.setTextColor(...INK)
    const name = doc.splitTextToSize(course.courseName, 63) as string[]
    doc.text(name.slice(0, 3), colX[0], y)
    if (!hasData) {
      doc.setFont('helvetica', 'italic')
      doc.setFontSize(7)
      doc.setTextColor(...SOFT)
      doc.text('Not on Moodle yet - left out of overall', colX[1], y)
      doc.setTextColor(...INK)
      y += rowH
      continue
    }
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(String(stats.attended), colX[1], y)
    doc.text(String(stats.total), colX[2], y)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...(below ? RED : INK))
    doc.text(formatPercent(stats.percent, 1), colX[3], y)
    doc.setTextColor(...INK)
    doc.text(formatPercent(stats.officialPercent, 1), colX[4], y)
    doc.text(below ? '0' : String(stats.safeBunks), colX[5], y)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.6)
    doc.setTextColor(...SOFT)
    const req = thresholdRequirements(stats.attended, stats.total)
    const noteParts = req.map((item) =>
      item.below
        ? `${Math.round(item.threshold * 100)}%: attend ${item.mustAttend}`
        : `${Math.round(item.threshold * 100)}%: ${item.safeBunks} safe`,
    )
    if (below) noteParts.push(`Target ${thresholdLabel(target)}: attend ${stats.mustAttend} in a row`)
    const wrapped = doc.splitTextToSize(noteParts.join('  ·  '), contentW - 140) as string[]
    doc.text(wrapped.slice(0, 3), colX[6], y)
    doc.setTextColor(...INK)
    y += rowH
  }

  y += 3
  doc.setFont('courier', 'normal')
  doc.setFontSize(6.6)
  doc.setTextColor(...SOFT)
  doc.text(
    'Safe bunks = floor((attended - target x held) / target). Recovery = ceil((target x held - attended) / (1 - target)). Present and late count as attended; excused is not counted against you.',
    margin,
    y,
    { maxWidth: contentW },
  )
  y += 9

  // Missed days, newest first
  const missed = missedDays(input.attendance)
  sectionRule(doc, margin, y, contentW, 'Days you missed')
  y += 8
  if (missed.length === 0) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(8.5)
    doc.setTextColor(...SOFT)
    doc.text('No absent, late or excused sessions in the synced Moodle attendance.', margin, y)
    doc.setTextColor(...INK)
  } else {
    for (const day of missed) {
      if (y + 8 > h - 20) {
        doc.addPage()
        y = masthead(doc, 'ATTENDANCE & BUNK SHEET', subtitle)
        sectionRule(doc, margin, y, contentW, 'Days you missed (continued)')
        y += 12
      }
      doc.setFillColor(...BONE)
      doc.rect(margin, y - 4.2, contentW, 6, 'F')
      doc.setFont('courier', 'bold')
      doc.setFontSize(7.3)
      doc.setTextColor(...INK)
      doc.text(day.label.toUpperCase(), margin + 2, y)
      doc.text(`${day.entries.length} SESSION${day.entries.length === 1 ? '' : 'S'}`, margin + contentW - 2, y, { align: 'right' })
      y += 6.5
      for (const entry of day.entries) {
        if (y + 5 > h - 20) {
          doc.addPage()
          y = masthead(doc, 'ATTENDANCE & BUNK SHEET', subtitle)
          sectionRule(doc, margin, y, contentW, 'Days you missed (continued)')
          y += 10
        }
        doc.setFont('courier', 'bold')
        doc.setFontSize(7)
        doc.setTextColor(...RED)
        doc.text(entry.time ?? '--:--', margin + 2, y)
        doc.setTextColor(...INK)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(7.8)
        doc.text(entry.courseName.slice(0, 68), margin + 20, y)
        doc.setFont('courier', 'bold')
        doc.setFontSize(6.4)
        doc.setTextColor(...(entry.status === 'absent' ? RED : SOFT))
        doc.text(entry.status.toUpperCase(), margin + contentW - 2, y, { align: 'right' })
        doc.setTextColor(...INK)
        y += 4.6
      }
      y += 2.5
    }
  }

  footer(doc, generatedAt, `Target ${thresholdLabel(target)}  ·  Moodle attendance`)
  return blobOf(doc)
}
