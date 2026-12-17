/* Made By Aditya Singh */
/*
  One place for the app's version facts. The Vite build writes the same
  values to /version.json (see vite.config.ts), the Landing path section,
  and the About card in "More" read from here.
*/
export const APP_VERSION = '2.6.0'
export const APP_VERSION_LABEL = 'v2.6'
export const APP_VERSION_CODE = 10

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
]

/* "What's new" for the current release, shown in More > About. */
export const WHATS_NEW: string[] = [
  'Real Moodle course files: notes, slides, syllabus, evaluation plans, question papers and any uploaded format are listed from every enrolled course.',
  'Save a single file or a whole course on the phone. Saved files show Offline and open with no internet; a server file cache means a second open does not hit Moodle again.',
  'New Work section holds every course thing in one place: deadlines, Files (grouped by course and section, with open, share, storage used and remove) and Syllabus.',
  'Course list refreshes from Moodle enrolment every sync. When a new semester appears (for example Sem 6), the app flags the timetable for re-upload.',
  'The three generated timetable PDFs are gone, along with jsPDF. Only real files uploaded by teachers are saved now.',
  'The settings tab is now MORE: only three cards — Edit profile, Settings and About. Settings opens a panel with Moodle hub, timetable, appearance, alert settings, notices and files, blur, sync and data.',
  'Fixed the Sync Moodle button: a manual tap during a background sync is queued, a signed-out tap opens sign-in, timeouts are bounded and a slow database can no longer make sync look dead.',
  'Version 2.6.0, versionCode 10. SIT Zine keeps its name, real Moodle attendance, alerts, 12 hour clock, Made By Aditya Singh credit and both deploys.',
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
