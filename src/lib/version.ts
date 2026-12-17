/* Made By Aditya Singh */
/*
  One place for the app's version facts. The Vite build writes the same
  values to /version.json (see vite.config.ts), the Landing path section,
  and the About card in "You" read from here.
*/
export const APP_VERSION = '2.5.0'
export const APP_VERSION_LABEL = 'v2.5'
export const APP_VERSION_CODE = 9

export interface ReleaseNote {
  version: string
  label: string
  title: string
  line: string
}

/* The path: oldest first. One short line each, only real changes. */
export const CHANGELOG: ReleaseNote[] = [
  {
    version: '1.0.0',
    label: 'v1.0',
    title: 'The first deck',
    line: 'Attendance, deadlines and a calendar for SIT Moodle in one quiet page.',
  },
  {
    version: '1.1.0',
    label: 'v1.1',
    title: 'Alerts that reach you',
    line: 'Realtime alerts: notices, new files, deadlines and attendance marks.',
  },
  {
    version: '1.2.0',
    label: 'v1.2',
    title: 'The real timetable',
    line: 'Real SIT master Excel upload, batch lab filter and sheet picker.',
  },
  {
    version: '2.0.0',
    label: 'v2.0',
    title: 'Ink zine',
    line: 'One black, bone and blood-red look, access bar, quick dock and About.',
  },
  {
    version: '2.1.0',
    label: 'v2.1',
    title: 'Any semester, real bells',
    line: 'Any sheet, full faculty names, live clock and class reminders 15 min before.',
  },
  {
    version: '2.2.0',
    label: 'v2.2',
    title: 'Alerts that land',
    line: 'Native alert bridge, calm sync errors and exact class reminders 15 min before.',
  },
  {
    version: '2.3.0',
    label: 'v2.3',
    title: 'SIT Zine',
    line: 'New name and hand-drawn calendar-clock icon, grouped You settings, 12/24 clock and credits.',
  },
  {
    version: '2.4.0',
    label: 'v2.4',
    title: 'Plan bunks, keep PDFs',
    line: 'Bunk Planner screen with safe bunks, recovery steps and cheapest day; offline PDF files in YOU.',
  },
  {
    version: '2.5.0',
    label: 'v2.5',
    title: 'Real Moodle attendance',
    line: 'Read-only attendance scraped from Moodle, saved on the server, with missed days, 75/80 recovery and refreshed PDFs.',
  },
]

/* "What's new" for the current release, shown in YOU > App and version. */
export const WHATS_NEW: string[] = [
  'Bunk Planner now reads real Moodle attendance: present, absent, late and excused sessions from each course Attendance activity, with Moodle totals.',
  'Manual attended / bunked / cancelled buttons are gone from Today and the planner. Old v2.4 marks are ignored, so Moodle is the only source.',
  'Per subject, per lab and overall: attended / held, current %, safe bunks, classes to attend in a row to reach 75% and 80%, and what can still be bunked at each threshold.',
  'Days you missed: absent, late and excused sessions grouped by date, newest first, with course and slot time.',
  'Timetable subjects show the Moodle course they matched (code, name, initials and labs); unmatched subjects say “not on Moodle yet” and stay out of the overall number.',
  'Attendance is saved on the server per user and returned by /api/sync and /api/attendance. If Moodle is down, the last good numbers stay with a calm last synced note.',
  'Offline Attendance & bunk sheet PDF now uses Moodle numbers and missed days, refreshes when a sync brings new attendance, and shows “Newer version available” when the target changes.',
  'Version 2.5.0, versionCode 9. SIT Zine keeps its name, icon, alerts, YOU settings, 12 hour clock, offline PDFs, Made By Aditya Singh credit and Cloudflare/Vercel deploys.',
]

/* "What is in v2": a zine index. Only things that really exist in this build. */
export interface Ingredient {
  index: string
  title: string
  line: string
}

export const V2_INGREDIENTS: Ingredient[] = [
  { index: '01', title: 'Real Excel upload', line: 'Drop the SIT master timetable workbook and it reads the grid and faculty names.' },
  { index: '02', title: 'Batch labs', line: 'Pick your batch from the sheet and only your lab and tutorial slots stay in view.' },
  { index: '03', title: 'Any semester sheet', line: 'Every sheet in the workbook is listed; pick your class and the batches come from it.' },
  { index: '04', title: 'Class reminders', line: 'Class alerts 15 min before with exact phone alarms, plus notices, deadlines and marks.' },
  { index: '05', title: 'Attendance maths', line: 'Safe-bunk and recovery numbers for every course, from your target.' },
  { index: '06', title: 'Calendar sync', line: 'Subscribe in any calendar app with the .ics feed or Google Calendar.' },
  { index: '07', title: 'Offline copy', line: 'The last synced snapshot is cached, so the app opens without signal.' },
  { index: '08', title: 'Privacy blur', line: 'One tap hides numbers in screenshots and on shared screens.' },
  { index: '09', title: 'Bunk Planner', line: 'Safe bunks, 75/80 recovery steps and the cheapest day to skip, from real Moodle attendance.' },
  { index: '10', title: 'Offline PDFs', line: 'Timetable, week calendar and attendance sheet saved on your phone as real PDFs.' },
  { index: '11', title: 'Moodle attendance', line: 'Read-only sessions, missed days and overall attendance scraped from Moodle and saved on the server.' },
]

export interface VersionPayload {
  version: string
  build: string
  date: string
  environment: string
}

/* Shape of /version.json. The page compares build with its own stamp to reload itself. */
export function versionPayload(build: string, date: Date = new Date(), environment: string = 'production'): VersionPayload {
  return {
    version: APP_VERSION,
    build,
    date: date.toISOString(),
    environment,
  }
}
