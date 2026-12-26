/* Made By Aditya Singh */
/*
  One place for the app's version facts. The Vite build writes the same
  values to /version.json (see vite.config.ts), the Landing path section,
  and the About card in "More" read from here.
*/
export const APP_VERSION = '2.7.1'
export const APP_VERSION_LABEL = 'v2.7.1'
export const APP_VERSION_CODE = 12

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
    line: 'New name and hand-drawn calendar-clock icon, settings sections, 12/24 clock and credits.',
  },
  {
    version: '2.4.0',
    label: 'v2.4',
    title: 'Plan bunks, keep PDFs',
    line: 'Bunk Planner screen with safe bunks, recovery steps and cheapest day; offline PDF files in the settings tab.',
  },
  {
    version: '2.5.0',
    label: 'v2.5',
    title: 'Real Moodle attendance',
    line: 'Read-only attendance scraped from Moodle, saved on the server, with missed days, 75/80 recovery and refreshed PDFs.',
  },
  {
    version: '2.6.0',
    label: 'v2.6',
    title: 'Real course files, Work and More',
    line: 'Real Moodle files saved offline in Work with syllabus and deadlines, three-card More tab and fixed Sync.',
  },
  {
    version: '2.7.0',
    label: 'v2.7',
    title: 'Universal timetable reader',
    line: 'Reads every Even Semester class sheet, splits multi-class slots, merges labs and resolves subject names.',
  },
  {
    version: '2.7.1',
    label: 'v2.7.1',
    title: 'Vercel native app',
    line: 'Android APK opens sit-zine.vercel.app, with the API on the same Vercel domain.',
  },
]

/* "What's new" for the current release, shown in More > About. */
export const WHATS_NEW: string[] = [
  'The Android APK now opens https://sit-zine.vercel.app directly, and the API runs on the same Vercel domain, so sign-in, sync, files and alerts share one origin.',
  'Universal timetable reader: the new Even Semester master workbook (AY 2026-27, AIML) now reads class sheets such as SY-A, TY-A, TY-B and TY-C, and every per-teacher sheet too.',
  'One day cell with several classes now gives one class per entry, each with its own subject, teacher name, room and batch (1A, 2C, B1 and more).',
  'Subject codes resolve to full names from the sheet Subject table (CV to Computer Vision, RL to Reinforcement Learning, and more); unknown codes stay as printed.',
  'A lab that repeats in two adjacent columns becomes one class that covers both periods. OE cells keep all their rooms, and PBL, meeting and Library cells have no teacher.',
  'The sheet picker lists every sheet in the workbook. It defaults to a class timetable grid, and any sheet you pick is parsed and shown with best-effort rows for teacher sheets.',
  'Real Moodle course files, Work hub, MORE tab, fixed Sync Moodle button, real Moodle attendance, alerts and 12 hour clock all stay.',
  'Version 2.7.1, versionCode 12. SIT Zine keeps its name and the Made By Aditya Singh credit, with the site, API and APK on Vercel.',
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
  { index: '10', title: 'Offline course files', line: 'Real Moodle notes, slides and papers saved on the phone, grouped by course and section, open with no internet.' },
  { index: '11', title: 'Work & More', line: 'Deadlines, files and syllabus live in Work; More has three cards with Settings and About inside.' },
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
